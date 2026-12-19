from typing import Tuple

import re

from rapidfuzz import fuzz

from .. import config
from ..models import Reference


def _journal_key(norm_text: str) -> str:
    for full_name in config.journal_abbrev_map.values():
        pattern = r"\b" + re.escape(full_name) + r"\b"
        if re.search(pattern, norm_text):
            return full_name
    return ""


def score_pair(
    ref_a: Reference,
    ref_b: Reference,
    options: config.MatchingOptions = config.DEFAULT_MATCHING,
    *,
    evidence: dict | None = None,
    evidence_range: range = range(101),
) -> Tuple[int, str]:
    if ref_a.doi and ref_b.doi and ref_a.doi == ref_b.doi:
        return 100, "doi_exact"

    base_score = fuzz.token_set_ratio(ref_a.norm, ref_b.norm)
    adjustments = 0

    if ref_a.year and ref_b.year and ref_a.year != ref_b.year:
        adjustments -= 10
    if (
        ref_a.first_author
        and ref_b.first_author
        and ref_a.first_author != ref_b.first_author
    ):
        adjustments -= 10
    journal_a = _journal_key(ref_a.norm)
    journal_b = _journal_key(ref_b.norm)
    if journal_a and journal_a == journal_b:
        adjustments += options.journal_match_bonus

    confidence = int(round(base_score + adjustments))
    confidence = max(0, min(100, confidence))
    before_floor = confidence
    if options.enable_structured_override:
        if (
            ref_a.year
            and ref_b.year
            and ref_a.year == ref_b.year
            and ref_a.volume
            and ref_b.volume
            and ref_a.volume == ref_b.volume
            and ref_a.page
            and ref_b.page
            and ref_a.page == ref_b.page
        ):
            confidence = max(confidence, 98)
    if evidence is not None and confidence in evidence_range:

        def fields(ref, journal):
            return dict(
                normalized=ref.norm,
                first_author=ref.first_author,
                year=ref.year,
                doi=ref.doi,
                volume=ref.volume,
                page=ref.page,
                journal=journal or None,
            )

        evidence.update(
            a=fields(ref_a, journal_a),
            b=fields(ref_b, journal_b),
            group=ref_a.block_key.partition(":")[0],
            token_score=base_score,
            adjustment=adjustments,
            structured_floor=confidence > before_floor,
        )
    return confidence, "fuzzy"
