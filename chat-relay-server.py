"""
FastAPI WebSocket relay server for pump.fun chat
Relays messages between browser widgets and pump.fun livechat
"""

import asyncio
from datetime import datetime, timezone
from typing import Dict, Set

import socketio
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()

# Enable CORS for your widget
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify your domain
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Store active connections
class ConnectionManager:
    def __init__(self) -> None:
        self.active_connections: Dict[str, Set[WebSocket]] = {}
        self.pump_connections: Dict[str, socketio.AsyncClient] = {}

    async def connect(self, websocket: WebSocket, room_id: str):
        await websocket.accept()

        if room_id not in self.active_connections:
            self.active_connections[room_id] = set()
            # Create pump.fun connection for this room
            await self.create_pump_connection(room_id)

        self.active_connections[room_id].add(websocket)
        print(f"✅ Client connected to room {room_id}. Total: {len(self.active_connections[room_id])}")

    def disconnect(self, websocket: WebSocket, room_id: str):
        if room_id in self.active_connections:
            self.active_connections[room_id].discard(websocket)
            print(f"🚪 Client disconnected from room {room_id}. Remaining: {len(self.active_connections[room_id])}")

            # Clean up if no more connections
            if not self.active_connections[room_id]:
                asyncio.create_task(self.cleanup_pump_connection(room_id))

    async def broadcast_to_room(self, room_id: str, message: dict):
        if room_id in self.active_connections:
            dead_connections = set()
            for connection in self.active_connections[room_id]:
                try:
                    await connection.send_json(message)
                except Exception as e:
                    print(f"❌ Error sending message to client: {e}")
                    dead_connections.add(connection)

            # Remove dead connections
            self.active_connections[room_id] -= dead_connections

    async def create_pump_connection(self, room_id: str):
        """Create a connection to pump.fun for this room"""
        sio = socketio.AsyncClient(
            reconnection=True,
            reconnection_attempts=0,
            reconnection_delay=1.0,
            reconnection_delay_max=30.0,
            randomization_factor=0.5,
            logger=False,
            engineio_logger=False,
        )

        @sio.event
        async def connect():
            print(f"⚡ Pump.fun connected for room {room_id}")
            await sio.emit(
                "joinRoom",
                {"roomId": room_id, "username": "relay-server"},
                callback=lambda data: asyncio.create_task(self.handle_join_ack(room_id, data)),
            )

        @sio.event
        def disconnect():
            print(f"🚪 Pump.fun disconnected for room {room_id}")

        @sio.on("newMessage")
        def on_new_message(msg):
            asyncio.create_task(self.broadcast_to_room(room_id, {"type": "newMessage", "data": msg}))

        try:
            await sio.connect(
                "wss://livechat.pump.fun",
                transports=["websocket"],
                socketio_path="/socket.io",
                auth={"origin": "https://pump.fun", "timestamp": int(datetime.now(tz=timezone.utc).timestamp() * 1000)},
            )
            self.pump_connections[room_id] = sio
        except Exception as e:
            print(f"❌ Failed to connect to pump.fun for room {room_id}: {e}")

    async def handle_join_ack(self, room_id: str, data):
        """Handle initial messages from pump.fun"""
        print(f"✅ Join ack received for room {room_id}")

        initial_messages = []
        if isinstance(data, list):
            initial_messages = data
        else:
            initial_messages = data.get("messages", [])

        # Send initial messages to all clients in this room
        await self.broadcast_to_room(room_id, {"type": "initialMessages", "data": initial_messages})

    async def cleanup_pump_connection(self, room_id: str):
        """Clean up pump.fun connection when no more clients"""
        if room_id in self.pump_connections:
            await self.pump_connections[room_id].disconnect()
            del self.pump_connections[room_id]
            del self.active_connections[room_id]
            print(f"🧹 Cleaned up pump.fun connection for room {room_id}")


manager = ConnectionManager()


@app.websocket("/chat/{room_id}")
async def websocket_endpoint(websocket: WebSocket, room_id: str):
    await manager.connect(websocket, room_id)
    try:
        while True:
            # Keep connection alive (optional: handle client messages here)
            await websocket.receive_text()
            # For now, we're read-only, so just ignore client messages
    except WebSocketDisconnect:
        manager.disconnect(websocket, room_id)


@app.get("/")
async def root():
    return {"message": "Pump.fun Chat Relay Server"}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
