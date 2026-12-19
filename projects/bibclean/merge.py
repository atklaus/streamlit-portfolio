from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, List, Tuple

from rapidfuzz import fuzz

from . import config
from .models import Document
from .normalize.text import normalize_text
from .utils import stable_hash


@dataclass
class DocumentMapping:
    raw_doc_id: str
    canonical_index: int
    match_reason: str
    confidence: int


def compute_canonical_doc_id(doc: Document) -> str:
    if doc.doi:
        return f"doi:{doc.doi}"
    base = f"{doc.title}|{doc.year or ''}|{doc.first_author or ''}"
    return f"hash:{stable_hash(base)}"


def _merge_into(canonical: Document, incoming: Document) -> None:
    if not canonical.doi and incoming.doi:
        canonical.doi = incoming.doi
    if not canonical.title and incoming.title:
        canonical.title = incoming.title
    if not canonical.year and incoming.year:
        canonical.year = incoming.year
    if not canonical.authors and incoming.authors:
        canonical.authors = incoming.authors
    if not canonical.first_author and incoming.first_author:
        canonical.first_author = incoming.first_author
    canonical.references.extend(incoming.references)


def merge_documents(
    documents: List[Document],
    *,
    options: config.MatchingOptions = config.DEFAULT_MATCHING,
    doc_merge_threshold: int | None = None,
) -> Tuple[List[Document], List[DocumentMapping]]:
    doc_merge_threshold = (
        config.doc_merge_threshold
        if doc_merge_threshold is None
        else doc_merge_threshold
    )
    canonical_docs: List[Document] = []
    mappings: List[DocumentMapping] = []

    index_by_doi: Dict[str, int] = {}
    block_index: Dict[str, List[int]] = {}

    # Process DOI-bearing documents first for matching only. Restore input
    # ordering below so a missing DOI does not make merges depend on file order.
    indexed = sorted(enumerate(documents), key=lambda pair: not pair[1].doi)
    titles = {}
    for _, doc in indexed:
        block_key = (
            f"{doc.year}:{doc.first_author}" if doc.year and doc.first_author else None
        )
        if doc.doi:
            existing_idx = index_by_doi.get(doc.doi)
            if existing_idx is not None:
                _merge_into(canonical_docs[existing_idx], doc)
                mappings.append(
                    DocumentMapping(
                        raw_doc_id=doc.raw_doc_id,
                        canonical_index=existing_idx,
                        match_reason="doi_exact",
                        confidence=100,
                    )
                )
                continue
            canonical_docs.append(doc)
            canonical_idx = len(canonical_docs) - 1
            index_by_doi[doc.doi] = canonical_idx
            if block_key:
                block_index.setdefault(block_key, []).append(canonical_idx)
            mappings.append(
                DocumentMapping(
                    raw_doc_id=doc.raw_doc_id,
                    canonical_index=canonical_idx,
                    match_reason="new",
                    confidence=100,
                )
            )
            continue
        candidates = block_index.get(block_key, []) if block_key else []

        best_idx = None
        best_score = 0
        tied_dois = set()
        doc_title_norm = normalize_text(doc.title, options)

        for idx in candidates:
            cand = canonical_docs[idx]
            if idx not in titles:
                titles[idx] = normalize_text(cand.title, options)
            score = fuzz.token_set_ratio(doc_title_norm, titles[idx])
            if score > best_score:
                best_score = score
                best_idx = idx
                tied_dois.clear()
            if score == best_score and cand.doi:
                tied_dois.add(cand.doi)

        # Equally good matches to different identifiers cannot be resolved by
        # input order. Leave the unlabelled document apart for inspection.
        ambiguous = len(tied_dois) > 1 and best_score >= doc_merge_threshold
        if best_idx is not None and best_score >= doc_merge_threshold and not ambiguous:
            _merge_into(canonical_docs[best_idx], doc)
            mappings.append(
                DocumentMapping(
                    raw_doc_id=doc.raw_doc_id,
                    canonical_index=best_idx,
                    match_reason="title_year_author_fuzzy",
                    confidence=int(round(best_score)),
                )
            )
        else:
            canonical_docs.append(doc)
            canonical_idx = len(canonical_docs) - 1
            mappings.append(
                DocumentMapping(
                    raw_doc_id=doc.raw_doc_id,
                    canonical_index=canonical_idx,
                    match_reason="ambiguous_title" if ambiguous else "new",
                    confidence=int(round(best_score)) if ambiguous else 100,
                )
            )
            if block_key:
                block_index.setdefault(block_key, []).append(canonical_idx)

    ordered = [mapping for _, mapping in sorted(zip([i for i, _ in indexed], mappings))]
    indices = list(dict.fromkeys(mapping.canonical_index for mapping in ordered))
    new_indexes = {original: i for i, original in enumerate(indices)}
    for mapping in ordered:
        mapping.canonical_index = new_indexes[mapping.canonical_index]
    return [canonical_docs[i] for i in indices], ordered
