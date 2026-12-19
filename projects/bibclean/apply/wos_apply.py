from typing import List, Tuple


def apply_mapping_to_wos_records(
    records: List[List[Tuple[str, str]]],
    mapping: dict[str, str],
    *,
    deduplicate: bool = False,
) -> List[List[Tuple[str, str]]]:
    updated_records: List[List[Tuple[str, str]]] = []
    for record in records:
        updated = []
        seen = set()
        for tag, value in record:
            if tag == "CR":
                raw = value.strip()
                canonical = mapping.get(raw, raw)
                if not deduplicate or canonical not in seen:
                    updated.append((tag, canonical))
                    seen.add(canonical)
            else:
                updated.append((tag, value))
        updated_records.append(updated)
    return updated_records
