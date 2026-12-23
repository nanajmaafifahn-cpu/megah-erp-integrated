import asyncio
import json
from datetime import datetime, timezone
from typing import Any


class EventBroker:
    """In-memory pub/sub broker for SSE and WebSocket realtime updates."""

    def __init__(self) -> None:
        self._subscribers: set[asyncio.Queue] = set()
        self._loop: asyncio.AbstractEventLoop | None = None

    def set_loop(self, loop: asyncio.AbstractEventLoop) -> None:
        self._loop = loop

    def subscribe(self) -> asyncio.Queue:
        queue: asyncio.Queue = asyncio.Queue(maxsize=100)
        self._subscribers.add(queue)
        return queue

    def unsubscribe(self, queue: asyncio.Queue) -> None:
        self._subscribers.discard(queue)

    def publish_sync(self, event_type: str, payload: dict[str, Any]) -> None:
        message = {
            "type": event_type,
            "payload": payload,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
        if not self._subscribers:
            return

        def _dispatch():
            for q in list(self._subscribers):
                try:
                    q.put_nowait(message)
                except asyncio.QueueFull:
                    try:
                        q.get_nowait()
                        q.put_nowait(message)
                    except Exception:
                        pass

        if self._loop and self._loop.is_running():
            self._loop.call_soon_threadsafe(_dispatch)
        else:
            _dispatch()


broker = EventBroker()


def format_sse(event: dict[str, Any]) -> str:
    return f"event: {event.get('type', 'update')}\ndata: {json.dumps(event, default=str)}\n\n"
