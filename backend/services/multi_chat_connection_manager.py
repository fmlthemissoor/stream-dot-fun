import asyncio
import logging
from datetime import datetime, timezone

import socketio

logger = logging.getLogger(__name__)

PUMP_FUN_URL = "wss://livechat.pump.fun"


class MultiChatConnectionManager:
    def __init__(self):
        self.server = socketio.AsyncServer(async_mode="asgi", cors_allowed_origins="*")
        # By setting an empty socketio_path, we bypass the faulty path-stripping
        # in the Socket.IO wrapper and let the underlying Engine.IO server
        # handle the routing, which it does correctly.
        self.app = socketio.ASGIApp(self.server, socketio_path="")

        self.pump_client = socketio.AsyncClient(
            reconnection=True,
            reconnection_attempts=0,
            reconnection_delay=1.0,
            reconnection_delay_max=30.0,
            randomization_factor=0.5,
            logger=False,
            engineio_logger=False,
        )

        self._pump_connected = asyncio.Event()
        self.frontend_sids = set()

        self.register_frontend_handlers()
        self.register_pump_handlers()

    async def run_pump_client(self):
        logger.info("Attempting to connect to pump.fun...")
        try:
            await self.pump_client.connect(
                PUMP_FUN_URL,
                transports=["websocket"],
                socketio_path="/socket.io",
                auth={"origin": "https://pump.fun", "timestamp": int(datetime.now(tz=timezone.utc).timestamp() * 1000)},
            )
            await self.pump_client.wait()
        except asyncio.CancelledError:
            logger.info("Pump.fun client task cancelled.")
            raise
        except Exception as e:
            logger.error(f"Failed to connect to pump.fun: {e}")
        finally:
            if self.pump_client.connected:
                await self.pump_client.disconnect()
            logger.info("Pump.fun client task finished.")
            self._pump_connected.clear()

    def is_pump_connected(self):
        return self._pump_connected.is_set()

    def register_pump_handlers(self):
        @self.pump_client.event
        async def connect():
            logger.info("Connected to pump.fun")
            self._pump_connected.set()

        @self.pump_client.event
        async def disconnect():
            logger.warning("Disconnected from pump.fun")
            self._pump_connected.clear()

        @self.pump_client.on("*")
        async def catch_all(event, *args):
            logger.debug(f"Relaying event '{event}' from pump.fun to frontend clients with args: {args}")
            await self.server.emit(event, *args)

    def register_frontend_handlers(self):
        @self.server.event
        async def connect(sid, environ, auth):
            logger.info(f"Frontend client connected: {sid}")
            self.frontend_sids.add(sid)

        @self.server.event
        def disconnect(sid):
            logger.info(f"Frontend client disconnected: {sid}")
            self.frontend_sids.discard(sid)

        @self.server.on("joinRoom")
        async def join_room(sid, data):
            logger.debug(f"Relaying 'joinRoom' from {sid}: {data}")
            if self.pump_client.connected:
                await self.pump_client.emit("joinRoom", data)
            else:
                logger.warning("Cannot relay 'joinRoom': not connected to pump.fun.")

        @self.server.on("leaveRoom")
        async def leave_room(sid, data):
            logger.debug(f"Relaying 'leaveRoom' from {sid}: {data}")
            if self.pump_client.connected:
                await self.pump_client.emit("leaveRoom", data)
            else:
                logger.warning("Cannot relay 'leaveRoom': not connected to pump.fun.")

        @self.server.on("getMessageHistory")
        async def get_message_history(sid, data):
            logger.debug(f"Relaying 'getMessageHistory' from {sid}: {data}")
            if self.pump_client.connected:
                try:
                    response = await self.pump_client.call("getMessageHistory", data, timeout=10)
                    return response
                except Exception as e:
                    logger.error(f"Error calling getMessageHistory on pump.fun: {e}")
                    return []
            else:
                logger.warning("Cannot relay 'getMessageHistory': not connected to pump.fun.")
                return []


# Singleton instance
manager = MultiChatConnectionManager()
