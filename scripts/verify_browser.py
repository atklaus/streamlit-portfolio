"""Local, offline Playwright run in a fresh build beside any running previews."""
from __future__ import annotations

import argparse
import http.client
import os
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import time
from contextlib import contextmanager
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web"
PYTHON = os.environ.get("DATABUILDS_API_PYTHON") or "api/.venv/bin/python"
API_SETUP = (
    "From the repository root, install the API with Python 3.11:\n"
    "  python3.11 -m venv api/.venv\n"
    "  api/.venv/bin/python -m pip install -r api/requirements-dev.txt\n"
    "Or set DATABUILDS_API_PYTHON to a prepared Python 3.11 interpreter."
)


def check_dependencies():
    if int(subprocess.check_output(["node", "-p", "process.versions.node.split('.')[0]"])) < 22:
        raise SystemExit("Use Node.js 22 or later.")
    if subprocess.run(["npm", "ls", "--depth=0"], cwd=WEB, stdout=subprocess.DEVNULL).returncode:
        raise SystemExit("Install locked web dependencies with npm --prefix web ci from the repository root.")
    try:
        subprocess.run(
            [PYTHON, "-c", "import sys, importlib.util as util, uvicorn, api.site; "
             "sys.exit(sys.version_info[:2] != (3, 11) or "
             "any(util.find_spec(m) is None for m in ('tensorflow','cv2','sklearn','rapidfuzz')))"],
            cwd=ROOT, check=True,
        )
    except (OSError, subprocess.CalledProcessError):
        raise SystemExit(API_SETUP) from None


def build_preview(folder: Path):
    # Vite clears its output directory. Never rebuild under a user's running server.
    web = folder / "web"
    for name in ("src", "public"):
        shutil.copytree(WEB / name, web / name)
    for name in ("package.json", "index.html", "vite.config.ts", "scripts/prerender.mjs",
                 "scripts/routes.mjs"):
        (web / name).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(WEB / name, web / name)
    (folder / "static").mkdir()
    (folder / "static/images").symlink_to(ROOT / "static/images", target_is_directory=True)
    subprocess.run(["npm", "run", "build"], cwd=web, check=True)
    return web / "dist"


# Run under api/.venv even when the user's default python3 is a different version.
SERVE = """
import socket, sys, uvicorn
from pathlib import Path
from api.site import create_site
sock = socket.socket(fileno=int(sys.argv[1]))
config = uvicorn.Config(create_site(Path(sys.argv[2])), access_log=False)
uvicorn.Server(config).run(sockets=[sock])
"""


@contextmanager
def serve(dist: Path):
    # Pass the *bound* socket to Uvicorn to avoid racing another port allocator.
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
        fd = sock.fileno()
        child = subprocess.Popen(
            [PYTHON, "-c", SERVE, str(fd), str(dist)], cwd=ROOT, pass_fds=(fd,)
        )
    try:
        deadline = time.monotonic() + 45
        while child.poll() is None and time.monotonic() < deadline:
            connection = http.client.HTTPConnection("127.0.0.1", port, timeout=2)
            try:
                connection.request("GET", "/api/v1/health")
                if connection.getresponse().status == 200:
                    break
            except OSError:
                pass
            finally:
                connection.close()
            time.sleep(0.1)
        else:
            raise SystemExit("The isolated API did not become healthy. Check the startup log above.")
        print(f"API health passed on http://127.0.0.1:{port}", flush=True)
        yield port
    finally:
        if child.poll() is None:
            child.terminate()
            try:
                child.wait(timeout=10)
            except subprocess.TimeoutExpired:
                child.kill()
                child.wait()


def verify_captures(out: Path):
    for theme in ("light", "dark"):
        for width in (375, 768, 1440):
            folder = out / "review-screenshots" / f"{theme}-{width}"
            count = sum(image.stat().st_size > 0 for image in folder.glob("*.png"))
            if count != 21:
                raise SystemExit(f"Expected 21 captures in {folder}, found {count}.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--smoke", action="store_true", help="Stop after the Chromium smoke test.")
    args = parser.parse_args()
    os.environ.update(
        DATABUILDS_RELEASE="preview", DATABUILDS_EVENTS="disabled",
        DATABUILDS_TELEMETRY="off", LOGGING_ENABLED="false", WNBA_OFFLINE="1",
        AWS_EC2_METADATA_DISABLED="true", TF_NUM_INTRAOP_THREADS="2", TF_NUM_INTEROP_THREADS="1",
    )
    check_dependencies()
    runs = WEB / ".preview"
    runs.mkdir(exist_ok=True)
    out = Path(tempfile.mkdtemp(dir=runs, prefix="browser-"))
    print(f"Browser evidence: {out}", flush=True)
    with tempfile.TemporaryDirectory(dir=out) as folder:
        dist = build_preview(Path(folder))
        with serve(dist) as port:
            env = dict(os.environ, DATABUILDS_BROWSER_PORT=str(port), DATABUILDS_BROWSER_OUTPUT=str(out))
            subprocess.run(["node", "scripts/smoke-browser.mjs", f"http://127.0.0.1:{port}"],
                           env=env, cwd=WEB, check=True)
            if not args.smoke:
                subprocess.run(["npm", "run", "test:browser", "--", "--config=playwright.review.config.ts"],
                               env=env, cwd=WEB, check=True)
                verify_captures(out)
    print(f"Browser verification passed. Evidence: {out}")


if __name__ == "__main__":
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(143))
    try:
        main()
    except subprocess.CalledProcessError as error:
        sys.exit(error.returncode)
