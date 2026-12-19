"""Exercise bounded Cleaner analysis and export with a generated Scopus CSV.

Run with api/.venv/bin/python -m scripts.benchmark_cleaner from the repository root.
Includes parsing and temporary files, excludes HTTP, base64 and browser downloads.
"""

import csv
from io import StringIO
import json
from statistics import median
from time import perf_counter

from projects.bibclean.service import RunOptions, run


def corpus():
    out = StringIO()
    rows = csv.writer(out)
    rows.writerow(["Authors", "Title", "Year", "DOI", "References"])

    def citation(i):
        author = chr(65 + i % 26) + chr(97 + i // 26 % 26)
        year = 1990 + i % 10
        doi = f" doi:10.5555/fixture.{i}" if i % 3 == 0 else ""
        return f"{author}, K. ({year}) Field study {i}, Journal of Methods, {i+1}, 101-105{doi}"

    refs = [citation(i) for i in range(1500)]
    for i in range(1000):
        citations = "; ".join(refs[(5 * i + j) % len(refs)] for j in range(5))
        rows.writerow(["Doe J", f"Sample {i}", 2024, f"10.5555/doc.{i}", citations])
    return out.getvalue().encode()


if __name__ == "__main__":
    data = corpus()
    args = ([(".csv", data)], "clean", RunOptions(auto_merge_threshold=85, review_threshold=85))
    analysis = run(*args)
    summary = analysis["summary"]
    assert (summary["documents"], summary["references"], summary["unique_references"]) == (1000, 5000, 1500)
    timings = {}
    for stage in ("analysis", "export"):
        values = []
        for trial in range(5):
            start = perf_counter()
            if stage == "export":
                results = run(*args, set(), analysis["operation_id"])
                assert len(results["exports"]) == 4
            else:
                assert run(*args)["summary"] == summary
            values.append((perf_counter() - start) * 1000)
        timings[stage + "_median_ms"] = round(median(values), 1)
    print(json.dumps({"bytes": len(data), **summary, **timings}, indent=2))
