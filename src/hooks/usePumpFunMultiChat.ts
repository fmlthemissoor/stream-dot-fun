/**
 * usePumpFunMultiChat
 * -------------------
 * One React hook that maintains a SINGLE Socket.IO connection to Pump.fun’s
 * live-chat server and multiplexes that connection across an arbitrary number
 * of token chat rooms.
 *
 * High-level behaviour
 *   • Accepts `roomIds: string[]` (mints suffixed with "pump")
 *   • Internally keeps a module-level singleton socket so the whole app opens
 *     just one WebSocket regardless of how many components call the hook.
 *   • On mount / reconnection it joins every desired room, requests the latest
 *     chat message (limit=1) to prime UI previews, and listens for
 *     "newMessage" events to keep those previews up-to-date.
 *   • Exposes per-room maps so callers can render last message text,
 *     loading spinners, etc.
 *
 * Why it’s written this way
 *   • `inferPreviewFromPayload` is a tolerant extractor because the Pump.fun
 *     payload format isn’t formally versioned and field names may vary.
 *   • We sort & uniq `roomIds` in Explore so re-renders don’t thrash the
 *     dependency array; diff logic inside the hook ensures we only emit joins
 *     for truly new rooms.
 *   • `leaveRoom` is sent as an optimistic courtesy even though Pump.fun’s
 *     server currently ignores it—future-proof and avoids unbounded room lists
 *     on extremely long-lived tabs.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { API_URL } from "../constants/api";

// We use dynamic import to avoid bundling for SSR-like environments
// and to keep types optional. socket.io-client is installed at runtime.
type SocketIOClient = typeof import("socket.io-client");

// Module-level singleton so we keep ONE websocket for the whole app
let sharedSocket: import("socket.io-client").Socket | null = null;
let socketLib: SocketIOClient | null = null;

// Shape we expose to the UI for quick last-message preview per room
export interface PumpFunLastMessagePreview {
  text: string;
  user?: string;
  ts?: number;
  raw?: unknown;
}

// Raw Pump.fun chat message (partial – we include only fields we read)
export interface PumpMessage {
  id?: string;
  roomId?: string;
  room_id?: string;
  room?: string;
  message?: string;
  text?: string;
  content?: string;
  msg?: string;
  username?: string;
  user?: string;
  author?: string;
  sender?: string;
  userAddress?: string;
  address?: string;
  wallet?: string;
  timestamp?: string | number;
  ts?: string | number;
  createdAt?: string | number;
  created_at?: string | number;
  [key: string]: unknown; // allow extra fields
}

// Internal helper to extract a preview from arbitrary event payloads
function inferPreviewFromPayload(payload: PumpMessage | null | undefined): PumpFunLastMessagePreview | null {
  if (!payload || typeof payload !== "object") return null;
  // Pump.fun message fields
  const text =
    typeof payload.message === "string" ? payload.message : (payload.text ?? payload.content ?? payload.msg ?? null);
  const username: string = payload.username ?? payload.user ?? payload.author ?? payload.sender ?? "";
  const userAddress: string | undefined = payload.userAddress ?? payload.address ?? payload.wallet ?? undefined;
  const user: string | undefined = username && username.length > 0 ? username : userAddress;
  const tsRaw = payload.timestamp ?? payload.ts ?? payload.createdAt ?? payload.created_at ?? undefined;
  const ts: number | undefined =
    typeof tsRaw === "number" ? tsRaw : typeof tsRaw === "string" ? Date.parse(tsRaw) : undefined;
  if (typeof text === "string" && text.trim().length > 0) {
    return { text, user, ts, raw: payload };
  }
  return null;
}

// Construct the WebSocket URL and path correctly based on the API endpoint
const wsUrl = new URL(API_URL);

// Get the base of the URL (e.g., "ws://localhost:8000")
const WS_ORIGIN = wsUrl.origin.replace(/^http/, "ws");
// Construct the full path to the socket.io endpoint on the server
const WS_PATH = `${wsUrl.pathname}/multi-chat/socket.io/`.replace(/\/+/g, "/");

// The hook takes the desired room ids and ensures they are joined on a single socket.
// Returns maps keyed by roomId for last message, loading flags, and a connection status.
export function usePumpFunMultiChat(roomIds: string[]) {
  const desiredRooms = useMemo(() => Array.from(new Set(roomIds.filter(Boolean))), [roomIds]);
  const [connected, setConnected] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [lastMessages, setLastMessages] = useState<Record<string, PumpFunLastMessagePreview>>({});
  const [hasAnyMessage, setHasAnyMessage] = useState<Record<string, boolean>>({});
  const [isLoading, setIsLoading] = useState<Record<string, boolean>>({});
  const joinedRoomsRef = useRef<Set<string>>(new Set());
  const desiredRoomsRef = useRef<string[]>(desiredRooms);
  const lastMsgAtRef = useRef<Record<string, number>>({});
  const refreshCursorRef = useRef(0);
  // Recent message timestamps per room (ms) for rolling MPM
  const messageTimesRef = useRef<Record<string, number[]>>({});
  // Cumulative chat message counts per room (since page load)
  const messageCountRef = useRef<Record<string, number>>({});

  const recordMessageTs = (roomId: string, tsMs: number) => {
    const arr = messageTimesRef.current[roomId] || (messageTimesRef.current[roomId] = []);
    arr.push(tsMs);
    // Keep last 5 minutes to bound memory
    const cutoff = tsMs - 5 * 60 * 1000;
    while (arr.length > 0 && arr[0] < cutoff) arr.shift();
  };

  /**
   * Average messages per minute over the last 10 minutes.
   * We ignore the `windowSec` arg now (kept for backward compatibility).
   */
  const getMpm = (roomId: string, _windowSec = 60): number => {
    const arr = messageTimesRef.current[roomId];
    if (!arr || arr.length === 0) return 0;
    const now = Date.now();
    const cutoff10 = now - 600_000; // 10 minutes
    let count10 = 0;
    for (let i = arr.length - 1; i >= 0; i--) {
      if (arr[i] >= cutoff10) count10++;
      else break;
    }
    return count10 / 10; // average per minute
  };

  // Keep desired rooms in a ref for connect/reconnect handling
  useEffect(() => {
    desiredRoomsRef.current = desiredRooms;
  }, [desiredRooms]);

  // Create or reuse the socket singleton
  useEffect(() => {
    let didCancel = false;
    (async () => {
      if (sharedSocket && sharedSocket.connected) return; // already up
      if (!socketLib) socketLib = await import("socket.io-client");
      if (didCancel) return;
      const { io } = socketLib!;
      sharedSocket = io(WS_ORIGIN, {
        path: WS_PATH,
        transports: ["websocket"],
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
        timeout: 20000,
        auth: { origin: "https://pump.fun", timestamp: Date.now(), token: null },
        extraHeaders: { Origin: "https://pump.fun" },
      });

      sharedSocket.on("connect", () => {
        if (didCancel) return;
        setConnected(true);
        setConnectError(null);
        // Re-join all desired rooms on (re)connect
        const toJoin = desiredRoomsRef.current;
        for (const roomId of toJoin) {
          if (!joinedRoomsRef.current.has(roomId)) {
            joinedRoomsRef.current.add(roomId);
          }
          // Mark loading and emit join
          setIsLoading((prev) => ({ ...prev, [roomId]: true }));
          sharedSocket!.emit("joinRoom", { roomId, username: "" });
          // Request latest 1 message to seed preview
          sharedSocket!.emit("getMessageHistory", { roomId, before: null, limit: 1 }, (resp: unknown) => {
            // Response can be PumpMessage[] or { messages: PumpMessage[] }
            const container = resp as Record<string, unknown>;
            const arr: PumpMessage[] = Array.isArray(container?.messages)
              ? (container.messages as PumpMessage[])
              : Array.isArray(resp)
                ? (resp as PumpMessage[])
                : [];
            const first = arr[0];
            const preview = inferPreviewFromPayload(first);
            if (preview) {
              setLastMessages((prev) => ({ ...prev, [roomId]: preview }));
              setHasAnyMessage((prev) => ({ ...prev, [roomId]: true }));
              if (preview.ts) lastMsgAtRef.current[roomId] = preview.ts;
              else lastMsgAtRef.current[roomId] = Date.now();
              // seed MPM
              recordMessageTs(roomId, preview.ts ?? Date.now());
            }
            setIsLoading((prev) => ({ ...prev, [roomId]: false }));
          });
          // Fallback: clear loading after 7s even if ACK doesn't arrive
          setTimeout(() => {
            setIsLoading((prev) => ({ ...prev, [roomId]: false }));
          }, 7000);
        }
      });

      sharedSocket.on("connect_error", (err: any) => {
        if (didCancel) return;
        setConnectError(err?.message ?? String(err));
        setConnected(false);
      });

      sharedSocket.on("disconnect", () => {
        if (didCancel) return;
        setConnected(false);
      });

      // Explicit newMessage handler
      sharedSocket.on("newMessage", (payload: PumpMessage) => {
        // Expect messages to include roomId
        const roomId = payload?.roomId ?? payload?.room_id ?? payload?.room ?? null;
        if (!roomId || typeof roomId !== "string") return;
        const preview = inferPreviewFromPayload(payload);
        if (!preview) return;
        setLastMessages((prev) => ({ ...prev, [roomId]: preview }));
        setHasAnyMessage((prev) => ({ ...prev, [roomId]: true }));
        setIsLoading((prev) => ({ ...prev, [roomId]: false }));
        lastMsgAtRef.current[roomId] = preview.ts ?? Date.now();
        // Increment total count and record timestamp for MPM
        messageCountRef.current[roomId] = (messageCountRef.current[roomId] ?? 0) + 1;
        messageTimesRef.current[roomId] = messageTimesRef.current[roomId] || [];
        messageTimesRef.current[roomId].push(preview.ts ?? Date.now());
      });
    })();

    return () => {
      didCancel = true;
      // We keep the singleton open across unmounts. Do NOT close here.
    };
  }, []);

  // Join/leave rooms according to desiredRooms changes
  useEffect(() => {
    if (!sharedSocket) return;
    const socket = sharedSocket;
    // Join new rooms
    for (const roomId of desiredRooms) {
      if (!joinedRoomsRef.current.has(roomId)) {
        joinedRoomsRef.current.add(roomId);
        setIsLoading((prev) => ({ ...prev, [roomId]: true }));
        socket.emit("joinRoom", { roomId, username: "" });
        // Request a tiny history to prime a preview
        socket.emit("getMessageHistory", { roomId, before: null, limit: 1 }, (resp: unknown) => {
          const cont = resp as Record<string, unknown>;
          const arr: PumpMessage[] = Array.isArray(cont?.messages)
            ? (cont.messages as PumpMessage[])
            : Array.isArray(resp)
              ? (resp as PumpMessage[])
              : [];
          const preview = inferPreviewFromPayload(arr[0]);
          if (preview) {
            setLastMessages((prev) => ({ ...prev, [roomId]: preview }));
            setHasAnyMessage((prev) => ({ ...prev, [roomId]: true }));
            if (preview.ts) lastMsgAtRef.current[roomId] = preview.ts;
            else lastMsgAtRef.current[roomId] = Date.now();
            // seed MPM
            recordMessageTs(roomId, preview.ts ?? Date.now());
          }
          setIsLoading((prev) => ({ ...prev, [roomId]: false }));
        });
      }
    }

    // Leave rooms no longer needed (optional; server may ignore, but keeps local state clean)
    for (const joined of Array.from(joinedRoomsRef.current)) {
      if (!desiredRooms.includes(joined)) {
        joinedRoomsRef.current.delete(joined);
        socket.emit("leaveRoom", { roomId: joined });
      }
    }

    // Periodic stale refresh: every 10s, refresh up to 20 stale rooms (no msg in 90s)
    const interval = setInterval(() => {
      if (!sharedSocket) return;
      const rooms = desiredRoomsRef.current;
      if (rooms.length === 0) return;
      const now = Date.now();
      const slice: string[] = [];
      // simple round-robin window over rooms
      const start = refreshCursorRef.current;
      for (let i = 0; i < rooms.length && slice.length < 20; i++) {
        const idx = (start + i) % rooms.length;
        const roomId = rooms[idx];
        const last = lastMsgAtRef.current[roomId] ?? 0;
        if (now - last > 90_000) slice.push(roomId);
      }
      refreshCursorRef.current = (start + 20) % Math.max(rooms.length, 1);
      if (slice.length === 0) return;
      for (const roomId of slice) {
        sharedSocket.emit("getMessageHistory", { roomId, before: null, limit: 1 }, (resp: unknown) => {
          const cont = resp as Record<string, unknown>;
          const arr: PumpMessage[] = Array.isArray(cont?.messages)
            ? (cont.messages as PumpMessage[])
            : Array.isArray(resp)
              ? (resp as PumpMessage[])
              : [];
          const preview = inferPreviewFromPayload(arr[0]);
          if (preview) {
            setLastMessages((prev) => ({ ...prev, [roomId]: preview }));
            setHasAnyMessage((prev) => ({ ...prev, [roomId]: true }));
            const ts = preview.ts ?? now;
            lastMsgAtRef.current[roomId] = ts;
            recordMessageTs(roomId, ts);
          }
        });
      }
    }, 10_000);

    return () => clearInterval(interval);
  }, [desiredRooms]);

  const getTotalCount = (roomId: string): number => messageCountRef.current[roomId] ?? 0;

  /** exact messages in last 5 minutes */
  const getCount5m = (roomId: string): number => {
    const arr = messageTimesRef.current[roomId];
    if (!arr || arr.length === 0) return 0;
    const now = Date.now();
    const cutoff5 = now - 300_000;
    let i = arr.length - 1;
    while (i >= 0 && arr[i] >= cutoff5) i--;
    return arr.length - (i + 1);
  };

  return {
    connected,
    connectError,
    lastMessages,
    hasAnyMessage,
    isLoading,
    getMpm,
    getTotalCount,
    getCount5m,
  } as const;
}
