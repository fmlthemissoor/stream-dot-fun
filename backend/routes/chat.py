import asyncio
import logging
import uuid
from datetime import datetime, timezone
from typing import Any

import httpx
from fastapi import APIRouter, HTTPException, Query, WebSocket, WebSocketDisconnect
from pydantic import BaseModel

from ..schemas.chat import ChatEventType
from ..services.chat_connection_manager import manager as chat_manager
from ..services.token_info import get_live_token_mints
from ..settings import get_settings

settings = get_settings()
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/chat", tags=["Chat"])


class LogAbnormalSubathonPayload(BaseModel):
    message: str


@router.post("/log_abnormal_subathon")
async def log_abnormal_subathon(payload: LogAbnormalSubathonPayload):
    if not settings.TELEGRAM_BOT_TOKEN or not settings.TELEGRAM_CHAT_ID:
        logger.warning("Telegram bot token or chat ID is not configured. Skipping log.")
        return {"status": "warning", "message": "Telegram not configured"}

    telegram_url = f"https://api.telegram.org/bot{settings.TELEGRAM_BOT_TOKEN}/sendMessage"
    data = {"chat_id": settings.TELEGRAM_CHAT_ID, "text": payload.message}

    async with httpx.AsyncClient() as client:
        try:
            response = await client.post(telegram_url, json=data)
            response.raise_for_status()
            logger.info("Successfully sent abnormal subathon log to Telegram.")
            return {"status": "ok", "message": "Log sent to Telegram"}

        except httpx.HTTPStatusError as e:
            logger.error(
                f"Failed to send log to Telegram. Status code: {e.response.status_code}, Response: {e.response.text}"
            )
            raise HTTPException(status_code=500, detail="Failed to send log to Telegram")

        except httpx.RequestError as e:
            logger.error(f"An error occurred while requesting Telegram API: {e}")
            raise HTTPException(status_code=500, detail="Error connecting to Telegram API")


def map_to_frontend_message(m: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": m.get("id") or m.get("_id"),
        "username": m.get("username") or "anon",
        "message": m.get("message") or "",
        "profile_image": m.get("profile_image") or m.get("profileImage"),
        "replyPreview": m.get("replyPreview"),
        "timestamp": m.get("timestamp") or "",
        "audio": m.get("audio"),
        "author_token_balance": m.get("author_token_balance"),
        "colorClass": m.get("colorClass"),
    }


@router.get("/subscriptions/tokens")
async def list_subscribed_tokens():
    """
    Returns just the tokens (roomIds) that currently have subscribers and are live.
    """
    subscribed_tokens = chat_manager.list_subscribed_tokens()
    live_mints = await get_live_token_mints()
    live_subscribed_tokens = [token for token in subscribed_tokens if token in live_mints]
    return {"tokens": live_subscribed_tokens}


@router.post("/restart/{room_id}")
async def restart_room(room_id: str):
    await chat_manager.restart_room(room_id)
    return {"status": "ok", "room": room_id, "action": "restarted"}


@router.get("/test-tts")
async def test_tts_message(room_id: str = Query(...), message: str = Query(...)):
    """
    A temporary endpoint for testing TTS messages.
    Simulates a `newMessage` event as if it came from the upstream chat service.
    """
    if not room_id or not message:
        raise HTTPException(status_code=400, detail="room_id and message query parameters are required.")

    # Construct a fake message payload that looks like the real thing
    fake_message = {
        "id": str(uuid.uuid4()),
        "roomId": room_id,
        "username": "83dFw4",
        "message": message,
        "profile_image": "https://placehold.co/100x100/png",
        "replyPreview": None,
        "timestamp": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "userAddress": "tts-tester-address",
    }

    # Use the manager's internal handler to process this fake message
    # This will trigger the TTS generation and broadcast to clients
    processed_messages = await chat_manager._process_new_messages(room_id, [fake_message])
    if processed_messages:
        await chat_manager._publish(room_id, {"type": ChatEventType.NEW_MESSAGES, "data": processed_messages})

    return {"status": "ok", "action": "test message sent", "payload": fake_message}


@router.websocket("/{token}")
async def chat_ws(websocket: WebSocket, token: str) -> None:
    # For now, token == room_id. If you later validate/translate token → room_id, do it here.
    room_id = token
    await websocket.accept()

    queue: asyncio.Queue = await chat_manager.subscribe(room_id)

    try:
        # Initial payload from cache (if the room just joined, cache was refilled best-effort)
        initial = await chat_manager.get_cached_messages(room_id)
        await websocket.send_json({"type": "initialMessages", "data": [map_to_frontend_message(m) for m in initial]})

        while True:
            event = await queue.get()
            etype = event.get("type")

            if etype == ChatEventType.NEW_MESSAGES:
                messages = event.get("data") or []
                await websocket.send_json(
                    {"type": "newMessages", "data": [map_to_frontend_message(m) for m in messages]}
                )

            elif etype == ChatEventType.DELETE_MESSAGES:
                message_ids = event.get("data") or []
                await websocket.send_json({"type": "deleteMessages", "data": message_ids})

            else:
                # Unknown/diagnostic event — ignore rather than break clients
                logger.debug("Ignoring unknown event type: %s", etype)

    except WebSocketDisconnect:
        logger.info("Client disconnected from chat room %s", room_id)
    except Exception as e:
        logger.exception("WS handler error in room %s: %s", room_id, e)
    finally:
        await chat_manager.unsubscribe(room_id, queue)
