import asyncio
import json
import logging
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from datetime import datetime, timezone

import httpx
import redis.asyncio as redis
import socketio
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlmodel import Session, SQLModel

from .db.session import engine, get_session
from .routes import donation_link as donation_link_routes
from .services.chain_watcher import ChainWatcherService
from .services.donation import DonationService
from .services.donation_worker import DonationWorkerService
from .settings import get_settings

load_dotenv()
settings = get_settings()

is_dev = settings.ENVIRONMENT == "dev"

# Configure logging
logging.basicConfig(
    # TODO: remove this
    # level=logging.DEBUG if is_dev else logging.INFO,
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger(__name__)

# Setup Redis client
redis_client = redis.from_url(settings.REDIS_URL, decode_responses=True)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Handle application startup and shutdown."""
    # Startup
    logger.info("🚀 Starting up application...")
    logger.info("📊 Creating database tables...")
    SQLModel.metadata.create_all(engine)
    logger.info("✅ Database tables created successfully!")

    # Start chain watcher
    db_session = next(get_session())
    chain_watcher = ChainWatcherService(db_session)
    watcher_task = asyncio.create_task(chain_watcher.watch_transactions())
    logger.info("🔗 Chain watcher started successfully!")

    # Start donation worker
    donation_worker = DonationWorkerService(db_session)
    worker_task = asyncio.create_task(donation_worker.start_worker())
    logger.info("💰 Donation worker started successfully!")

    yield

    # Shutdown
    logger.info("🛑 Shutting down application...")

    # Stop donation worker
    await donation_worker.stop_worker()
    worker_task.cancel()
    try:
        await worker_task
    except asyncio.CancelledError:
        logger.info("💰 Donation worker stopped")

    # Stop chain watcher
    watcher_task.cancel()
    try:
        await watcher_task
    except asyncio.CancelledError:
        logger.info("🔗 Chain watcher stopped")

    logger.info("✅ Application shutdown complete!")


# Configure logging
logging.basicConfig(
    level=logging.DEBUG if is_dev else logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger(__name__)

app = FastAPI(
    root_path="/v1",
    openapi_url="/openapi.json" if is_dev else None,
    docs_url="/docs" if is_dev else None,
    redoc_url="/redoc" if is_dev else None,
    lifespan=lifespan,
)

# Enable CORS for your widget
allowed_origins = settings.ALLOWED_ORIGINS.split(",")
allowed_origins = [origin.strip() for origin in allowed_origins if origin.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(donation_link_routes.router)

MAX_CACHE_SIZE = 50


# Store active connections
class ConnectionManager:
    def __init__(self) -> None:
        self.active_connections: dict[str, set[WebSocket]] = defaultdict(set)
        self.pump_connections: dict[str, socketio.AsyncClient] = defaultdict(socketio.AsyncClient)
        self.message_cache: dict[str, deque] = defaultdict(lambda: deque(maxlen=MAX_CACHE_SIZE))
        self.initial_messages_received: dict[str, asyncio.Event] = defaultdict(asyncio.Event)

    async def connect(self, websocket: WebSocket, room_id: str):
        await websocket.accept()

        # Create pump.fun connection for this room if it doesn't exist
        if room_id not in self.pump_connections:
            await self.create_pump_connection(room_id)

        self.active_connections[room_id].add(websocket)
        logger.info(f"Client connected to room {room_id}. Total: {len(self.active_connections[room_id])}")

        # Send cached messages to the new client
        initial_messages = list(self.message_cache.get(room_id, []))
        if initial_messages:
            logger.info(f"Sending {len(initial_messages)} cached messages to new client in room {room_id}")
            await websocket.send_json({"type": "initialMessages", "data": initial_messages})

    def disconnect(self, websocket: WebSocket, room_id: str):
        if room_id in self.active_connections:
            self.active_connections[room_id].discard(websocket)
            logger.info(f"Client disconnected from room {room_id}. Remaining: {len(self.active_connections[room_id])}")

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
                    logger.error(f"Error sending message to client: {e}")
                    dead_connections.add(connection)

            # Remove dead connections
            self.active_connections[room_id] -= dead_connections

    async def create_pump_connection(self, room_id: str):
        """Create a connection to pump.fun for this room"""
        self.initial_messages_received[room_id].clear()  # Reset event for this room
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
            logger.info(f"pump.fun connected for room {room_id}")
            await sio.emit(
                "joinRoom",
                {"roomId": room_id, "username": "relay-server"},
                callback=lambda data: asyncio.create_task(self.handle_join(room_id, data)),
            )

        @sio.event
        def disconnect():
            logger.info(f"pump.fun disconnected for room {room_id}")

        @sio.on("newMessage")
        def on_new_message(msg: dict) -> None:
            # Add to the right (end) of the deque
            self.message_cache[room_id].append(msg)
            asyncio.create_task(self.broadcast_to_room(room_id, {"type": "newMessage", "data": msg}))

        @sio.on("messageDeleted")
        def on_message_deleted(data: dict):
            logger.info(f"Message deleted: {data}")
            room_id = data.get("roomId")
            message_id = data.get("messageId")

            if not room_id or not message_id:
                return

            try:
                # The messageId from the event is the timestamp of the message to be deleted.
                message_id_to_delete = int(message_id)
                logger.info(f"Attempting to delete message with timestamp: {message_id_to_delete} in room {room_id}")
                logger.warning(len(self.message_cache[room_id]))

                # Create a new deque excluding the message with the matching timestamp.
                # The timestamp in the message payload is a string, so it needs to be parsed.
                new_cache = deque(
                    [
                        m
                        for m in self.message_cache[room_id]
                        if int(
                            datetime.fromisoformat(str(m.get("timestamp")).replace("Z", "+00:00")).timestamp() * 1000
                        )
                        != message_id_to_delete
                    ],
                    maxlen=self.message_cache[room_id].maxlen,
                )

                if len(new_cache) < len(self.message_cache[room_id]):
                    logger.info(f"Message with timestamp {message_id_to_delete} deleted from cache for room {room_id}")
                    self.message_cache[room_id] = new_cache
                    asyncio.create_task(self.broadcast_to_room(room_id, {"type": "messageDeleted", "data": data}))
                else:
                    logger.warning(
                        f"Message with timestamp {message_id_to_delete} not found in cache for room {room_id}"
                    )

            except (ValueError, TypeError) as e:
                logger.error(f"Could not process messageDeleted event, invalid messageId: {message_id}. Error: {e}")

        @sio.on("userMessagesWiped")
        def on_user_messages_wiped(data: dict) -> None:
            logger.info(f"User messages wiped: {json.dumps(data, indent=2)}")
            room_id: str | None = data.get("roomId")
            if not room_id:
                return

            sio_connection = self.pump_connections.get(room_id)
            if not (sio_connection and sio_connection.connected):
                logger.warning(f"No connection to pump.fun for room {room_id}, skipping history fetch.")
                return

            logger.info(f"Fetching message history for room {room_id} after wipe.")
            asyncio.create_task(
                sio_connection.emit(
                    "getMessageHistory",
                    {"roomId": room_id, "before": None, "limit": 10},
                    callback=lambda history_data: asyncio.create_task(
                        self.handle_wiped_messages_history(room_id, history_data)
                    ),
                )
            )

        try:
            await sio.connect(
                "wss://livechat.pump.fun",
                transports=["websocket"],
                socketio_path="/socket.io",
                auth={"origin": "https://pump.fun", "timestamp": int(datetime.now(tz=timezone.utc).timestamp() * 1000)},
            )
            self.pump_connections[room_id] = sio
            logger.info(f"Waiting for initial messages for room {room_id}...")
            await self.initial_messages_received[room_id].wait()
            logger.info(f"Initial messages received for room {room_id}.")
        except Exception as e:
            logger.error(f"Failed to connect to pump.fun for room {room_id}: {e}")
            self.initial_messages_received[room_id].set()  # Unblock waiters on failure

    async def handle_join(self, room_id: str, data: dict):
        """Handle initial messages from pump.fun and cache them."""
        logger.info(f"Join ack received for room {room_id}, caching initial messages.")

        initial_messages = data.get("messages", [])
        if not initial_messages:
            logger.warning(f"No initial messages received for room {room_id}")

        # The messages from pump.fun come as newest to oldest.
        # We sort by timestamp to ensure they are ordered oldest to newest.
        initial_messages.reverse()

        # Check sorting order:
        timestamps = [
            int(datetime.fromisoformat(str(m.get("timestamp")).replace("Z", "+00:00")).timestamp() * 1000)
            for m in initial_messages
        ]
        assert timestamps == sorted(timestamps)

        self.message_cache[room_id].clear()

        for msg in initial_messages[-MAX_CACHE_SIZE:]:
            # append adds to the right, so cache is [oldest, ..., newest]
            self.message_cache[room_id].append(msg)

        logger.info(f"Cached {len(self.message_cache[room_id])} initial messages from join for room {room_id}")

        sio = self.pump_connections.get(room_id)
        if sio and sio.connected and len(self.message_cache[room_id]) < MAX_CACHE_SIZE:
            logger.info(
                (
                    f"Cache has {len(self.message_cache[room_id])} messages, "
                    f"fetching history to fill up to {MAX_CACHE_SIZE} for room {room_id}."
                )
            )
            await sio.emit(
                "getMessageHistory",
                {"roomId": room_id, "before": None, "limit": MAX_CACHE_SIZE},
                callback=lambda history_data: asyncio.create_task(self.handle_message_history(room_id, history_data)),
            )

        else:
            # If no connection or cache is full, we still unblock clients with what we have
            if not (sio and sio.connected):
                logger.warning(f"No connection to pump.fun for room {room_id}, unblocking clients with what we have")
            else:
                logger.info(
                    (
                        f"Cache for room {room_id} has {len(self.message_cache[room_id])} messages, "
                        f"which is not less than {MAX_CACHE_SIZE}. Skipping history fetch."
                    )
                )

            self.initial_messages_received[room_id].set()

    async def handle_message_history(self, room_id: str, data: list):
        """Callback for getMessageHistory, merges latest messages into the cache."""
        logger.info(f"Message history: {[m.get('message') for m in data[::-1]]}")
        history_messages = data
        history_messages.reverse()

        timestamps = [
            int(datetime.fromisoformat(str(m.get("timestamp")).replace("Z", "+00:00")).timestamp() * 1000)
            for m in history_messages
        ]
        assert timestamps == sorted(timestamps)

        logger.info(f"Received {len(history_messages)} messages from history for room {room_id}")

        if not history_messages:
            logger.warning(f"No history messages received for room {room_id}")
            return

        self.message_cache[room_id] = deque(history_messages, maxlen=MAX_CACHE_SIZE)

        logger.info(
            (
                f"Message history ({len(self.message_cache[room_id])} messages): "
                f"{[m.get('message') for m in self.message_cache[room_id]]}"
            )
        )

        self.initial_messages_received[room_id].set()

    async def handle_wiped_messages_history(self, room_id: str, data: list):
        """Callback for getMessageHistory after a wipe event, replaces cache and notifies clients."""
        logger.info(f"Received message history after wipe for room {room_id}")
        history_messages = data

        if not history_messages:
            logger.warning(f"No history messages received for room {room_id} after wipe.")
            self.message_cache[room_id].clear()
            asyncio.create_task(self.broadcast_to_room(room_id, {"type": "chatWiped", "data": []}))
            return

        history_messages.reverse()  # newest to oldest -> oldest to newest

        try:
            # Verify sorting
            timestamps = [
                int(datetime.fromisoformat(str(m.get("timestamp")).replace("Z", "+00:00")).timestamp() * 1000)
                for m in history_messages
            ]
            assert timestamps == sorted(timestamps)
        except (AssertionError, TypeError, ValueError) as e:
            logger.error(f"Message history validation failed for room {room_id}: {e}")
            # Do not proceed with a corrupted history
            return

        self.message_cache[room_id] = deque(history_messages, maxlen=MAX_CACHE_SIZE)

        logger.info(f"Cache for room {room_id} replaced with {len(self.message_cache[room_id])} messages.")

        # Broadcast to clients to refresh their chat
        asyncio.create_task(
            self.broadcast_to_room(room_id, {"type": "chatWiped", "data": list(self.message_cache[room_id])})
        )

    async def cleanup_pump_connection(self, room_id: str):
        """Clean up pump.fun connection when no more clients"""
        if room_id in self.pump_connections:
            await self.pump_connections[room_id].disconnect()
            del self.pump_connections[room_id]
            if room_id in self.active_connections:
                del self.active_connections[room_id]
            if room_id in self.message_cache:
                del self.message_cache[room_id]
            if room_id in self.initial_messages_received:
                del self.initial_messages_received[room_id]
            logger.info(f"Cleaned up pump.fun connection and cache for room {room_id}")


manager = ConnectionManager()


# --- Donation Feature ---
class DonationRequest(BaseModel):
    amount_lamports: int = Field(..., description="Amount in lamports (must be positive)")
    donor_pubkey: str = Field(..., max_length=44, description="Donor's public key")
    streamer_wallet: str = Field(..., max_length=44, description="Streamer's wallet address")
    streamer_token_mint: str = Field(..., max_length=44, description="Streamer's token mint address")
    message: str | None = Field(default=None, max_length=255, description="Optional donation message")


class DonationSignatureRequest(BaseModel):
    signature: str = Field(..., max_length=88, description="Transaction signature")


class BetaTokenRequest(BaseModel):
    token: str


class DonationConnectionManager:
    def __init__(self) -> None:
        self.active_connections: dict[str, set[WebSocket]] = defaultdict(set)
        self.pubsub_tasks: dict[str, asyncio.Task] = {}

    async def connect(self, websocket: WebSocket, room_id: str):
        await websocket.accept()
        self.active_connections[room_id].add(websocket)
        logger.info(
            f"Donation client connected to room {room_id}. Total on this worker: {len(self.active_connections[room_id])}"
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
        if room_id in self.active_connections:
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


donation_manager = DonationConnectionManager()


@app.websocket("/donations/{room_id}")
async def donation_websocket_endpoint(websocket: WebSocket, room_id: str):
    # Beta access check for allowed tokens
    if settings.ALLOWED_BETA_TOKEN_ADDRESSES:
        if room_id not in settings.ALLOWED_BETA_TOKEN_ADDRESSES:
            logger.warning(f"Donation attempt for non-whitelisted token: {room_id}")
            raise HTTPException(
                status_code=403, detail="This token is not enabled for donations during the beta period."
            )

    await donation_manager.connect(websocket, room_id)
    try:
        while True:
            await websocket.receive_text()  # Keep connection alive
    except WebSocketDisconnect:
        donation_manager.disconnect(websocket, room_id)


@app.post("/beta/validate-token")
async def validate_beta_token(request: BetaTokenRequest):
    if not settings.BETA_ACCESS_TOKEN:
        # If no token is set on the backend, validation is not needed.
        return {"valid": True}

    is_valid = request.token == settings.BETA_ACCESS_TOKEN
    if not is_valid:
        logger.warning("Invalid beta access token validation attempt.")
    return {"valid": is_valid}


@app.post("/donations/{room_id}")
async def create_donation(room_id: str, donation: DonationRequest, db: Session = Depends(get_session)):
    logger.info(f"Received donation for room {room_id}: {json.dumps(donation.model_dump(), indent=2)}")

    # Validate donation amount
    MIN_DONATION_LAMPORTS = 10_000_000  # 0.01 SOL
    if donation.amount_lamports < MIN_DONATION_LAMPORTS:
        raise HTTPException(
            status_code=400,
            detail="Donation amount must be at least 0.01 SOL.",
        )

    # Beta access check for allowed tokens
    if settings.ALLOWED_BETA_TOKEN_ADDRESSES:
        if donation.streamer_token_mint not in settings.ALLOWED_BETA_TOKEN_ADDRESSES:
            logger.warning(f"Donation attempt for non-whitelisted token: {donation.streamer_token_mint}")
            raise HTTPException(
                status_code=403, detail="This token is not enabled for donations during the beta period."
            )

    # Create donation service
    donation_service = DonationService(db)

    # Create donation in database
    created_donation = donation_service.create_donation(
        donor_pubkey=donation.donor_pubkey,
        streamer_wallet=donation.streamer_wallet,
        streamer_token_mint=donation.streamer_token_mint,
        amount_lamports=donation.amount_lamports,
        message=donation.message,
    )

    # Create transaction for the user to sign
    try:
        transaction_data = donation_service.create_donation_transaction(created_donation)
    except Exception as e:
        logger.error(f"Failed to create transaction: {e}")
        # Still return success for donation creation, but without transaction
        transaction_data = {"error": "Failed to create transaction"}

    # Return response with transaction
    return {
        "transaction": transaction_data,
    }


@app.patch("/donations/{donation_id}/signature")
async def update_donation_signature(
    donation_id: str, signature_request: DonationSignatureRequest, db: Session = Depends(get_session)
):
    """Update a donation with the transaction signature after user signs it."""
    logger.info(f"Updating donation {donation_id} with signature: {signature_request.signature}")

    # Create donation service
    donation_service = DonationService(db)

    try:
        # Update donation with signature
        updated_donation = donation_service.update_donation_signature(donation_id, signature_request.signature)

        if not updated_donation:
            logger.error(f"Donation {donation_id} not found")
            return {"error": "Donation not found"}, 404

        logger.info(f"Successfully updated donation {donation_id} with signature")
        return {"status": "success", "donation_id": donation_id}

    except Exception as e:
        logger.error(f"Failed to update donation signature: {e}")
        return {"error": "Failed to update donation signature"}, 500


@app.get("/token-supply/{token_address}")
async def get_token_supply(token_address: str):
    solana_api_url = "https://api.mainnet-beta.solana.com"
    headers = {"Content-Type": "application/json"}
    payload = {
        "jsonrpc": "2.0",
        "id": 1,
        "method": "getTokenSupply",
        "params": [token_address],
    }

    # TODO: too many logs here
    async with httpx.AsyncClient() as client:
        try:
            response = await client.post(solana_api_url, json=payload, headers=headers)
            response.raise_for_status()  # Raise an exception for bad status codes
            return response.json()
        except httpx.HTTPStatusError as e:
            logger.error(f"Error fetching token supply: {e}")
            return {"error": "Failed to fetch token supply from Solana API"}, e.response.status_code
        except httpx.RequestError as e:
            logger.error(f"Request to Solana API failed: {e}")
            return {"error": "Failed to connect to Solana API"}, 503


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


@app.get("/health")
async def health_check():
    return {"status": "ok", "environment": settings.ENVIRONMENT}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
