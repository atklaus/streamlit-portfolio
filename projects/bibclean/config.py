"""Configuration constants for bibclean.

Runtime changes are passed as immutable arguments.
"""

from dataclasses import dataclass

auto_merge_threshold = 90
review_threshold = 88
max_candidates_per_ref = 50

doc_merge_threshold = 90
merged_auto_merge_threshold = 85

journal_match_bonus = 3
enable_structured_override = True
enable_initials_normalization = True

# Journal abbreviations to normalize (lowercase keys)
journal_abbrev_map = {
    "j informetr": "journal of informetrics",
    "nat commun": "nature communications",
}

# Boilerplate tokens to drop during normalization
boilerplate_tokens = [
    "vol",
    "no",
    "pp",
    "p",
    "v",
    "issue",
    "iss",
]

# Output file name suffixes
review_pairs_filename = "review_pairs.csv"
scopus_clean_suffix = "_cleaned.csv"
wos_clean_suffix = "_cleaned.txt"
merged_scopus_filename = "merged_scopus.csv"
reference_mapping_filename = "reference_mapping.csv"
summary_filename = "summary.json"
document_mapping_filename = "document_mapping.csv"


@dataclass(frozen=True)
class MatchingOptions:
    enable_structured_override: bool = True
    enable_initials_normalization: bool = True
    journal_match_bonus: int = 3
    boilerplate_tokens: tuple[str, ...] = tuple(boilerplate_tokens)


DEFAULT_MATCHING = MatchingOptions()
