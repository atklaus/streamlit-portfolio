"""Measure an isolated one-worker service. Run from the root after building web/dist.

Use the API test environment with psutil installed for this probe only.
The child samples its own process. No monitoring endpoints or credentials are needed.
"""

import argparse
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
import io
import json
from multiprocessing import get_context
import os
from pathlib import Path
import platform
import resource
import socket
from statistics import median
import sys
from threading import Thread
from time import perf_counter, process_time, sleep


def serve(pipe, preload):
    os.environ.update(
        LOGGING_ENABLED="false",
        DATABUILDS_TELEMETRY="off",
        WNBA_OFFLINE="1",
        TF_NUM_INTRAOP_THREADS="2",
        TF_NUM_INTEROP_THREADS="1",
        OPENBLAS_NUM_THREADS="1",
        OMP_NUM_THREADS="1",
    )
    import psutil
    import uvicorn

    process = psutil.Process()
    server = uvicorn.Server(
        uvicorn.Config(
            "api.site:warmed_site" if preload else "api.site:app",
            factory=preload,
            workers=1,
            limit_concurrency=24,
            log_level="warning",
            access_log=False,
        )
    )

    def sample():
        try:
            while pipe.recv() == "measure":
                peak = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
                pipe.send(
                    {
                        "rss_mib": round(process.memory_info().rss / 2**20, 1),
                        "peak_mib": round(
                            peak / (2**20 if sys.platform == "darwin" else 1024), 1
                        ),
                        "cpu_s": process_time(),
                    }
                )
        except EOFError:
            pass
        finally:
            server.should_exit = True

    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        pipe.send(sock.getsockname()[1])
        Thread(target=sample, daemon=True).start()
        server.run(sockets=[sock])


@contextmanager
def isolated_service(preload=False):
    import httpx

    ctx = get_context("spawn")
    parent, child = ctx.Pipe()
    process = ctx.Process(target=serve, args=(child, preload))
    start = perf_counter()
    process.start()
    child.close()
    try:
        if not parent.poll(60):
            raise TimeoutError("No port announced")
        port = parent.recv()
        with httpx.Client(
            base_url=f"http://127.0.0.1:{port}", trust_env=False, timeout=120
        ) as client:
            while process.is_alive() and perf_counter() - start < 60:
                try:
                    if client.get("/api/v1/health", timeout=1).json()["status"] == "ok":
                        break
                except httpx.TransportError:
                    pass
                sleep(0.02)
            else:
                raise RuntimeError("No healthy response from the test service")
            yield client, parent, round(1000 * (perf_counter() - start), 1)
    finally:
        parent.close()
        process.join(timeout=15)
        if process.is_alive():
            raise RuntimeError("Probe service did not shut down")


def profile(client, pipe, startup_ms, *, cold_overlap=False):
    from PIL import Image

    def sample():
        pipe.send("measure")
        if not pipe.poll(15):
            raise TimeoutError("No resource sample")
        return pipe.recv()

    records = {}

    def measure(name, action):
        before = sample()
        start = perf_counter()
        value = action()
        elapsed = perf_counter() - start
        after = sample()
        records[name] = dict(
            wall_ms=round(elapsed * 1000, 1),
            cpu_ms=round((after["cpu_s"] - before["cpu_s"]) * 1000, 1),
            rss_mib=after["rss_mib"],
            peak_mib=after["peak_mib"],
        )
        return value

    sleep(0.3)
    idle = sample()
    fixture = json.loads(Path("api/tests/wnba_streamlit.json").read_text())[0]
    payload = {k: fixture[k] for k in ("college", "season", "player")}

    def predict():
        result = (
            client.post("/api/v1/wnba/predict", json=dict(payload, source="sample"))
            .raise_for_status()
            .json()
        )
        assert result["label"] == fixture["label"]
        assert abs(result["probability"] - fixture["probability"]) < 1e-12

    def classify(data, count):
        response = client.post(
            "/api/v1/landscape/classify",
            content=data,
            headers={"Content-Type": "application/octet-stream"},
        )
        result = response.raise_for_status().json()
        assert len(result["scores"]) == 6 and result["tiles"] == count
        # Compare all predictions and geometry across requests independently
        # of elapsed time, which varies even for identical inputs.
        duration = result.pop("inference_ms")
        assert 0 < duration < 120_000
        return result

    def png(size):
        data = io.BytesIO()
        Image.new("RGB", (size, size), color=(45, 120, 210)).save(data, format="PNG")
        return data.getvalue()

    small, large, limit = png(150), png(1200), png(4000)
    photo = Path("static/images/frisbee.jpeg").read_bytes()

    def clean():
        response = client.post(
            "/api/v1/cleaner/analyze", json={"sample": "both", "mode": "merge"}
        )
        assert response.raise_for_status().json()["summary"]["canonical_documents"] == 6

    if cold_overlap:
        # Fresh process, no warm-up. Count only calls that finish while both
        # model requests are still outstanding.
        def timed(call):
            start = perf_counter()
            call()
            return round((perf_counter() - start) * 1000, 1)

        calls = {
            "health": lambda: client.get("/api/v1/health").raise_for_status(),
            "cleaner": clean,
        }
        samples = defaultdict(list)
        with ThreadPoolExecutor(max_workers=2) as pool:
            image = pool.submit(timed, lambda: classify(photo, 70))
            prediction = pool.submit(timed, predict)
            sleep(0.1)
            while not (image.done() or prediction.done()):
                for name, action in calls.items():
                    duration = timed(action)
                    if image.done() or prediction.done():
                        break
                    samples[name].append(duration)
                sleep(0.05)
            prediction_ms = prediction.result()
            image_ms = image.result()
        if any(not samples[name] for name in calls):
            raise RuntimeError("No full overlap observed")
        return dict(
            startup_ms=startup_ms,
            photo_ms=image_ms,
            prediction_ms=prediction_ms,
            during_both_ms=samples,
            after=sample(),
        )

    measure("wnba_first", predict)
    measure("wnba_warm", predict)
    measure("image_first_1", lambda: classify(small, 1))
    measure("image_warm_1", lambda: classify(small, 1))
    expected = measure("photo_70", lambda: classify(photo, 70))
    measure("image_100", lambda: classify(large, 100))
    measure("image_16mp", lambda: classify(limit, 100))

    def probes(inflight=None):
        samples = defaultdict(list)
        for _ in range(8):
            for name, call in (
                ("health", lambda: client.get("/api/v1/health").raise_for_status()),
                ("home", lambda: client.get("/").raise_for_status()),
                ("predict", predict),
                ("cleaner", clean),
            ):
                start = perf_counter()
                call()
                if inflight is not None and inflight.done():
                    raise RuntimeError("Overlap ended before the probe finished")
                samples[name].append((perf_counter() - start) * 1000)
        return {
            k: dict(n=len(v), median_ms=round(median(v), 1), max_ms=round(max(v), 1))
            for k, v in samples.items()
        }

    baseline = probes()
    with ThreadPoolExecutor(max_workers=1) as pool:
        image = pool.submit(classify, photo, 70)
        sleep(0.1)
        start = perf_counter()
        busy = client.post(
            "/api/v1/landscape/classify",
            content=small,
            headers={"Content-Type": "application/octet-stream"},
        )
        busy_ms = round((perf_counter() - start) * 1000, 1)
        assert busy.status_code == 503 and "busy" in busy.json()["detail"]
        overlap = probes(image)
        assert image.result() == expected
    measure("image_recovery", lambda: classify(small, 1))
    sleep(1)
    settled = sample()
    return dict(
        platform=platform.system(),
        machine=platform.machine(),
        python=platform.python_version(),
        startup_ms=startup_ms,
        idle=idle,
        settled=settled,
        operations=records,
        baseline=baseline,
        during_photo=overlap,
        second_upload_503_ms=busy_ms,
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--cold-overlap",
        action="store_true",
        help="Start both models together and measure health and Cleaner during startup.",
    )
    parser.add_argument(
        "--preload", action="store_true", help="Load both models before listening."
    )
    args = parser.parse_args()
    if args.preload and args.cold_overlap:
        parser.error("Cold model contention requires lazy startup")
    if not Path("web/dist/assets").is_dir():
        raise SystemExit("Build the preview before profiling")
    with isolated_service(args.preload) as service:
        print(json.dumps(profile(*service, cold_overlap=args.cold_overlap), indent=2))
