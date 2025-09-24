import asyncio
import json
import logging
import time
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any
from zoneinfo import ZoneInfo

import socketio
import ujson
from dateutil import parser as dtparser
from redis.asyncio import Redis

from ..schemas.chat import ChatEventType
from ..services.audio import AudioService
from ..services.token_info import get_token_balance_for_owner
from ..settings import get_settings

settings = get_settings()
logger = logging.getLogger(__name__)


MAX_PER_ROOM = 50
IDLE_TIMEOUT_SECONDS = int(getattr(settings, "CHAT_IDLE_TIMEOUT_SECONDS", 600))  # 10m default
MESSAGE_POLLING_INTERVAL_SECONDS = int(getattr(settings, "CHAT_MESSAGE_POLLING_INTERVAL_SECONDS", 30))
STALE_ROOM_THRESHOLD_SECONDS = 30


USERNAME_COLORS = [
    "username-color-0",
    "username-color-1",
    "username-color-2",
    "username-color-3",
    "username-color-4",
    "username-color-5",
    "username-color-6",
    "username-color-7",
]


# ---------- tiny time helpers ----------


def parse_iso(ts: str | None) -> datetime | None:
    if not ts:
        return None

    try:
        return dtparser.isoparse(ts)
    except Exception:
        return None


def ts_to_epoch_ms(ts: str | None) -> int:
    dt = parse_iso(ts)
    if dt is None:
        return 0

    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=ZoneInfo("UTC"))

    return int(dt.timestamp() * 1000)


def normalize_oldest_first(msgs: list[dict]) -> list[dict]:
    return sorted(msgs, key=lambda m: (ts_to_epoch_ms(m.get("timestamp")), m.get("id") or ""))


# ---------- Redis cache ----------


class RedisChatCache:
    """
    Keys per room:
      ZSET chat:{room}:idx -> members=messageId, score=timestamp_ms (ascending)
      HASH chat:{room}:msg -> field=messageId, value=json payload
    We always keep the newest 50.
    """

    def __init__(self, url: str) -> None:
        self.url = url
        self.redis: Redis | None = None

    async def connect(self):
        self.redis = Redis.from_url(self.url, decode_responses=True)
        await self.redis.ping()

    async def disconnect(self):
        if self.redis:
            await self.redis.aclose()
            self.redis = None

    def _k_idx(self, room_id: str) -> str:
        return f"chat:{room_id}:idx"

    def _k_msg(self, room_id: str) -> str:
        return f"chat:{room_id}:msg"

    def _k_colors(self, room_id: str) -> str:
        return f"chat:{room_id}:colors"

    def _k_color_idx(self, room_id: str) -> str:
        return f"chat:{room_id}:color_idx"

    async def get_or_assign_user_color(self, room_id: str, username: str) -> str:
        if not self.redis:
            raise RuntimeError("Redis not connected")

        # 1. Check if user already has a color in this room
        k_colors = self._k_colors(room_id)
        color = await self.redis.hget(k_colors, username)
        if color:
            return color

        # 2. If not, assign a new one atomically
        k_color_idx = self._k_color_idx(room_id)
        new_idx = await self.redis.incr(k_color_idx)
        color = USERNAME_COLORS[new_idx % len(USERNAME_COLORS)]

        # 3. Store and return it
        await self.redis.hset(k_colors, username, color)
        return color

    async def replace_all(self, room_id: str, msgs: list[dict]):
        if not self.redis:
            raise RuntimeError("Redis not connected")

        msgs = normalize_oldest_first(msgs)[-MAX_PER_ROOM:]
        k_idx, k_msg = self._k_idx(room_id), self._k_msg(room_id)
        p = self.redis.pipeline(transaction=True)
        p.delete(k_idx)
        p.delete(k_msg)
        if msgs:
            zmap = {m["id"]: ts_to_epoch_ms(m.get("timestamp")) for m in msgs if m.get("id")}
            hmap = {m["id"]: json.dumps(m, separators=(",", ":"), ensure_ascii=False) for m in msgs if m.get("id")}
            if zmap:
                p.zadd(k_idx, zmap)
            if hmap:
                p.hset(k_msg, mapping=hmap)
        await p.execute()

    async def add(self, room_id: str, msg: dict):
        if not self.redis:
            raise RuntimeError("Redis not connected")

        mid = msg.get("id")
        if not mid:
            return

        k_idx, k_msg = self._k_idx(room_id), self._k_msg(room_id)
        score = ts_to_epoch_ms(msg.get("timestamp"))
        p = self.redis.pipeline(transaction=True)
        p.hset(k_msg, mid, json.dumps(msg, separators=(",", ":"), ensure_ascii=False))
        p.zadd(k_idx, {mid: score})
        p.zcard(k_idx)
        res = await p.execute()

        zcount = res[-1] if isinstance(res[-1], int) else None
        if zcount and zcount > MAX_PER_ROOM:
            over = zcount - MAX_PER_ROOM
            old_ids = await self.redis.zrange(k_idx, 0, over - 1)
            if old_ids:
                p2 = self.redis.pipeline(transaction=True)
                p2.zrem(k_idx, *old_ids)
                p2.hdel(k_msg, *old_ids)
                await p2.execute()

    async def delete_message(self, room_id: str, message_id: str):
        if not self.redis:
            raise RuntimeError("Redis not connected")

        k_idx, k_msg = self._k_idx(room_id), self._k_msg(room_id)
        p = self.redis.pipeline(transaction=True)
        p.zrem(k_idx, message_id)
        p.hdel(k_msg, message_id)
        await p.execute()

    async def find_message_ids_by_timestamp(self, room_id: str, timestamp_ms: int) -> list[str]:
        if not self.redis:
            raise RuntimeError("Redis not connected")

        k_idx = self._k_idx(room_id)
        ids = await self.redis.zrangebyscore(k_idx, timestamp_ms, timestamp_ms)
        return ids or []

    async def wipe_user(self, room_id: str, user_address: str) -> list[str]:
        if not self.redis:
            raise RuntimeError("Redis not connected")

        k_idx, k_msg = self._k_idx(room_id), self._k_msg(room_id)
        ids = await self.redis.zrange(k_idx, 0, -1)
        if not ids:
            return []

        payloads = await self.redis.hmget(k_msg, ids)
        to_remove: list[str] = []
        for mid, raw in zip(ids, payloads):
            if not raw:
                continue
            try:
                m = json.loads(raw)
            except Exception:
                continue
            if m.get("userAddress") == user_address:
                to_remove.append(mid)
        if to_remove:
            p = self.redis.pipeline(transaction=True)
            p.zrem(k_idx, *to_remove)
            p.hdel(k_msg, *to_remove)
            await p.execute()

        return to_remove

    async def get_all(self, room_id: str) -> list[dict]:
        if not self.redis:
            raise RuntimeError("Redis not connected")

        k_idx, k_msg = self._k_idx(room_id), self._k_msg(room_id)
        ids = await self.redis.zrange(k_idx, 0, -1)
        if not ids:
            return []

        raws = await self.redis.hmget(k_msg, ids)
        out: list[dict] = []
        for raw in raws:
            if not raw:
                continue
            try:
                out.append(json.loads(raw))
            except Exception:
                continue

        return normalize_oldest_first(out)

    async def purge(self, room_id: str):
        if not self.redis:
            raise RuntimeError("Redis not connected")

        k_idx, k_msg = self._k_idx(room_id), self._k_msg(room_id)
        p = self.redis.pipeline(transaction=True)
        p.delete(k_idx)
        p.delete(k_msg)
        # Also clear color assignments when purging a room
        p.delete(self._k_colors(room_id))
        p.delete(self._k_color_idx(room_id))
        await p.execute()


# ---------- room state ----------


@dataclass
class RoomState:
    room_id: str
    subscribers: set[asyncio.Queue] = field(default_factory=set)
    joined: bool = False
    lock: asyncio.Lock = field(default_factory=asyncio.Lock)
    idle_task: asyncio.Task | None = None
    message_polling_task: asyncio.Task | None = None
    stale_room_task: asyncio.Task | None = None


# ---------- manager ----------


class PumpChatManager:
    def __init__(self) -> None:
        self.sio = socketio.AsyncClient(
            reconnection=True,
            reconnection_attempts=0,
            reconnection_delay=1,
            reconnection_delay_max=10,
            logger=False,
            engineio_logger=False,
            json=ujson,
        )
        self.sio.on("connect", self._on_connect)
        self.sio.on("disconnect", self._on_disconnect)
        self.sio.on("connect_error", self._on_connect_error)
        self.sio.on("setCookie", self._on_set_cookie)
        self.sio.on("newMessage", self._on_new_message)
        self.sio.on("messageDeleted", self._on_message_deleted)
        self.sio.on("userMessagesWiped", self._on_user_messages_wiped)

        self.connected_evt = asyncio.Event()
        self.rooms: dict[str, RoomState] = {}
        self.cache = RedisChatCache(settings.REDIS_URL)
        self.audio_service = AudioService()
        self.processing_queue: asyncio.Queue[dict] = asyncio.Queue()

    # ---- lifecycle ----

    async def run(self):
        # Redis first
        await self.cache.connect()

        # Start the sequential message processor task
        processor_task = asyncio.create_task(self.message_processor())

        headers = {
            "Origin": "https://pump.fun",
            "Referer": "https://pump.fun/",
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
            ),
        }

        try:
            while True:
                try:
                    # Auth payload must be recreated each time to get a fresh timestamp
                    auth = {"origin": "https://pump.fun", "timestamp": int(time.time() * 1000), "token": None}

                    await self.sio.connect(
                        "https://livechat.pump.fun",
                        headers=headers,
                        transports=["websocket"],
                        socketio_path="socket.io",
                        auth=auth,
                    )
                    await self.sio.wait()

                except socketio.exceptions.ConnectionError as e:
                    logger.error(f"Upstream connection failed: {e}.")
                except Exception as e:
                    # Catch other potential exceptions during connect/wait
                    logger.error(f"An unexpected error occurred in the connection loop: {e}", exc_info=True)

                # This block runs after a disconnect or a connection error
                logger.warning("Upstream connection lost. Will attempt to reconnect in 15 seconds.")
                if self.sio.connected:
                    await self.sio.disconnect()
                await asyncio.sleep(15)

        except asyncio.CancelledError:
            logger.info("PumpChatManager run task cancelled.")
            # The main `finally` block below will handle cleanup.
            raise

        finally:
            # This block runs on graceful shutdown (CancelledError)
            logger.info("Shutting down message processor...")
            processor_task.cancel()
            try:
                await asyncio.gather(processor_task, return_exceptions=True)
            except asyncio.CancelledError:
                pass  # The gather itself can be cancelled on forceful shutdown

            if self.sio.connected:
                await self.sio.disconnect()

            await self.cache.disconnect()

            logger.info("PumpChatManager shutdown complete.")

    # ---- public API used by routes ----

    async def subscribe(self, room_id: str) -> asyncio.Queue:
        rs = self.rooms.setdefault(room_id, RoomState(room_id=room_id))

        # Cancel any pending idle leave
        if rs.idle_task and not rs.idle_task.done():
            rs.idle_task.cancel()
            rs.idle_task = None

        q: asyncio.Queue = asyncio.Queue()
        async with rs.lock:
            rs.subscribers.add(q)
            logger.info(f"Subscribed to room {room_id}. Total subscribers: {len(rs.subscribers)}")

            # First subscriber? Join + initial fill if not joined
            if not rs.joined:
                await self.ensure_connected()
                await self.join_room(rs)

        return q

    async def unsubscribe(self, room_id: str, q: asyncio.Queue):
        rs = self.rooms.get(room_id)
        if not rs:
            return

        async with rs.lock:
            if q in rs.subscribers:
                rs.subscribers.remove(q)
                logger.info(f"Unsubscribed from room {room_id}. Remaining subscribers: {len(rs.subscribers)}")

            # If no subscribers, start idle timer
            if not rs.subscribers and rs.joined and not rs.idle_task:
                rs.idle_task = asyncio.create_task(self.start_idle_reaper(rs))

    async def get_cached_messages(self, room_id: str) -> list[dict]:
        return await self.cache.get_all(room_id)

    def list_subscribed_tokens(self) -> list[str]:
        """
        Just the tokens (roomIds) that currently have subscribers.
        """
        return [token for token, rs in self.rooms.items() if len(rs.subscribers) > 0]

    async def restart_room(self, room_id: str):
        """
        Force a leave+rejoin cycle for a room.
        Useful if upstream gets stuck. Safe to call with or without subscribers.
        """
        rs = self.rooms.setdefault(room_id, RoomState(room_id=room_id))

        # Cancel idle timer during manual restart
        if rs.idle_task and not rs.idle_task.done():
            rs.idle_task.cancel()
            rs.idle_task = None

        async with rs.lock:
            # Get current state before leaving
            current_messages = await self.cache.get_all(room_id)

            # Leave if currently joined
            if rs.joined:
                logger.info("Restart: leaving room %s", room_id)
                await self.leave_room(rs, purge_cache=False)

            # Rejoin (will also refill cache + start reconcile loop)
            logger.info("Restart: (re)joining room %s", room_id)
            await self.ensure_connected()
            await self.join_room(rs)

            # After we refill cache, get the new window and calculate the diff
            new_messages_from_pump = await self.cache.get_all(room_id)
            added_raw, deleted_ids = self._diff_message_windows(current_messages, new_messages_from_pump)
            logger.info(f"Restart diff for {room_id}: {len(added_raw)} added, {len(deleted_ids)} deleted.")

        # Process and publish outside the lock
        if deleted_ids:
            await self._publish(room_id, {"type": ChatEventType.DELETE_MESSAGES, "data": deleted_ids})

        if added_raw:
            # New messages from a rejoin/fetch need to be processed for color/TTS and re-cached
            processed_added = await self._process_new_messages(room_id, added_raw)
            if processed_added:
                await self._publish(room_id, {"type": ChatEventType.NEW_MESSAGES, "data": processed_added})

    # ---- socket handlers ----

    async def _on_connect(self):
        logger.info("Upstream connected.")
        self.connected_evt.set()

    async def _on_disconnect(self):
        logger.warning("Upstream disconnected. Will attempt to reconnect automatically.")
        self.connected_evt.clear()
        # We keep room states; socketio will reconnect.

    async def _on_connect_error(self, data):
        logger.error(f"Connect error: {data}")

    async def _on_set_cookie(self, data):
        pass

    async def _on_new_message(self, msg: dict):
        if not msg.get("roomId"):
            return

        # Put message onto the queue for sequential processing.
        # This handler is now extremely fast and non-blocking.
        self.processing_queue.put_nowait(msg)

    async def message_processor(self) -> None:
        """
        A single worker that processes messages from the queue one by one,
        ensuring strict order and preventing concurrent processing.
        """
        logger.info("Message processor worker started.")
        try:
            while True:
                msg = await self.processing_queue.get()
                room_id = msg.get("roomId")
                if not room_id:
                    self.processing_queue.task_done()
                    continue

                # Reset the stale room timer for this room
                rs = self.rooms.get(room_id)
                if rs and rs.joined:
                    if rs.stale_room_task and not rs.stale_room_task.done():
                        rs.stale_room_task.cancel()
                    rs.stale_room_task = asyncio.create_task(self.start_stale_room_timer(rs))

                try:
                    # A single new message from upstream is processed and cached
                    processed_messages = await self._process_new_messages(room_id, [msg])
                    if processed_messages:
                        await self._publish(room_id, {"type": ChatEventType.NEW_MESSAGES, "data": processed_messages})

                except Exception as e:
                    logger.error(f"Error processing message for room {room_id}: {e}", exc_info=True)

                finally:
                    self.processing_queue.task_done()

        except asyncio.CancelledError:
            logger.info("Message processor worker stopped.")

    async def _on_message_deleted(self, data: dict):
        try:
            message_id_val = data.get("messageId")
            room_id = data.get("roomId")
            if not message_id_val or not room_id:
                return

            real_message_ids: list[str] = []

            # pump.fun uses a creation timestamp (as a string) for the messageId field
            # on single message deletions.
            try:
                ts = int(message_id_val)
                real_message_ids = await self.cache.find_message_ids_by_timestamp(room_id, ts)
                if not real_message_ids:
                    logger.warning(f"messageDeleted: no message found for room {room_id} with timestamp {ts}")
                    return

            except (ValueError, TypeError):
                # If it's not an int, it could be a normal UUID.
                logger.warning(f"messageDeleted: messageId '{message_id_val}' is not a timestamp, treating as UUID.")
                real_message_ids = [str(message_id_val)]

            # Delete all messages found
            rs = self.rooms.get(room_id)
            if rs:
                async with rs.lock:
                    for mid in real_message_ids:
                        await self.cache.delete_message(room_id, mid)
            else:
                for mid in real_message_ids:
                    await self.cache.delete_message(room_id, mid)

            await self._publish(room_id, {"type": ChatEventType.DELETE_MESSAGES, "data": real_message_ids})

        except Exception as e:
            logger.warning(f"messageDeleted handler error: {e}", exc_info=True)

    async def _on_user_messages_wiped(self, data: dict):
        try:
            user_addr = data.get("userAddress")
            room_id = data.get("roomId")
            if not user_addr or not room_id:
                return

            logger.info(f"Received userMessagesWiped for room {room_id}, user={user_addr}")
            deleted_ids: list[str] = []
            rs = self.rooms.get(room_id)
            if rs:
                async with rs.lock:
                    deleted_ids = await self.cache.wipe_user(room_id, user_addr)
            else:
                deleted_ids = await self.cache.wipe_user(room_id, user_addr)

            logger.info(f"userMessagesWiped: removed {len(deleted_ids)} msgs for {user_addr} in {room_id}")

            if deleted_ids:
                await self._publish(room_id, {"type": ChatEventType.DELETE_MESSAGES, "data": deleted_ids})

        except Exception as e:
            logger.warning(f"userMessagesWiped handler error: {e}")

    # ---- internals ----

    async def ensure_connected(self):
        # Wait for upstream connection
        await self.connected_evt.wait()

    async def join_room(self, rs: RoomState) -> None:
        # called with rs.lock
        await self.sio.emit("joinRoom", {"roomId": rs.room_id, "username": ""})

        # Try to fetch initial history (best-effort)
        msgs: list[dict] = []
        before: str | None = None
        remaining = MAX_PER_ROOM
        try:
            while remaining > 0:
                req = {"roomId": rs.room_id, "before": before, "limit": min(remaining, 50)}
                resp = await self.sio.call("getMessageHistory", req, timeout=10)
                batch = self.parse_messages(resp)
                if not batch:
                    break

                batch = normalize_oldest_first(batch)
                msgs.extend(batch)

                remaining = MAX_PER_ROOM - len(msgs)
                oldest = batch[0]
                before = oldest.get("timestamp") or oldest.get("id")
                if not before:
                    break

        except Exception as e:
            logger.warning(f"getMessageHistory failed for {rs.room_id}: {e}")

        if msgs:
            processed_msgs = await self._process_historical_messages(rs.room_id, msgs[-MAX_PER_ROOM:])
            await self.cache.replace_all(rs.room_id, processed_msgs)

        rs.joined = True
        logger.info(f"Joined room {rs.room_id} (subscribers={len(rs.subscribers)})")

        # ---- start (or restart) message polling cron task ----
        if rs.message_polling_task and not rs.message_polling_task.done():
            rs.message_polling_task.cancel()
        rs.message_polling_task = asyncio.create_task(self.start_message_polling_task(rs))

        # ---- start stale room timer ----
        if rs.stale_room_task and not rs.stale_room_task.done():
            rs.stale_room_task.cancel()
        rs.stale_room_task = asyncio.create_task(self.start_stale_room_timer(rs))

    async def leave_room(self, rs: RoomState, purge_cache: bool = True):
        # called with rs.lock
        try:
            await self.sio.emit("leaveRoom", {"roomId": rs.room_id})
        except Exception as e:
            logger.warning(f"leaveRoom emit failed for {rs.room_id}: {e}")

        # stop message polling cron task
        if rs.message_polling_task and not rs.message_polling_task.done():
            rs.message_polling_task.cancel()
        rs.message_polling_task = None

        # stop stale room timer
        if rs.stale_room_task and not rs.stale_room_task.done():
            rs.stale_room_task.cancel()
        rs.stale_room_task = None

        rs.joined = False

        if purge_cache:
            # Purge cache to avoid storing old chats indefinitely
            try:
                await self.cache.purge(rs.room_id)
            except Exception as e:
                logger.warning(f"cache purge failed for {rs.room_id}: {e}")

    async def start_idle_reaper(self, rs: RoomState):
        logger.info(f"Idle reaper started for room {rs.room_id}, timeout={IDLE_TIMEOUT_SECONDS}s.")
        try:
            await asyncio.sleep(IDLE_TIMEOUT_SECONDS)
            async with rs.lock:
                if not rs.subscribers and rs.joined:
                    logger.info(f"Idle timeout reached for {rs.room_id}. Leaving room.")
                    await self.leave_room(rs)

        except asyncio.CancelledError:
            logger.info(f"Idle reaper cancelled for room {rs.room_id}.")
            # Someone subscribed again—do nothing
            return

    async def start_stale_room_timer(self, rs: RoomState):
        try:
            await asyncio.sleep(STALE_ROOM_THRESHOLD_SECONDS)
            logger.warning(
                f"Room {rs.room_id} has not received a message in {STALE_ROOM_THRESHOLD_SECONDS}s. Restarting."
            )
            # We create a new task to avoid blocking the timer coroutine
            asyncio.create_task(self._safe_restart_room_task(rs.room_id))
        except asyncio.CancelledError:
            # This is expected when a new message arrives and resets the timer
            logger.debug(f"Stale room timer cancelled for room {rs.room_id}.")

    async def _safe_restart_room_task(self, room_id: str):
        try:
            await self.restart_room(room_id)
        except Exception as e:
            logger.error(f"An error occurred during the automatic restart of room {room_id}: {e}", exc_info=True)

    async def _process_historical_messages(self, room_id: str, messages: list[dict]) -> list[dict]:
        """
        Processes a batch of historical messages to ensure they have colors. Skips TTS.
        """
        processed_messages = []
        for msg in messages:
            processed_msg = msg.copy()
            if "colorClass" not in processed_msg and processed_msg.get("username"):
                processed_msg["colorClass"] = await self.cache.get_or_assign_user_color(
                    room_id, processed_msg["username"]
                )
            processed_messages.append(processed_msg)
        return processed_messages

    async def _process_new_messages(self, room_id: str, messages: list[dict]) -> list[dict]:
        """
        Processes a list of new messages by assigning colors and generating TTS.
        Updates the cache with the processed messages.
        Returns the list of processed messages.
        """
        processed_messages = []
        for msg in messages:
            # Make a copy to avoid modifying the original dict in-place if it's from cache
            processed_msg = msg.copy()

            # 1. Assign color
            username = processed_msg.get("username")
            if username:
                processed_msg["colorClass"] = await self.cache.get_or_assign_user_color(room_id, username)

            # 2. TTS logic
            message_text = processed_msg.get("message")
            if isinstance(message_text, str) and message_text.startswith("!tts "):
                author_address: str | None = processed_msg.get("userAddress")
                balance = await get_token_balance_for_owner(author_address, room_id) if author_address else 0.0
                processed_msg["author_token_balance"] = balance

                text_to_speak = message_text[5:].strip()
                if text_to_speak:
                    processed_msg["audio"] = await self.audio_service.generate_audio_base64_async(text_to_speak)

            processed_messages.append(processed_msg)

        # 3. Add all processed messages to cache
        for p_msg in processed_messages:
            await self.cache.add(room_id, p_msg)

        return processed_messages

    def _diff_message_windows(self, old: list[dict], new: list[dict]) -> tuple[list[dict], list[str]]:
        """
        Compares two message windows and returns a tuple of:
        (new_messages_to_add, message_ids_to_delete)
        """
        old_ids = {m["id"] for m in old if m.get("id")}
        new_ids = {m["id"] for m in new if m.get("id")}

        added_ids = new_ids - old_ids
        deleted_ids = old_ids - new_ids

        # Get the full message objects for the new IDs
        added_messages = [m for m in new if m.get("id") in added_ids]

        return added_messages, list(deleted_ids)

    async def _publish(self, room_id: str, event: dict):
        rs = self.rooms.get(room_id)
        if not rs or not rs.subscribers:
            return

        logger.debug(
            f"Publishing event type '{event.get('type')}' to {len(rs.subscribers)} subscribers in room {room_id}"
        )
        # Fan-out (non-blocking put with backpressure handled by queues)
        dead: list[asyncio.Queue] = []
        for q in list(rs.subscribers):
            try:
                q.put_nowait(event)
            except Exception:
                dead.append(q)

        if dead:
            async with rs.lock:
                for q in dead:
                    rs.subscribers.discard(q)

    def parse_messages(self, resp: Any) -> list[dict]:
        """
        Normalize the weird shapes that come back from socket.io `call()`:
        - {"messages":[...]}
        - [[ {...}, {...} ]]
        - [ {"messages":[...]} ]
        - or already a list of message dicts
        """
        try:
            # direct dict with 'messages'
            if isinstance(resp, dict):
                msgs = resp.get("messages")
                if isinstance(msgs, list):
                    return list(msgs)

            if isinstance(resp, list):
                if not resp:
                    return []

                first = resp[0]

                # [[ ... ]]
                if isinstance(first, list):
                    return list(first)

                # [ {"messages":[...]} ]
                if isinstance(first, dict) and "messages" in first and isinstance(first["messages"], list):
                    return list(first["messages"])

                # already a list of message dicts?
                if all(isinstance(x, dict) and ("id" in x or "message" in x) for x in resp):
                    return list(resp)

            return []

        except Exception:
            return []

    async def start_message_polling_task(self, rs: RoomState):
        try:
            while True:
                await asyncio.sleep(MESSAGE_POLLING_INTERVAL_SECONDS)
                # If we got here after a cancel, stop quickly
                if not rs.joined:
                    break

                try:
                    latest = await self._fetch_latest_window(rs.room_id, limit=20)
                except Exception as e:
                    logger.info(f"Message polling cron task fetch failed for {rs.room_id}: {e}")
                    continue

                # If upstream returns nothing (transient / shape issue), keep current window.
                if not latest:
                    logger.debug(f"Message polling cron task fetched empty for {rs.room_id}; preserving current cache.")
                    continue

                async with rs.lock:
                    if not rs.joined:
                        continue

                    current = await self.cache.get_all(rs.room_id)
                    # Merge ensures we have a complete, de-duplicated view of the latest state
                    merged = self._merge_windows(current, latest)

                    # Now, find what's new or gone compared to our last known state
                    added_raw, deleted_ids = self._diff_message_windows(current, merged)

                    # If nothing changed, we're done
                    if not added_raw and not deleted_ids:
                        continue

                    logger.info(f"Polling diff for {rs.room_id}: {len(added_raw)} added, {len(deleted_ids)} deleted.")

                    # Update cache with the new full state. The new messages are still raw here.
                    await self.cache.replace_all(rs.room_id, merged)

                # Process and publish changes outside the lock
                if deleted_ids:
                    await self._publish(rs.room_id, {"type": ChatEventType.DELETE_MESSAGES, "data": deleted_ids})

                if added_raw:
                    # These are new messages from the polled window. They need full processing.
                    # This call will also update their entries in the cache with color/tts info.
                    processed_added = await self._process_new_messages(rs.room_id, added_raw)
                    if processed_added:
                        await self._publish(rs.room_id, {"type": ChatEventType.NEW_MESSAGES, "data": processed_added})

        except asyncio.CancelledError:
            logger.info(f"Message polling cron task cancelled for room {rs.room_id}.")
            return

        except Exception as e:
            logger.warning(f"Message polling cron task error for {rs.room_id}: {e}")

    async def _fetch_latest_window(self, room_id: str, limit: int | None = None) -> list[dict]:
        """
        Fetch a single page of the newest messages (up to `limit`).
        Returns newest MAX_PER_ROOM in oldest->newest order.
        """
        req = {"roomId": room_id, "before": None, "limit": limit or MAX_PER_ROOM}
        resp = await self.sio.call("getMessageHistory", req, timeout=30)
        batch = self.parse_messages(resp)

        return normalize_oldest_first(batch)[-MAX_PER_ROOM:]

    def _merge_windows(self, current: list[dict], incoming: list[dict]) -> list[dict]:
        """
        Merge current cached window with incoming polled window:
        - De-duplicate by message id
        - Prefer the newer (by timestamp) copy when the same id appears
        - Sort by timestamp (oldest->newest)
        - Keep only the newest MAX_PER_ROOM
        """

        by_id: dict[str, dict] = {m["id"]: m for m in current if m.get("id")}

        # Overlay with incoming; keep the newer copy if conflict
        for m in incoming:
            message_id = m.get("id")
            if not message_id:
                continue

            prev = by_id.get(message_id)
            if prev is None or ts_to_epoch_ms(m.get("timestamp")) >= ts_to_epoch_ms(prev.get("timestamp")):
                by_id[message_id] = m

        return normalize_oldest_first(list(by_id.values()))[-MAX_PER_ROOM:]


# Singleton manager
manager = PumpChatManager()
