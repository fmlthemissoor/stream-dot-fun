import asyncio
import json
import logging
import os
import time
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any
from zoneinfo import ZoneInfo

import socketio
import ujson
from dateutil import parser as dtparser
from redis.asyncio import Redis

from ..services.audio import AudioService
from ..services.token_info import get_token_balance_for_owner
from ..settings import get_settings

settings = get_settings()

WS_BASE_URL = "https://livechat.pump.fun"
SOCKETIO_PATH = "socket.io"
DEFAULT_USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
)

MAX_PER_ROOM = 50
IDLE_TIMEOUT_SECONDS = int(getattr(settings, "CHAT_IDLE_TIMEOUT_SECONDS", 600))  # 10m default
RECONCILE_SECONDS = int(getattr(settings, "CHAT_RECONCILE_SECONDS", 30))
TIMEZONE = ZoneInfo(getattr(settings, "TIMEZONE", "Europe/Vilnius"))
REDIS_URL = settings.REDIS_URL
COOKIES_HEADER = getattr(settings, "PUMP_LIVECHAT_COOKIES", os.environ.get("PUMP_LIVECHAT_COOKIES", "")).strip()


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

    def __init__(self, url: str, logger: logging.Logger):
        self.url = url
        self.redis: Redis | None = None
        self.logger = logger

    async def connect(self):
        self.redis = Redis.from_url(self.url, decode_responses=True)
        await self.redis.ping()

    def _k_idx(self, room_id: str) -> str:
        return f"chat:{room_id}:idx"

    def _k_msg(self, room_id: str) -> str:
        return f"chat:{room_id}:msg"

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

    async def wipe_user(self, room_id: str, user_address: str) -> int:
        if not self.redis:
            raise RuntimeError("Redis not connected")
        k_idx, k_msg = self._k_idx(room_id), self._k_msg(room_id)
        ids = await self.redis.zrange(k_idx, 0, -1)
        if not ids:
            return 0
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
        return len(to_remove)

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
        await p.execute()


# ---------- room state ----------


@dataclass
class RoomState:
    room_id: str
    subscribers: set[asyncio.Queue] = field(default_factory=set)
    joined: bool = False
    lock: asyncio.Lock = field(default_factory=asyncio.Lock)
    idle_task: asyncio.Task | None = None
    reconcile_task: asyncio.Task | None = None


# ---------- manager ----------


class PumpChatManager:
    def __init__(self) -> None:
        self.logger = logging.getLogger("pump-chat-manager")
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
        self.cache = RedisChatCache(REDIS_URL, self.logger)
        self.audio_service = AudioService()
        self.processing_queue: asyncio.Queue[dict] = asyncio.Queue()

    # ---- lifecycle ----

    async def run(self):
        # Redis first
        await self.cache.connect()

        # Start the sequential message processor task
        processor_task = asyncio.create_task(self._message_processor())

        headers = {
            "Origin": "https://pump.fun",
            "Referer": "https://pump.fun/",
            "User-Agent": DEFAULT_USER_AGENT,
        }
        if COOKIES_HEADER:
            headers["Cookie"] = COOKIES_HEADER

        auth = {"origin": "https://pump.fun", "timestamp": int(time.time() * 1000), "token": None}

        try:
            # Connect and stay
            await self.sio.connect(
                WS_BASE_URL,
                headers=headers,
                transports=["websocket"],
                socketio_path=SOCKETIO_PATH,
                auth=auth,
            )
            await self.sio.wait()
        except asyncio.CancelledError:
            self.logger.info("PumpChatManager task cancelled.")
            raise
        except Exception as e:
            self.logger.error(f"PumpChatManager failed: {e}", exc_info=True)
        finally:
            # When the server shuts down, sio.wait() is cancelled.
            # We must also cancel our processor task to allow a clean exit.
            self.logger.info("Shutting down message processor...")
            processor_task.cancel()
            try:
                await asyncio.gather(processor_task, return_exceptions=True)
            except asyncio.CancelledError:
                pass  # The gather itself can be cancelled on forceful shutdown

            if self.sio.connected:
                await self.sio.disconnect()
            self.logger.info("PumpChatManager shutdown complete.")

    # ---- public API used by routes ----

    async def subscribe(self, room_id: str) -> asyncio.Queue:
        q: asyncio.Queue = asyncio.Queue()
        rs = self.rooms.setdefault(room_id, RoomState(room_id=room_id))
        self.logger.info(f"Subscribing to room {room_id}. Current subscribers: {len(rs.subscribers)}")

        # Cancel any pending idle leave
        if rs.idle_task and not rs.idle_task.done():
            rs.idle_task.cancel()
            rs.idle_task = None

        async with rs.lock:
            rs.subscribers.add(q)
            self.logger.info(f"Subscribed to room {room_id}. Total subscribers: {len(rs.subscribers)}")
            # First subscriber? Join + initial fill if not joined
            if not rs.joined:
                await self._ensure_connected()
                await self._join_room_locked(rs)
        return q

    async def unsubscribe(self, room_id: str, q: asyncio.Queue):
        rs = self.rooms.get(room_id)
        if not rs:
            return
        async with rs.lock:
            if q in rs.subscribers:
                rs.subscribers.remove(q)
                self.logger.info(f"Unsubscribed from room {room_id}. Remaining subscribers: {len(rs.subscribers)}")
            # If no subscribers, start idle timer
            if not rs.subscribers and rs.joined and not rs.idle_task:
                self.logger.info(f"No subscribers for {room_id}, starting idle reaper.")
                rs.idle_task = asyncio.create_task(self._idle_reaper(rs))

    async def get_cached_messages(self, room_id: str) -> list[dict]:
        return await self.cache.get_all(room_id)

    # ---- socket handlers ----

    async def _on_connect(self):
        self.logger.info("Upstream connected.")
        self.connected_evt.set()

    async def _on_disconnect(self):
        self.logger.warning("Upstream disconnected. Will attempt to reconnect automatically.")
        self.connected_evt.clear()
        # We keep room states; socketio will reconnect.

    async def _on_connect_error(self, data):
        self.logger.error(f"Connect error: {data}")

    async def _on_set_cookie(self, data):
        try:
            name = data.get("name")
            value = data.get("value")
            self.logger.info(f"Server setCookie: {name}={value}")
        except Exception:
            self.logger.info(f"setCookie: {data}")

    async def _on_new_message(self, msg: dict):
        room_id = msg.get("roomId")
        if not room_id:
            return
        # Put message onto the queue for sequential processing.
        # This handler is now extremely fast and non-blocking.
        self.processing_queue.put_nowait(msg)

    async def _message_processor(self) -> None:
        """
        A single worker that processes messages from the queue one by one,
        ensuring strict order and preventing concurrent processing.
        """
        self.logger.info("Message processor worker started.")
        try:
            while True:
                msg = await self.processing_queue.get()
                room_id = msg.get("roomId")
                if not room_id:
                    self.processing_queue.task_done()
                    continue

                try:
                    # --- All processing for a single message happens here ---
                    # 1. TTS logic
                    message_text = msg.get("message")
                    if isinstance(message_text, str) and message_text.startswith("!tts "):
                        author_address: str | None = msg.get("userAddress")
                        balance = await get_token_balance_for_owner(author_address, room_id) if author_address else 0.0
                        msg["author_token_balance"] = balance

                        text_to_speak = message_text[5:].strip()
                        if text_to_speak:
                            msg["audio"] = await self.audio_service.generate_audio_base64_async(text_to_speak)

                    # 2. Add to cache
                    await self.cache.add(room_id, msg)

                    # 3. Publish the final, processed message to the frontend
                    await self._publish(room_id, {"type": "newMessage", "data": msg})

                except Exception as e:
                    self.logger.error(f"Error processing message for room {room_id}: {e}", exc_info=True)
                finally:
                    self.processing_queue.task_done()

        except asyncio.CancelledError:
            self.logger.info("Message processor worker stopped.")

    async def _on_message_deleted(self, data: dict):
        try:
            mid = data.get("messageId")
            room_id = data.get("roomId")
            if mid and room_id:
                self.logger.info(f"Received messageDeleted for room {room_id}, msgId={mid}")
                rs = self.rooms.get(room_id)
                if rs:
                    async with rs.lock:
                        await self.cache.delete_message(room_id, mid)
                else:
                    await self.cache.delete_message(room_id, mid)
                await self._publish(room_id, {"type": "messageDeleted", "data": {"messageId": mid}})
        except Exception as e:
            self.logger.warning(f"messageDeleted handler error: {e}")

    async def _on_user_messages_wiped(self, data: dict):
        try:
            user_addr = data.get("userAddress")
            room_id = data.get("roomId")
            if user_addr and room_id:
                self.logger.info(f"Received userMessagesWiped for room {room_id}, user={user_addr}")
                rs = self.rooms.get(room_id)
                if rs:
                    async with rs.lock:
                        n = await self.cache.wipe_user(room_id, user_addr)
                        window = await self.cache.get_all(room_id)
                else:
                    n = await self.cache.wipe_user(room_id, user_addr)
                    window = await self.cache.get_all(room_id)
                self.logger.info(f"userMessagesWiped: removed {n} msgs for {user_addr} in {room_id}")
                await self._publish(room_id, {"type": "chatWiped", "data": window})
        except Exception as e:
            self.logger.warning(f"userMessagesWiped handler error: {e}")

    # ---- internals ----

    async def _ensure_connected(self):
        # Wait for upstream connection
        await self.connected_evt.wait()

    async def _join_room_locked(self, rs: RoomState):
        # called with rs.lock
        payload = {"roomId": rs.room_id, "username": ""}
        await self.sio.emit("joinRoom", payload)

        # Try to fetch initial history (best-effort)
        msgs: list[dict] = []
        before: str | None = None
        remaining = MAX_PER_ROOM
        try:
            while remaining > 0:
                req = {"roomId": rs.room_id, "before": before, "limit": min(remaining, 50)}
                resp = await self.sio.call("getMessageHistory", req, timeout=10)
                batch = self._extract_messages(resp)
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
            self.logger.warning(f"getMessageHistory failed for {rs.room_id}: {e}")

        if msgs:
            await self.cache.replace_all(rs.room_id, msgs[-MAX_PER_ROOM:])

        rs.joined = True
        self.logger.info(f"Joined room {rs.room_id} (subscribers={len(rs.subscribers)})")

        # ---- start (or restart) reconcile loop ----
        if rs.reconcile_task and not rs.reconcile_task.done():
            rs.reconcile_task.cancel()
        rs.reconcile_task = asyncio.create_task(self._reconcile_loop(rs))

    async def _leave_room_locked(self, rs: RoomState):
        # called with rs.lock
        try:
            await self.sio.emit("leaveRoom", {"roomId": rs.room_id})
        except Exception as e:
            self.logger.warning(f"leaveRoom emit failed for {rs.room_id}: {e}")

        # stop reconcile
        if rs.reconcile_task and not rs.reconcile_task.done():
            rs.reconcile_task.cancel()
        rs.reconcile_task = None

        rs.joined = False

        # Purge cache to avoid storing old chats indefinitely
        try:
            await self.cache.purge(rs.room_id)
        except Exception as e:
            self.logger.warning(f"cache purge failed for {rs.room_id}: {e}")
        self.logger.info(f"Left room {rs.room_id} and purged cache.")

    async def _idle_reaper(self, rs: RoomState):
        self.logger.info(f"Idle reaper started for room {rs.room_id}, timeout={IDLE_TIMEOUT_SECONDS}s.")
        try:
            await asyncio.sleep(IDLE_TIMEOUT_SECONDS)
            async with rs.lock:
                if not rs.subscribers and rs.joined:
                    self.logger.info(f"Idle timeout reached for {rs.room_id}. Leaving room.")
                    await self._leave_room_locked(rs)
        except asyncio.CancelledError:
            self.logger.info(f"Idle reaper cancelled for room {rs.room_id}.")
            # Someone subscribed again—do nothing
            return

    async def _publish(self, room_id: str, event: dict):
        rs = self.rooms.get(room_id)
        if not rs or not rs.subscribers:
            return
        self.logger.debug(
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

    def _extract_messages(self, resp: Any) -> list[dict]:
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

    async def _reconcile_loop(self, rs: RoomState):
        self.logger.info(f"Reconcile loop started for room {rs.room_id} (every {RECONCILE_SECONDS}s).")
        try:
            while True:
                await asyncio.sleep(RECONCILE_SECONDS)
                # If we got here after a cancel, stop quickly
                if not rs.joined:
                    break

                try:
                    latest = await self._fetch_latest_window(rs.room_id)
                except Exception as e:
                    self.logger.info(f"Reconcile fetch failed for {rs.room_id}: {e}")
                    continue

                # If upstream returns nothing (transient / shape issue), keep current window.
                if not latest:
                    self.logger.debug(f"Reconcile fetched empty for {rs.room_id}; preserving current cache.")
                    continue

                async with rs.lock:
                    if not rs.joined:
                        continue

                    current = await self.cache.get_all(rs.room_id)
                    prev_ids = [m.get("id") for m in current]
                    new_ids = [m.get("id") for m in latest]

                    # Only refresh & fan-out if there is a change (order or membership)
                    if prev_ids != new_ids:
                        self.logger.info(f"Reconcile loop refreshing window for {rs.room_id}")
                        await self.cache.replace_all(rs.room_id, latest)
                        await self._publish(rs.room_id, {"type": "chatWiped", "data": latest})

        except asyncio.CancelledError:
            self.logger.info(f"Reconcile loop cancelled for room {rs.room_id}.")
            return
        except Exception as e:
            self.logger.warning(f"Reconcile loop error for {rs.room_id}: {e}")

    async def _fetch_latest_window(self, room_id: str) -> list[dict]:
        """
        Fetch a single page of the newest messages (up to MAX_PER_ROOM).
        We normalize oldest->newest and return at most MAX_PER_ROOM items.
        """
        req = {"roomId": room_id, "before": None, "limit": 20}
        resp = await self.sio.call("getMessageHistory", req, timeout=30)
        batch = self._extract_messages(resp)
        return normalize_oldest_first(batch)[-MAX_PER_ROOM:]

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
            # Leave if currently joined
            if rs.joined:
                self.logger.info("Restart: leaving room %s", room_id)
                await self._leave_room_locked(rs)

            # Rejoin (will also refill cache + start reconcile loop)
            self.logger.info("Restart: (re)joining room %s", room_id)
            await self._ensure_connected()
            await self._join_room_locked(rs)

            # After we refill cache, push a fresh window to all subscribers, if any.
            window = await self.cache.get_all(room_id)

        # Publish outside the lock
        await self._publish(room_id, {"type": "chatWiped", "data": window})

    def list_subscribed_tokens(self) -> list[str]:
        """
        Just the tokens (roomIds) that currently have subscribers.
        """
        return [token for token, rs in self.rooms.items() if len(rs.subscribers) > 0]


# Singleton manager
manager = PumpChatManager()
