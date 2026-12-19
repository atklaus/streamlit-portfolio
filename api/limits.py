"""Admission before JSON parsing or image decoding, including chunked requests."""

import asyncio
from threading import BoundedSemaphore

from fastapi.responses import JSONResponse

IMAGE_SLOTS = BoundedSemaphore(1)
CLEANER_SLOTS = BoundedSemaphore(2)


class RequestLimits:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] != "POST":
            return await self.app(scope, receive, send)
        path = scope["path"]
        slots, limit = None, 8192
        if path == "/api/v1/landscape/classify":
            slots, limit = IMAGE_SLOTS, 25 * 1024 * 1024
        elif path.startswith("/api/v1/cleaner/"):
            slots, limit = CLEANER_SLOTS, 3 * 1024 * 1024

        async def error(status, detail):
            await JSONResponse({"detail": detail}, status_code=status)(
                scope, receive, send
            )

        if slots and not slots.acquire(blocking=False):
            return await error(503, "Service busy. Try again shortly.")
        try:
            data = bytearray()

            async def read():
                while True:
                    message = await receive()
                    if message["type"] == "http.disconnect":
                        return False
                    chunk = message.get("body", b"")
                    if len(data) + len(chunk) > limit:
                        await error(413, "The upload is too large. Try a smaller file.")
                        return False
                    data.extend(chunk)
                    if not message.get("more_body"):
                        return True

            try:
                if not await asyncio.wait_for(read(), timeout=45):
                    return
            except asyncio.TimeoutError:
                return await error(
                    408, "The upload took too long. Check your connection and try again."
                )
            if (
                path == "/api/v1/landscape/classify"
                and dict(scope["headers"]).get(b"content-type")
                != b"application/octet-stream"
            ):
                return await error(415, "Send image bytes as application/octet-stream.")
            sent = False

            async def replay():
                nonlocal sent
                if sent:
                    return await receive()
                sent = True
                body = bytes(data)
                data.clear()
                return {"type": "http.request", "body": body, "more_body": False}

            return await self.app(scope, replay, send)
        finally:
            if slots:
                slots.release()
