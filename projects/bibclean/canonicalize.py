from __future__ import annotations

from typing import Dict, Iterable, List, Tuple

import pandas as pd

from . import config
from .match.blocking import build_block_key
from .match.cluster import build_clusters
from .match.scoring import score_pair
from .models import Reference
from .normalize.parse import (
    extract_doi,
    extract_first_author,
    extract_page_or_article,
    extract_volume,
    extract_year,
)
from .normalize.text import normalize_text


class ReviewLimitExceeded(ValueError):
    """The bounded API cannot return a larger review queue."""


def _build_reference(raw: str, options: config.MatchingOptions) -> Reference:
    norm = normalize_text(raw, options)
    doi = extract_doi(raw)
    year = extract_year(raw)
    first_author = extract_first_author(raw)
    volume = extract_volume(norm)
    page = extract_page_or_article(norm, year, volume)
    temp = Reference(
        raw=raw,
        norm=norm,
        doi=doi,
        year=year,
        first_author=first_author,
        volume=volume,
        page=page,
        block_key="",
    )
    block_key = build_block_key(temp)
    return Reference(
        raw=raw,
        norm=norm,
        doi=doi,
        year=year,
        first_author=first_author,
        volume=volume,
        page=page,
        block_key=block_key,
    )


def canonicalize_references(
    raw_references: Iterable[str],
    *,
    options: config.MatchingOptions = config.DEFAULT_MATCHING,
    auto_merge_threshold: int | None = None,
    review_threshold: int | None = None,
    return_review_pairs: bool = False,
    max_candidates_per_ref: int | None = None,
    max_review_pairs: int | None = None,
    include_evidence: bool = False,
) -> (
    Tuple[pd.DataFrame, Dict, Dict[str, str]]
    | Tuple[pd.DataFrame, Dict, Dict[str, str], pd.DataFrame]
):
    auto_merge_threshold = (
        config.auto_merge_threshold
        if auto_merge_threshold is None
        else auto_merge_threshold
    )
    review_threshold = (
        config.review_threshold if review_threshold is None else review_threshold
    )
    max_candidates_per_ref = (
        config.max_candidates_per_ref
        if max_candidates_per_ref is None
        else max_candidates_per_ref
    )
    raw_list = [r.strip() for r in raw_references if r and str(r).strip()]
    if not raw_list:
        mapping_df = pd.DataFrame(
            columns=[
                "raw_reference",
                "canonical_reference",
                "cluster_id",
                "confidence",
                "reason",
            ]
        )
        summary = {
            "total_reference_instances": 0,
            "unique_reference_count": 0,
            "clusters": 0,
            "auto_merged_clusters": 0,
            "manual_review_count": 0,
            "compared_pairs": 0,
            "missing_doi": 0,
            "doi_groups": 0,
            "thresholds": {
                "auto_merge_threshold": auto_merge_threshold,
                "review_threshold": review_threshold,
                "max_candidates_per_ref": max_candidates_per_ref,
            },
        }
        if return_review_pairs:
            review_pairs_df = pd.DataFrame(
                columns=[
                    "raw_reference_a",
                    "raw_reference_b",
                    "confidence",
                ]
            )
            return mapping_df, summary, {}, review_pairs_df
        return mapping_df, summary, {}
    unique_raws = sorted(set(raw_list))

    refs: List[Reference] = [_build_reference(raw, options) for raw in unique_raws]

    blocks: Dict[str, List[int]] = {}
    for idx, ref in enumerate(refs):
        blocks.setdefault(ref.block_key, []).append(idx)

    edges: List[Tuple[int, int, int]] = []
    best_score: Dict[int, int] = {idx: 0 for idx in range(len(refs))}
    doi_match: Dict[int, bool] = {idx: False for idx in range(len(refs))}
    edge_confidence: Dict[int, int] = {idx: 0 for idx in range(len(refs))}
    review_pairs: list[dict] = []
    review_scores = range(review_threshold, auto_merge_threshold)

    compared_pairs = 0
    for indices in blocks.values():
        indices.sort(key=lambda i: refs[i].raw)
        for offset, i in enumerate(indices):
            compare_to = indices[offset + 1 : offset + 1 + max_candidates_per_ref]
            compared_pairs += len(compare_to)
            for j in compare_to:
                # Explain only review candidates, while the parsed fields and
                # score components are still available.
                evidence = {} if include_evidence else None
                confidence, reason = score_pair(
                    refs[i],
                    refs[j],
                    options,
                    evidence=evidence,
                    evidence_range=review_scores,
                )
                if confidence > best_score[i]:
                    best_score[i] = confidence
                if confidence > best_score[j]:
                    best_score[j] = confidence
                if reason == "doi_exact":
                    doi_match[i] = True
                    doi_match[j] = True
                if confidence >= auto_merge_threshold:
                    edges.append((i, j, confidence))
                    if confidence > edge_confidence[i]:
                        edge_confidence[i] = confidence
                    if confidence > edge_confidence[j]:
                        edge_confidence[j] = confidence
                elif confidence >= review_threshold:
                    if (
                        max_review_pairs is not None
                        and len(review_pairs) >= max_review_pairs
                    ):
                        raise ReviewLimitExceeded
                    review_pairs.append(
                        {
                            "raw_reference_a": refs[i].raw,
                            "raw_reference_b": refs[j].raw,
                            "confidence": confidence,
                            **({"evidence": evidence} if include_evidence else {}),
                        }
                    )

    clusters, canonical_by_root = build_clusters(refs, edges)

    root_by_index: Dict[int, int] = {}
    for root, indices in clusters.items():
        for idx in indices:
            root_by_index[idx] = root

    cluster_order = []
    for root, canonical_idx in canonical_by_root.items():
        cluster_order.append((refs[canonical_idx].raw, root))
    cluster_order.sort(key=lambda item: item[0])

    cluster_id_by_root = {root: i + 1 for i, (_, root) in enumerate(cluster_order)}

    rows = []
    manual_needed_count = 0
    auto_merged_clusters = 0

    for root, indices in clusters.items():
        if len(indices) > 1:
            auto_merged_clusters += 1

    for idx, ref in enumerate(refs):
        root = root_by_index[idx]
        cluster_id = cluster_id_by_root[root]
        cluster_size = len(clusters[root])
        canonical_ref = refs[canonical_by_root[root]].raw

        if cluster_size > 1:
            reason = "doi_exact" if doi_match[idx] else "fuzzy_high"
            confidence = 100 if doi_match[idx] else edge_confidence[idx]
            canonical_reference = canonical_ref
        else:
            confidence = best_score[idx]
            if confidence >= review_threshold:
                reason = "manual_needed"
                manual_needed_count += 1
            else:
                reason = "unique"
            canonical_reference = ref.raw

        rows.append(
            {
                "raw_reference": ref.raw,
                "canonical_reference": canonical_reference,
                "cluster_id": cluster_id,
                "confidence": confidence,
                "reason": reason,
            }
        )

    mapping_df = pd.DataFrame(rows)
    mapping_df = mapping_df.sort_values("raw_reference").reset_index(drop=True)

    mapping_dict = {
        row["raw_reference"]: row["canonical_reference"]
        for row in mapping_df.to_dict(orient="records")
    }

    summary = {
        "total_reference_instances": len(raw_list),
        "unique_reference_count": len(refs),
        "clusters": len(clusters),
        "auto_merged_clusters": auto_merged_clusters,
        "manual_review_count": manual_needed_count,
        "compared_pairs": compared_pairs,
        "missing_doi": sum(not ref.doi for ref in refs),
        "doi_groups": sum(
            key.startswith("doi:") and len(block) > 1 for key, block in blocks.items()
        ),
        "thresholds": {
            "auto_merge_threshold": auto_merge_threshold,
            "review_threshold": review_threshold,
            "max_candidates_per_ref": max_candidates_per_ref,
        },
        "review_pair_count": len(review_pairs),
    }

    if return_review_pairs:
        review_pairs_df = pd.DataFrame(review_pairs)
        return mapping_df, summary, mapping_dict, review_pairs_df
    return mapping_df, summary, mapping_dict
