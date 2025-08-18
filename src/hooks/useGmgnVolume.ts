import { useEffect, useRef, useState } from "react";

// Hook to maintain a GMGN token_stat websocket and expose a map of 5m USD volume per token
// - Subscribes to the current topTrendingKey
// - Parses only v5m from messages (as agreed)
// - Includes basic reconnect and heartbeat handling
export const useGmgnVolume = (topTrendingKey: string) => {
  const [usdVol5m, setUsdVol5m] = useState<Record<string, number>>({});

  const gmgnWsRef = useRef<WebSocket | null>(null);
  const gmgnHeartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastSubscribedKeyRef = useRef<string>("");
  const reconnectAttemptsRef = useRef(0);
  const useProxyRef = useRef(false);

  useEffect(() => {
    if (!topTrendingKey) {
      try {
        gmgnWsRef.current?.close();
      } catch {}
      return;
    }

    const sendSubscribe = () => {
      if (!gmgnWsRef.current || gmgnWsRef.current.readyState !== WebSocket.OPEN) return;
      if (lastSubscribedKeyRef.current === topTrendingKey) return;
      try {
        gmgnWsRef.current.send(
          JSON.stringify({
            action: "subscribe",
            channel: "token_stat",
            data: [{ chain: "sol", addresses: topTrendingKey }],
          }),
        );
        lastSubscribedKeyRef.current = topTrendingKey;
      } catch {}
    };

    const connect = () => {
      if (gmgnWsRef.current && gmgnWsRef.current.readyState < WebSocket.CLOSING) return;
      try {
        const directUrl = "wss://ws.gmgn.ai/quotation";
        const proxyUrl = (location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/gmgnws";
        const url = useProxyRef.current ? proxyUrl : directUrl;
        gmgnWsRef.current = new WebSocket(url);
        gmgnWsRef.current.onopen = () => {
          reconnectAttemptsRef.current = 0;
          sendSubscribe();
          if (gmgnHeartbeatRef.current) clearInterval(gmgnHeartbeatRef.current);
          gmgnHeartbeatRef.current = setInterval(() => {
            try {
              if (gmgnWsRef.current?.readyState === WebSocket.OPEN) {
                gmgnWsRef.current.send(JSON.stringify({ action: "heartbeat", client_ts: Date.now() }));
              }
            } catch {}
          }, 30000);
        };
        gmgnWsRef.current.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data);
            const ch = msg?.channel;
            if (
              (ch === "token_stat" || ch === "token_stats" || (typeof ch === "string" && ch.includes("token_stat"))) &&
              msg?.data
            ) {
              const items = Array.isArray(msg.data) ? msg.data : [msg.data];
              const updates: Record<string, number> = {};
              for (const it of items) {
                const key = (it?.mint ||
                  it?.address ||
                  it?.ca ||
                  it?.token_address ||
                  it?.token ||
                  it?.a ||
                  "") as string;
                if (!key) continue;
                // Simplified: only use v5m
                const prefer = it?.v5m;
                let num: number | undefined = undefined;
                if (typeof prefer === "string") num = parseFloat(prefer);
                else if (typeof prefer === "number") num = prefer;
                if (Number.isFinite(num)) updates[key] = num as number;
              }
              if (Object.keys(updates).length > 0) setUsdVol5m((prev) => ({ ...prev, ...updates }));
            }
          } catch {}
        };
        gmgnWsRef.current.onerror = () => {
          try {
            gmgnWsRef.current?.close();
          } catch {}
        };
        gmgnWsRef.current.onclose = () => {
          if (gmgnHeartbeatRef.current) {
            clearInterval(gmgnHeartbeatRef.current);
            gmgnHeartbeatRef.current = null;
          }
          const attempt = Math.min(++reconnectAttemptsRef.current, 6);
          // Toggle proxy usage on first failure to try the other route
          if (attempt === 1) useProxyRef.current = !useProxyRef.current;
          const delay = Math.min(1000 * 2 ** attempt, 30000);
          setTimeout(connect, delay + Math.floor(Math.random() * 500));
        };
      } catch {
        const attempt = Math.min(++reconnectAttemptsRef.current, 6);
        const delay = Math.min(1000 * 2 ** attempt, 30000);
        setTimeout(connect, delay + Math.floor(Math.random() * 500));
      }
    };

    connect();
    const id = setTimeout(sendSubscribe, 300);
    return () => clearTimeout(id);
  }, [topTrendingKey]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (gmgnHeartbeatRef.current) clearInterval(gmgnHeartbeatRef.current);
      try {
        gmgnWsRef.current?.close();
      } catch {}
      gmgnWsRef.current = null;
    };
  }, []);

  return usdVol5m;
};
