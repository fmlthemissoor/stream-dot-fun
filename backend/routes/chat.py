import logging

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from ..services.chat_connection_manager import ChatConnectionManager
from ..settings import get_settings

settings = get_settings()
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/chat", tags=["Chat"])


manager = ChatConnectionManager()


@router.websocket("/{room_id}")
async def websocket_endpoint(websocket: WebSocket, room_id: str):
    await manager.connect(websocket, room_id)

    try:
        while True:
            # Keep connection alive (optional: handle client messages here)
            await websocket.receive_text()
            # For now, we're read-only, so just ignore client messages

    except WebSocketDisconnect:
        manager.disconnect(websocket, room_id)
