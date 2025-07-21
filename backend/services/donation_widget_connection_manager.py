import asyncio
import json
import logging
from collections import defaultdict

import redis.asyncio as redis
from fastapi import WebSocket

from ..settings import get_settings

logger = logging.getLogger(__name__)

settings = get_settings()

redis_client = redis.from_url(settings.REDIS_URL, decode_responses=True)


class DonationWidgetConnectionManager:
    def __init__(self) -> None:
        self.active_connections: dict[str, set[WebSocket]] = defaultdict(set)
        self.pubsub_tasks: dict[str, asyncio.Task] = {}

    async def connect(self, websocket: WebSocket, room_id: str):
        await websocket.accept()
        self.active_connections[room_id].add(websocket)
        logger.info(
            (
                f"Donation client connected to room {room_id}. "
                f"Total on this worker: {len(self.active_connections[room_id])}"
            )
        )

        if room_id not in self.pubsub_tasks:
            # Create a listening task for this room if it's the first connection on this worker
            task = asyncio.create_task(self._redis_listener(room_id))
            self.pubsub_tasks[room_id] = task

    def disconnect(self, websocket: WebSocket, room_id: str):
        if room_id in self.active_connections:
            self.active_connections[room_id].discard(websocket)
            logger.info(
                (
                    "Donation client disconnected. "
                    f"Remaining in room {room_id} on this worker: {len(self.active_connections[room_id])}"
                )
            )

            if not self.active_connections[room_id]:
                logger.info(f"No clients left in room {room_id} on this worker. Cleaning up.")
                if room_id in self.pubsub_tasks:
                    self.pubsub_tasks[room_id].cancel()
                    del self.pubsub_tasks[room_id]

                del self.active_connections[room_id]

    async def _redis_listener(self, room_id: str):
        channel = f"donations:{room_id}"

        pubsub = redis_client.pubsub()
        await pubsub.subscribe(channel)
        logger.info(f"Worker subscribed to Redis channel: {channel}")

        try:
            while True:
                message = await pubsub.get_message(ignore_subscribe_messages=True, timeout=None)
                if message and message.get("type") == "message":
                    try:
                        donation_data = json.loads(message["data"])
                        await self._broadcast_to_room_on_worker(room_id, donation_data)
                    except json.JSONDecodeError:
                        logger.error(f"Could not decode message data: {message['data']}")

        except asyncio.CancelledError:
            # This is expected on cleanup
            pass

        except Exception as e:
            logger.error(f"Error in Redis listener for room {room_id}: {e}")

        finally:
            await pubsub.unsubscribe(channel)
            logger.info(f"Worker unsubscribed from Redis channel: {channel}")

    async def _broadcast_to_room_on_worker(self, room_id: str, donation_data: dict):
        if room_id not in self.active_connections:
            return

        message = {"type": "newDonation", "data": donation_data}

        dead_connections = set()
        for connection in self.active_connections[room_id]:
            try:
                await connection.send_json(message)

            except Exception as e:
                logger.error(f"Error sending donation message to client: {e}")
                dead_connections.add(connection)

        # Remove any connections that failed during the broadcast
        self.active_connections[room_id] -= dead_connections
