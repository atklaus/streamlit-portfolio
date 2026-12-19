"""Bounded, stateless Reference Cleaner orchestration shared by API callers."""

from __future__ import annotations

from collections import Counter
import csv
import hashlib
from io import StringIO
import re
import json
from dataclasses import dataclass, asdict
from pathlib import Path
from tempfile import TemporaryDirectory

import pandas as pd

from .apply.scopus_apply import apply_mapping_to_scopus
from .apply.wos_apply import apply_mapping_to_wos_records
from .config import MatchingOptions
from .canonicalize import canonicalize_references, ReviewLimitExceeded
from .io.detect import detect_input_format
from .io.scopus_csv import (
    load_scopus_csv,
    extract_scopus_references,
    build_documents_from_scopus,
)
from .io.wos_plaintext import (
    parse_wos_plaintext,
    extract_wos_references,
    build_documents_from_wos,
    write_wos_plaintext,
)
from .match.cluster import UnionFind
from .merge import merge_documents, compute_canonical_doc_id
from .normalize.parse import extract_doi

MAX_BYTES = 2 * 1024 * 1024
MAX_DOCUMENTS = 1000
MAX_REFERENCES = 5000
MAX_UNIQUE = 1500
MAX_REVIEW = 500
MAX_REFERENCE_LENGTH = 4096


class CleanerInputError(ValueError):
    """A bounded, user-facing validation error."""


@dataclass(frozen=True)
class RunOptions(MatchingOptions):
    verbose: bool = False
    deduplicate: bool = False
    auto_merge_threshold: int = 90
    review_threshold: int = 88
    doc_merge_threshold: int = 90
    max_candidates_per_ref: int = 50


def operation_id(files: list[tuple[str, bytes]], mode: str, options: RunOptions) -> str:
    digest = hashlib.sha256(
        json.dumps([mode, asdict(options)], sort_keys=True).encode()
    )
    for suffix, content in files:
        digest.update(
            suffix.encode() + b"\0" + len(content).to_bytes(8, "big") + content
        )
    return digest.hexdigest()


def review_id(a: str, b: str) -> str:
    return hashlib.sha256(json.dumps([a, b], ensure_ascii=False).encode()).hexdigest()


def _document_ids(ids: list[str]) -> list[str]:
    """Disambiguate repeated source IDs or hashes by one-based record number."""
    counts = Counter(ids)
    reserved = set(ids)
    result = []
    for row, value in enumerate(ids, 1):
        if counts[value] > 1:
            # A source accession could already contain the suffix.
            while True:
                value += f"#row{row}"
                if value not in reserved:
                    break
            reserved.add(value)
        result.append(value)
    return result


def _apply_reviews(
    mapping: pd.DataFrame,
    pairs: list[dict],
    approved: set[str],
    preferred: dict[str, str],
) -> pd.DataFrame:
    if not approved <= {pair["id"] for pair in pairs}:
        raise CleanerInputError(
            "A decision refers to a pair outside this analysis. Review the pairs again."
        )
    if not preferred.keys() <= approved or not set(preferred.values()) <= {"a", "b"}:
        raise CleanerInputError(
            "Choose a canonical reference only for an approved pair."
        )
    if not approved:
        return mapping
    rows = mapping.to_dict("records")
    indexes = {row["raw_reference"]: idx for idx, row in enumerate(rows)}
    uf = UnionFind(len(rows))
    for _, group in mapping.groupby("cluster_id"):
        members = [indexes[ref] for ref in group["raw_reference"]]
        for member in members[1:]:
            uf.union(members[0], member)
    for pair in pairs:
        if pair["id"] in approved:
            uf.union(indexes[pair["raw_reference_a"]], indexes[pair["raw_reference_b"]])
    reviewed = {
        uf.find(indexes[pair["raw_reference_a"]])
        for pair in pairs
        if pair["id"] in approved
    }
    selections = {}
    for number, pair in enumerate(pairs, 1):
        side = preferred.get(pair["id"])
        if side:
            reference = pair["raw_reference_" + side]
            root = uf.find(indexes[reference])
            previous, other = selections.setdefault(root, (reference, number))
            if previous != reference:
                raise CleanerInputError(
                    f"Pairs {other} and {number} select different versions for one group. "
                    "Keep one choice and set the other to Automatic."
                )
    groups: dict[int, list[int]] = {}
    for idx in range(len(rows)):
        groups.setdefault(uf.find(idx), []).append(idx)
    ordered = []
    for root, indices in groups.items():
        if root not in reviewed:
            ordered.append((rows[indices[0]]["canonical_reference"], indices))
            continue
        # The chosen representative belongs to the reviewed group too, even
        # when its own text stays the same. Preserve the original match scores.
        for i in indices:
            rows[i]["reason"] = "manual_merge"
        canonical = (
            selections[root][0]
            if root in selections
            else min(
                (rows[i]["raw_reference"] for i in indices),
                key=lambda ref: (not bool(extract_doi(ref)), -len(ref), ref),
            )
        )
        ordered.append((canonical, indices))
    for cluster_id, (canonical, indices) in enumerate(sorted(ordered), 1):
        for i in indices:
            rows[i].update(cluster_id=cluster_id, canonical_reference=canonical)
    return pd.DataFrame(rows)


def run(
    files: list[tuple[str, bytes]],
    mode: str,
    options: RunOptions,
    approved: set[str] | None = None,
    expected: str | None = None,
    kept: set[str] | None = None,
    preferred: dict[str, str] | None = None,
) -> dict:
    if (
        mode not in {"clean", "merge"}
        or not 1 <= len(files) <= 5
        or (mode == "clean" and len(files) != 1)
    ):
        raise CleanerInputError(
            "Choose one file for Clean or up to five files for Merge."
        )
    if sum(len(content) for _, content in files) > MAX_BYTES:
        raise CleanerInputError("Combined file size exceeds 2 MiB.")
    if not 0 <= options.review_threshold <= options.auto_merge_threshold <= 100:
        raise CleanerInputError(
            "Set the review score at or below the auto-merge score."
        )
    id = operation_id(files, mode, options)
    if expected is not None and expected != id:
        raise CleanerInputError(
            "Inputs or options changed. Analyze again before exporting."
        )
    with TemporaryDirectory(prefix="databuilds-cleaner-") as directory:
        docs, references, parsed, sources = [], [], [], []
        count = 0
        for i, (suffix, content) in enumerate(files):
            if suffix not in {".csv", ".txt"}:
                raise CleanerInputError(
                    "Supported formats are Scopus CSV and Web of Science TXT."
                )
            if not content or b"\0" in content:
                raise CleanerInputError(
                    "Choose a nonempty plain text or CSV file without null bytes."
                )
            try:
                content.decode("utf-8")
            except UnicodeDecodeError:
                raise CleanerInputError(
                    "Save the export as UTF-8 and try again."
                ) from None
            path = Path(directory) / f"input-{i}{suffix}"
            path.write_bytes(content.removeprefix(b"\xef\xbb\xbf"))
            fmt = detect_input_format(str(path))
            if fmt == "scopus_csv":
                df, ref_col = load_scopus_csv(str(path), max_rows=MAX_DOCUMENTS)
                refs = extract_scopus_references(df, ref_col)
                count += len(df)
                parsed.append((fmt, df, ref_col))
                if mode == "merge":
                    docs.extend(build_documents_from_scopus(df, ref_col))
            else:
                wos = parse_wos_plaintext(str(path))
                refs = extract_wos_references(wos.records)
                count += len(wos.records)
                parsed.append((fmt, wos, None))
                if mode == "merge":
                    docs.extend(build_documents_from_wos(wos.records))
            sources.append(
                dict(
                    format=fmt,
                    documents=len(df) if fmt == "scopus_csv" else len(wos.records),
                    references=len(refs),
                )
            )
            references.extend(refs)
        if (
            not count
            or count > MAX_DOCUMENTS
            or len(references) > MAX_REFERENCES
            or len(set(references)) > MAX_UNIQUE
        ):
            raise CleanerInputError(
                "Use 1–1000 documents, at most 5000 references and 1500 distinct references."
            )
        if any(len(ref) > MAX_REFERENCE_LENGTH for ref in references):
            raise CleanerInputError(
                "Individual references must be at most 4096 characters."
            )
        if any(len(doc.title) > MAX_REFERENCE_LENGTH for doc in docs):
            raise CleanerInputError("Document titles must be at most 4096 characters.")
        doc_map = None
        if mode == "merge":
            docs, doc_map = merge_documents(
                docs, options=options, doc_merge_threshold=options.doc_merge_threshold
            )
            references = [ref for doc in docs for ref in doc.references]
        try:
            mapping, summary, _, review = canonicalize_references(
                references,
                options=options,
                auto_merge_threshold=options.auto_merge_threshold,
                review_threshold=options.review_threshold,
                max_candidates_per_ref=options.max_candidates_per_ref,
                return_review_pairs=True,
                max_review_pairs=MAX_REVIEW,
                include_evidence=True,
            )
        except ReviewLimitExceeded:
            raise CleanerInputError(
                f"More than {MAX_REVIEW} pairs need review. Raise the review score or use fewer documents."
            ) from None
        pairs = [
            {"id": review_id(row["raw_reference_a"], row["raw_reference_b"]), **row}
            for row in review.to_dict("records")
        ]
        stats = {
            "documents": count,
            "canonical_documents": len(docs) if mode == "merge" else count,
            "references": len(references),
            "merged_clusters": summary["auto_merged_clusters"],
            "unique_references": summary["unique_reference_count"],
            "clusters": summary["clusters"],
            "review_pairs": len(pairs),
            "missing_doi": summary["missing_doi"],
            "doi_groups": summary["doi_groups"],
            "compared_pairs": summary["compared_pairs"],
            "ambiguous_documents": sum(
                row.match_reason == "ambiguous_title" for row in (doc_map or [])
            ),
            "final_clusters": summary["clusters"],
            "protected_cells": 0,
        }
        output = {
            "operation_id": id,
            "summary": stats,
            "pairs": pairs,
            "exports": [],
            "sources": sources,
            "mapping": mapping.to_dict("records") if options.verbose else [],
        }
        if approved is None:
            return output
        kept = kept or set()
        if not kept <= {pair["id"] for pair in pairs} or kept & approved:
            raise CleanerInputError(
                "Some decisions conflict or refer to a previous analysis. Review the pairs again."
            )
        preferred = preferred or {}
        updated = _apply_reviews(mapping, pairs, approved, preferred)
        stats["final_clusters"] = int(updated.cluster_id.nunique())
        output["mapping"] = updated.to_dict("records") if options.verbose else []
        replacements = dict(zip(updated.raw_reference, updated.canonical_reference))
        for pair in pairs:
            if (
                pair["id"] in kept
                and replacements[pair["raw_reference_a"]]
                == replacements[pair["raw_reference_b"]]
            ):
                raise CleanerInputError(
                    "Other merges connect a pair you marked to keep separate. "
                    "Change those decisions or raise the auto-merge score and analyze again."
                )

        # Spreadsheet readers can interpret untrusted CSV cells as formulas.
        # Prefix such fields (including column names), leaving plain text intact.
        special = re.compile(r"^[\t\r\n]|^[\s\ufeff]*[=+@\-＝＋－＠]")

        def protected(value):
            if isinstance(value, str) and special.match(value):
                stats["protected_cells"] += 1
                return "'" + value
            return value

        def as_csv(frame):
            target = StringIO(newline="")
            writer = csv.writer(target)
            writer.writerow(map(protected, frame.columns))
            for row in frame.itertuples(index=False, name=None):
                writer.writerow(map(protected, row))
            return target.getvalue().replace("\r\n", "\n")

        def mapped_refs(doc):
            refs = [replacements.get(ref, ref) for ref in doc.references]
            return "; ".join(dict.fromkeys(refs) if options.deduplicate else refs)

        if mode == "merge":
            raw_ids = _document_ids([row.raw_doc_id for row in doc_map])
            canonical_ids = _document_ids(
                [compute_canonical_doc_id(doc) for doc in docs]
            )
            cleaned = as_csv(
                pd.DataFrame(
                    [
                        {
                            "Title": doc.title,
                            "Year": doc.year or "",
                            "DOI": doc.doi or "",
                            "Authors": doc.authors,
                            "References": mapped_refs(doc),
                        }
                        for doc in docs
                    ]
                )
            )
            output["exports"].append(("merged_cleaned.csv", cleaned))
            output["exports"].append(
                (
                    "document_mapping.csv",
                    as_csv(
                        pd.DataFrame(
                            [
                                {
                                    "raw_doc_id": raw_id,
                                    "canonical_doc_id": canonical_ids[
                                        row.canonical_index
                                    ],
                                    "match_reason": row.match_reason,
                                    "confidence": row.confidence,
                                }
                                for raw_id, row in zip(raw_ids, doc_map)
                            ]
                        )
                    ),
                )
            )
        else:
            fmt, data, col = parsed[0]
            if fmt == "scopus_csv":
                output["exports"].append(
                    (
                        "references_cleaned.csv",
                        as_csv(
                            apply_mapping_to_scopus(
                                data, col, replacements, deduplicate=options.deduplicate
                            )
                        ),
                    )
                )
            else:
                data.records = apply_mapping_to_wos_records(
                    data.records, replacements, deduplicate=options.deduplicate
                )
                out = Path(directory) / "references_cleaned.txt"
                write_wos_plaintext(str(out), data)
                output["exports"].append(("references_cleaned.txt", out.read_text()))
        output["exports"].append(("reference_mapping.csv", as_csv(updated)))
        output["exports"].append(
            (
                "review_pairs.csv",
                as_csv(
                    pd.DataFrame(
                        [
                            {
                                **pair,
                                "decision": "merge"
                                if pair["id"] in approved
                                else "keep"
                                if pair["id"] in kept
                                else "unsure",
                            }
                            for pair in pairs
                        ],
                        columns=[
                            "id",
                            "raw_reference_a",
                            "raw_reference_b",
                            "confidence",
                            "decision",
                        ],
                    )
                ),
            )
        )
        output["exports"].append(
            (
                "summary.json",
                json.dumps(
                    {
                        **summary,
                        **stats,
                        "sources": sources,
                        "settings": asdict(options),
                        "kept_separate": len(kept),
                        "preferred_versions": preferred,
                        "approved_review_pairs": len(approved),
                    },
                    indent=2,
                ),
            )
        )
        return output
