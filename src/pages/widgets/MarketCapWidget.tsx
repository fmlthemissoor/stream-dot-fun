import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { getPumpTokenInfo } from "../../api/tokenInfo";
import { IFramePortal } from "../../components/iframe/IFramePortal";
import { MarketCapCard } from "../../components/widget-cards/MarketCapCard";
import { MarketCapGoal } from "../../types/market-cap-goal";
import { parseMarketCapWidgetConfig } from "../../utils/parsers";

const MAX_RECONNECT_ATTEMPTS = 10;

export const MarketCapWidget = () => {
  const [searchParams] = useSearchParams();
  const ws = useRef<WebSocket | null>(null);
  const heartbeatInterval = useRef<ReturnType<typeof setInterval> | null>(null);
  const reconnectAttempts = useRef(0);

  const { error, config } = useMemo(() => parseMarketCapWidgetConfig(searchParams), [searchParams]);

  const [marketCap, setMarketCap] = useState(0);
  const [goals, setGoals] = useState<MarketCapGoal[]>(config?.goals || []);

  useEffect(() => {
    if (!config || error) return;

    const fetchInitialData = async () => {
      if (!config) return;
      try {
        const data = await getPumpTokenInfo(config.token);
        if (data && typeof data.usd_market_cap === "number") {
          setMarketCap(data.usd_market_cap);
          setGoals((prevGoals) => prevGoals.map((g) => (data.usd_market_cap >= g.value ? { ...g, reached: true } : g)));
        }
      } catch (err) {
        console.error("MC Widget: Failed to fetch initial market cap:", err);
      }
    };
    fetchInitialData();

    const connect = () => {
      if (document.readyState !== "complete") {
        console.log("MC Widget: Document not ready, delaying WebSocket connection.");
        window.addEventListener("load", connect, { once: true });
        return;
      }

      if (ws.current && ws.current.readyState < WebSocket.CLOSING) {
        console.log("MC Widget: WebSocket connection already active.");
        return;
      }

      console.log("MC Widget: Attempting to connect WebSocket...");
      ws.current = new WebSocket("wss://ws.gmgn.ai/quotation");

      ws.current.onopen = () => {
        console.log("✅ MC Widget: WS open");
        reconnectAttempts.current = 0;

        ws.current?.send(
          JSON.stringify({
            action: "subscribe",
            channel: "token_activity",
            data: [{ chain: "sol", addresses: config.token }],
          }),
        );

        if (heartbeatInterval.current) clearInterval(heartbeatInterval.current);
        heartbeatInterval.current = setInterval(() => {
          if (ws.current?.readyState === WebSocket.OPEN) {
            ws.current.send(JSON.stringify({ action: "heartbeat", client_ts: Date.now() }));
          }
        }, 30000);
      };

      ws.current.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          console.log("MC Widget: Message:", message);
          if (message.channel === "token_activity" && message.data) {
            for (const tx of message.data) {
              if (tx.pu !== undefined && tx.pu !== null) {
                const unitPriceUsd = parseFloat(tx.pu);
                if (!isNaN(unitPriceUsd)) {
                  const newMarketCapUSD = unitPriceUsd * 1_000_000_000;
                  setMarketCap(newMarketCapUSD);

                  setGoals((prevGoals) =>
                    prevGoals.map((g) => (newMarketCapUSD >= g.value ? { ...g, reached: true } : g)),
                  );
                }
              }
            }
          }
        } catch (err) {
          console.error("⚠️ MC Widget: Failed to parse message:", err, event.data);
        }
      };

      ws.current.onerror = (err) => {
        console.error("❌ MC Widget: WS error:", err);
        ws.current?.close();
      };

      ws.current.onclose = () => {
        console.log("🚪 MC Widget: WS closed");
        if (heartbeatInterval.current) clearInterval(heartbeatInterval.current);

        if (!ws.current) {
          return;
        }

        if (reconnectAttempts.current < MAX_RECONNECT_ATTEMPTS) {
          reconnectAttempts.current++;
          const delay = Math.min(1000 * Math.pow(2, reconnectAttempts.current), 60000);
          console.log(`MC Widget: Reconnecting in ${delay / 1000}s...`);
          setTimeout(connect, delay);
        } else {
          console.error("MC Widget: Max reconnect attempts reached.");
        }
      };
    };

    connect();

    return () => {
      console.log("MC Widget: Cleaning up WebSocket connection.");
      window.removeEventListener("load", connect);
      if (ws.current) {
        ws.current.onclose = null;
        ws.current.close();
        ws.current = null;
      }
      if (heartbeatInterval.current) {
        clearInterval(heartbeatInterval.current);
      }
    };
  }, [config, error]);

  if (error || !config) {
    return (
      <IFramePortal styles="">
        <div id="widgetErrorMessage" style={{ display: "block" }}>
          Something is wrong, check your widget link.
          <br />
          Check documentation at https://streamdotfun.gitbook.io/streamdotfun
        </div>
      </IFramePortal>
    );
  }

  // Build font import CSS for iframe head
  const headLinks = useMemo(() => {
    const fontFamilies: string[] = [];
    if (config.fontOverrides?.marketCap?.family) fontFamilies.push(config.fontOverrides.marketCap.family);
    if (config.fontOverrides?.goals?.family) fontFamilies.push(config.fontOverrides.goals.family);
    if (config.fontOverrides?.progress?.family) fontFamilies.push(config.fontOverrides.progress.family);
    const uniqueFamilies = Array.from(new Set(fontFamilies));
    return uniqueFamilies.map(
      (family) =>
        `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, "+")}:ital,wght@0,400;0,700;1,400;1,700&display=swap`,
    );
  }, [config.fontOverrides]);

  return (
    <IFramePortal styles="" headLinks={headLinks} headPreconnect>
      <MarketCapCard
        marketCap={marketCap}
        goals={goals}
        colorPreset={config.colorPreset}
        applyBackgroundOpacity={config.applyBackgroundOpacity}
        align={config.align}
        progressBarWidthPercent={config.progressBarWidthPercent}
        colorOverrides={config.colorOverrides}
        fontOverrides={config.fontOverrides}
      />
    </IFramePortal>
  );
};
