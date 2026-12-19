"""Verify a combined preview over loopback. Uses the standard library and public fixtures."""

import argparse
from http.client import HTTPConnection
import json
import math
import os
from pathlib import Path
import re
from time import monotonic, sleep

ROOT = Path(__file__).resolve().parents[1]


def worker_sample():
    """The image runs Uvicorn directly as PID 1. Exclude the probe's own memory."""
    fields = Path("/proc/1/stat").read_text().rsplit(") ", 1)[1].split()
    ticks = os.sysconf("SC_CLK_TCK")
    status = Path("/proc/1/status").read_text()
    memory = {
        name: round(int(kib) / 1024, 1)
        for name, kib in re.findall(r"(VmRSS|VmHWM):\s+(\d+) kB", status)
    }
    return {
        "uptime_s": round(
            float(Path("/proc/uptime").read_text().split()[0])
            - int(fields[19]) / ticks,
            3,
        ),
        "cpu_s": (int(fields[11]) + int(fields[12])) / ticks,
        "rss_mib": memory["VmRSS"],
        "peak_rss_mib": memory["VmHWM"],
    }


def check(port, container):
    def request(path, data=None, expected=200, timeout=120):
        headers = {}
        if isinstance(data, dict):
            headers["Content-Type"] = "application/json"
            data = json.dumps(data).encode()
        elif data is not None:
            headers["Content-Type"] = "application/octet-stream"
        conn = HTTPConnection("127.0.0.1", port, timeout=timeout)
        try:
            conn.request(
                "GET" if data is None else "POST", path, body=data, headers=headers
            )
            response = conn.getresponse()
            body = response.read()
            if response.status != expected:
                raise RuntimeError(
                    f"{path} returned {response.status}, expected {expected}"
                )
            return body
        finally:
            conn.close()

    def health():
        assert json.loads(request("/api/v1/health", timeout=3))["status"] == "ok"

    deadline = monotonic() + 120
    while True:
        try:
            health()
            break
        except (ConnectionError, TimeoutError):
            if monotonic() >= deadline:
                raise TimeoutError("No healthy response within 120 seconds")
            sleep(0.1)

    report = {"routes": [], "operations": {}}
    if container:
        report["at_health"] = worker_sample()

    def measured(name, path, payload):
        before = worker_sample() if container else None
        start = monotonic()
        result = json.loads(request(path, payload))
        entry = {"wall_ms": round((monotonic() - start) * 1000, 1)}
        if before:
            after = worker_sample()
            entry.update(after)
            entry["worker_cpu_ms"] = round((after["cpu_s"] - before["cpu_s"]) * 1000, 1)
        report["operations"][name] = entry
        return result

    routes = json.loads((ROOT / "web/src/content/routes.json").read_text())
    assets = set()
    for path, (title, _) in routes.items():
        html = request(path).decode()
        assert f"<title>{title} | DataBuilds</title>" in html, path
        assert "noindex, nofollow" in html and "databuilds-events" not in html, path
        assert '<main id="main"' in html and "<h1" in html, path
        assets.update(re.findall(r'(?:src|href)="(/assets/[^"]+)"', html))
        report["routes"].append(path)
    assert any(path.endswith(".js") for path in assets)
    assert any(path.endswith(".css") for path in assets)
    for path in sorted(assets):
        assert request(path)
    request("/app/wnba_success", expected=308)
    request("/app/telemetry", expected=404)
    request("/api/v1/admin", expected=404)
    request("/api/v1/wnba/roster", {"source": "live"}, expected=503)
    assert request("/api/v1/wnba/paper").startswith(b"%PDF")

    fixtures = json.loads(request("/api/v1/wnba/roster", {"source":"sample"}))["examples"]
    assert len(fixtures) == 6
    for index, row in enumerate(fixtures, 1):
        result = measured(
            f"prediction_{index}",
            "/api/v1/wnba/predict",
            dict(source="sample", season=row["end_year"], player=row["player"], college=row["college"]),
        )
        assert result["scenarios"] and len(result["features"]) == 20
        assert result["label"] is result["probability"] is None
        assert result["status"] == "retired_ncaa_target" and result["stats"] == row["stats"]
        assert result["observed"] == (14 if row["player"] in ("Paige Bueckers","Aliyah Collier") else 20)

    photo = (ROOT / "static/images/frisbee.jpeg").read_bytes()
    result = measured("photograph", "/api/v1/landscape/classify", photo)
    regions = result["regions"]
    assert len(regions) == result["tiles"]
    assert regions[0]["x"] == regions[0]["y"] == 0
    for origin, size in (("x", "width"), ("y", "height")):
        assert regions[-1][origin] + regions[-1][size] == result["resized_" + size]
    scores = result["scores"]
    for row in scores:
        assert sum(r["label"] == row["label"] for r in regions) == row["votes"]
        assert math.isclose(
            sum(r["scores"][row["label"]] for r in regions) / len(regions),
            row["probability"], abs_tol=1e-6,
        )
    assert len(scores) == len({row["label"] for row in scores}) == 6
    assert result["tiles"] == sum(row["votes"] for row in scores) == 70
    assert math.isclose(sum(row["probability"] for row in scores), 1.0, abs_tol=1e-5)
    assert result["label"] == max(scores, key=lambda row: row["probability"])["label"]

    payload = {"mode": "merge", "sample": "both"}
    analysis = measured("cleaner", "/api/v1/cleaner/analyze", payload)
    assert analysis["summary"]["documents"] == 9
    assert analysis["summary"]["canonical_documents"] == 6
    output = measured(
        "export",
        "/api/v1/cleaner/export",
        dict(payload, operation_id=analysis["operation_id"], approved=[]),
    )
    assert len(output["exports"]) == 5
    assert all(item["text"] for item in output["exports"])
    health()
    if container:
        report["final"] = worker_sample()
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8080)
    parser.add_argument(
        "--container", action="store_true", help="Sample the Linux image's PID 1"
    )
    args = parser.parse_args()
    if not __debug__:
        raise SystemExit("Assertions must be enabled")
    print(json.dumps(check(args.port, args.container), indent=2))
