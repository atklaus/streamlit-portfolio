"""Bounded, stateless Reference Cleaner orchestration shared by API callers."""

from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass, asdict
from pathlib import Path
from tempfile import TemporaryDirectory

import pandas as pd

from .apply.scopus_apply import apply_mapping_to_scopus
from .apply.wos_apply import apply_mapping_to_wos_records
from .config import MatchingOptions
from .canonicalize import canonicalize_references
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


def _apply_reviews(
    mapping: pd.DataFrame, pairs: list[dict], approved: set[str]
) -> pd.DataFrame:
    if not approved <= {pair["id"] for pair in pairs}:
        raise CleanerInputError(
            "A decision refers to a pair outside this analysis. Review the pairs again."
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
    groups: dict[int, list[int]] = {}
    for idx in range(len(rows)):
        groups.setdefault(uf.find(idx), []).append(idx)
    ordered = []
    for indices in groups.values():
        canonical = min(
            (rows[i]["raw_reference"] for i in indices),
            key=lambda ref: (not bool(extract_doi(ref)), -len(ref), ref),
        )
        ordered.append((canonical, indices))
    for cluster_id, (canonical, indices) in enumerate(sorted(ordered), 1):
        for i in indices:
            if rows[i]["canonical_reference"] != canonical:
                rows[i]["reason"] = "manual_merge"
            rows[i].update(cluster_id=cluster_id, canonical_reference=canonical)
    return pd.DataFrame(rows)


def run(
    files: list[tuple[str, bytes]],
    mode: str,
    options: RunOptions,
    approved: set[str] | None = None,
    expected: str | None = None,
    kept: set[str] | None = None,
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
        mapping, summary, _, review = canonicalize_references(
            references,
            options=options,
            auto_merge_threshold=options.auto_merge_threshold,
            review_threshold=options.review_threshold,
            max_candidates_per_ref=options.max_candidates_per_ref,
            return_review_pairs=True,
        )
        pairs = [
            {"id": review_id(row["raw_reference_a"], row["raw_reference_b"]), **row}
            for row in review.to_dict("records")
        ]
        if len(pairs) > MAX_REVIEW:
            raise CleanerInputError(
                f"More than {MAX_REVIEW} pairs need review. Raise the review score or use fewer documents."
            )
        stats = {
            "documents": count,
            "canonical_documents": len(docs) if mode == "merge" else count,
            "references": len(references),
            "merged_clusters": summary["auto_merged_clusters"],
            "unique_references": summary["unique_reference_count"],
            "clusters": summary["clusters"],
            "review_pairs": len(pairs),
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
        updated = _apply_reviews(mapping, pairs, approved)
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

        def mapped_refs(doc):
            refs = [replacements.get(ref, ref) for ref in doc.references]
            return "; ".join(dict.fromkeys(refs) if options.deduplicate else refs)

        if mode == "merge":
            cleaned = pd.DataFrame(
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
            ).to_csv(index=False)
            output["exports"].append(("merged_cleaned.csv", cleaned))
            output["exports"].append(
                (
                    "document_mapping.csv",
                    pd.DataFrame(
                        [
                            {
                                "raw_doc_id": row.raw_doc_id,
                                "canonical_doc_id": compute_canonical_doc_id(
                                    docs[row.canonical_index]
                                ),
                                "match_reason": row.match_reason,
                                "confidence": row.confidence,
                            }
                            for row in doc_map
                        ]
                    ).to_csv(index=False),
                )
            )
        else:
            fmt, data, col = parsed[0]
            if fmt == "scopus_csv":
                output["exports"].append(
                    (
                        "references_cleaned.csv",
                        apply_mapping_to_scopus(
                            data, col, replacements, deduplicate=options.deduplicate
                        ).to_csv(index=False),
                    )
                )
            else:
                data.records = apply_mapping_to_wos_records(
                    data.records, replacements, deduplicate=options.deduplicate
                )
                out = Path(directory) / "references_cleaned.txt"
                write_wos_plaintext(str(out), data)
                output["exports"].append(("references_cleaned.txt", out.read_text()))
        output["exports"].append(("reference_mapping.csv", updated.to_csv(index=False)))
        output["exports"].append(
            (
                "review_pairs.csv",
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
                ).to_csv(index=False),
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
                        "final_clusters": int(updated.cluster_id.nunique()),
                        "approved_review_pairs": len(approved),
                    },
                    indent=2,
                ),
            )
        )
        return output
