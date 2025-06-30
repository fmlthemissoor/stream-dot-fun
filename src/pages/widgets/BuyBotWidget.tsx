import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { BuyBotCard } from "../../components/buy-bot-card/BuyBotCard";
import { IFramePortal } from "../../components/iframe/IFramePortal";
import { audioPresets, type AudioPreset } from "../../constants/audio";
import { parseWidgetConfig } from "../../utils/parsers";
// NOTE: Using preview styles as they are generic enough for the widget card
import styles from "./BuyBotPreview.css?raw";

interface TradeData {
  tier: number;
  gifUrl: string;
  traderName: string;
  solAmount: number;
  usdAmount: number;
}

// Duration from the original widget.html
const DEFAULT_GIF_DURATION_SECONDS = 2;
const MAX_RECONNECT_ATTEMPTS = 10;

export const BuyBotWidget = () => {
  const [searchParams] = useSearchParams();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ws = useRef<WebSocket | null>(null);
  const heartbeatInterval = useRef<ReturnType<typeof setInterval> | null>(null);
  const reconnectAttempts = useRef(0);

  const { error, config } = useMemo(() => parseWidgetConfig(searchParams), [searchParams]);

  const [activeTrade, setActiveTrade] = useState<TradeData | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (!config || error) return;

    const connect = () => {
      if (document.readyState !== "complete") {
        console.log("Widget: Document not ready, delaying WebSocket connection.");
        window.addEventListener("load", connect, { once: true });
        return;
      }

      if (ws.current && ws.current.readyState < WebSocket.CLOSING) {
        console.log("Widget: WebSocket connection already active.");
        return;
      }

      console.log("Widget: Attempting to connect WebSocket...");
      ws.current = new WebSocket("wss://ws.gmgn.ai/quotation");

      ws.current.onopen = () => {
        console.log("✅ Widget: WS open - attempting to subscribe to token events");
        reconnectAttempts.current = 0;

        if (!config.token) {
          // This case is handled by the error state, but as a safeguard.
          console.error("CRITICAL ERROR: Token is missing.");
          return;
        }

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
          console.log("Widget: Received message", message);

          if (message.channel === "token_activity" && message.data) {
            for (const tx of message.data) {
              if (tx.e !== "buy" || (tx.ts && tx.ts.includes("sandwich_bot"))) {
                continue;
              }

              const usdAmount = parseFloat(tx.au);
              const solAmount = parseFloat(tx.qa);
              const traderPublicKey = tx.m;

              let currentTierIndex = -1;
              for (let i = config.valueTiers.length - 1; i >= 0; i--) {
                if (usdAmount >= config.valueTiers[i]) {
                  currentTierIndex = i;
                  break;
                }
              }

              if (currentTierIndex !== -1) {
                console.log(`Widget: Processing Tier ${currentTierIndex + 1} trade.`);
                setActiveTrade({
                  tier: currentTierIndex,
                  gifUrl: config.gifTiers[currentTierIndex],
                  traderName: traderPublicKey.substring(0, 6),
                  solAmount: solAmount,
                  usdAmount: usdAmount,
                });
              }
            }
          }
        } catch (err) {
          console.error("⚠️ Failed to parse message or process trade:", err, event.data);
        }
      };

      ws.current.onerror = (err) => {
        console.error("❌ Widget: WS error:", err);
        ws.current?.close();
      };

      ws.current.onclose = () => {
        console.log("🚪 Widget: WS closed");
        if (heartbeatInterval.current) clearInterval(heartbeatInterval.current);

        if (!ws.current) {
          return;
        }

        if (reconnectAttempts.current < MAX_RECONNECT_ATTEMPTS) {
          reconnectAttempts.current++;
          const delay = Math.min(1000 * Math.pow(2, reconnectAttempts.current), 60000);
          console.log(`Widget: Connection lost. Reconnecting in ${delay / 1000}s...`);
          setTimeout(connect, delay);
        } else {
          console.error("Widget: Maximum reconnect attempts reached.");
        }
      };
    };

    connect();

    return () => {
      console.log("Widget: Cleaning up WebSocket connection.");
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

  useEffect(() => {
    if (activeTrade) {
      setIsVisible(true);

      if (config && config.audioPreset !== "off" && audioPresets[config.audioPreset]) {
        const audioSrc = audioPresets[config.audioPreset][`tier${activeTrade.tier + 1}` as keyof AudioPreset];
        if (audioSrc) {
          if (audioRef.current) {
            audioRef.current.pause();
          }
          audioRef.current = new Audio(audioSrc);
          audioRef.current.volume = config.volume;
          audioRef.current.play().catch((e) => console.warn("Audio play failed", e));
        }
      }

      const hideTimeout = setTimeout(() => {
        setIsVisible(false);
        if (audioRef.current) {
          audioRef.current.pause();
        }
        const cleanupTimeout = setTimeout(() => setActiveTrade(null), 200);
        return () => clearTimeout(cleanupTimeout);
      }, DEFAULT_GIF_DURATION_SECONDS * 1000);

      return () => clearTimeout(hideTimeout);
    }
  }, [activeTrade, config]);

  if (error) {
    return (
      <IFramePortal styles={styles}>
        <div id="widgetErrorMessage" style={{ display: "block" }}>
          Something is wrong, check your widget link.
          <br />
          Check documentation at https://streamdotfun.gitbook.io/streamdotfun
        </div>
      </IFramePortal>
    );
  }

  if (!config || !activeTrade) {
    return (
      <IFramePortal styles={styles}>
        <div />
      </IFramePortal>
    );
  }

  const cardProps = {
    ...activeTrade,
    colorPreset: config.colorPreset,
    isVisible: isVisible,
    applyBackgroundOpacity: config.applyBackgroundOpacity,
  };

  return (
    <IFramePortal styles={styles}>
      <BuyBotCard {...cardProps} />
    </IFramePortal>
  );
};
