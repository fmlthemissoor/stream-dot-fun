import asyncio
import json
import logging
import re
from typing import Any

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from ..services.chat_connection_manager import manager as chat_manager
from ..settings import get_settings

settings = get_settings()
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/chat", tags=["Chat"])

IPFS_GATEWAY = getattr(settings, "IPFS_GATEWAY", "https://ipfs.io").rstrip("/")
_cid_re = re.compile(r"^[A-Za-z0-9]+$")  # lenient CID check


def _normalize_profile_image(url: str | None) -> str | None:
    if not url:
        return None
    url = url.strip()
    if url.startswith("ipfs://"):
        return f"{IPFS_GATEWAY}/ipfs/{url[len('ipfs://') :]}"
    if not url.startswith("http://") and not url.startswith("https://") and _cid_re.match(url):
        return f"{IPFS_GATEWAY}/ipfs/{url}"
    return url


def _map_msg(m: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": m.get("id") or m.get("_id"),
        "username": m.get("username") or "anon",
        "message": m.get("message") or "",
        "profile_image": _normalize_profile_image(m.get("profile_image") or m.get("profileImage")),
        "replyPreview": m.get("replyPreview"),
        "timestamp": m.get("timestamp") or "",
    }


@router.websocket("/{token}")
async def chat_ws(websocket: WebSocket, token: str):
    # For now, token == room_id. If you later validate/translate token → room_id, do it here.
    room_id = token
    await websocket.accept()

    queue: asyncio.Queue = await chat_manager.subscribe(room_id)

    async def forward_messages_task():
        """Forwards messages from the pub/sub queue to the client."""
        while True:
            event = await queue.get()
            etype = event.get("type")
            if etype == "newMessage":
                await websocket.send_json({"type": "newMessage", "data": _map_msg(event["data"])})
            elif etype == "messageDeleted":
                await websocket.send_json({"type": "messageDeleted", "data": {"messageId": event["data"]["messageId"]}})
            elif etype == "chatWiped":
                msgs = event.get("data") or []
                await websocket.send_json({"type": "chatWiped", "data": [_map_msg(m) for m in msgs]})
            else:
                # Unknown/diagnostic event — ignore rather than break clients
                logger.debug("Ignoring unknown event type: %s", etype)

    async def receive_messages_task():
        """Receives messages from the client (e.g., pings) to keep connection alive."""
        while True:
            try:
                # We don't need to do anything with the data, just receive it.
                # This will raise WebSocketDisconnect if the client closes.
                await websocket.receive_text()
            except WebSocketDisconnect:
                logger.info("WebSocketDisconnect detected while receiving. Client likely closed connection.")
                break  # Exit the loop, which will cause the task to finish.

    send_task = asyncio.create_task(forward_messages_task())
    receive_task = asyncio.create_task(receive_messages_task())

    try:
        # Initial payload from cache (if the room just joined, cache was refilled best-effort)
        initial = await chat_manager.get_cached_messages(room_id)
        await websocket.send_json({"type": "initialMessages", "data": [_map_msg(m) for m in initial]})

        done, pending = await asyncio.wait([send_task, receive_task], return_when=asyncio.FIRST_COMPLETED)
        for task in pending:
            task.cancel()
        for task in done:
            task.result()  # re-raise if any exception occurred

    except WebSocketDisconnect:
        logger.info("Client disconnected from chat room %s", room_id)
    except Exception as e:
        logger.exception("WS handler error in room %s: %s", room_id, e)
    finally:
        send_task.cancel()
        receive_task.cancel()
        await chat_manager.unsubscribe(room_id, queue)


@router.post("/restart/{room_id}")
async def restart_room(room_id: str):
    await chat_manager.restart_room(room_id)
    return {"status": "ok", "room": room_id, "action": "restarted"}
