import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { DonationData } from "../../api/donate";
import { IFramePortal } from "../../components/iframe/IFramePortal";
import { DonationCard } from "../../components/widget-cards/DonationCard";
import { buyBotColorPresets, type ColorPresetName } from "../../constants/color";
import { API_URL } from "../../constants/api";

const ALERT_DURATION_MS = 8000;
const MAX_RECONNECT_ATTEMPTS = 10;

export const DonationWidget = () => {
  const [searchParams] = useSearchParams();
  const ws = useRef<WebSocket | null>(null);
  const reconnectAttempts = useRef(0);
  const alertQueue = useRef<DonationData[]>([]);
  const [activeDonation, setActiveDonation] = useState<DonationData | null>(null);
  const [isAlertVisible, setIsAlertVisible] = useState(false);

  const isDonationActive = useRef(false);
  useEffect(() => {
    isDonationActive.current = activeDonation !== null;
  }, [activeDonation]);

  const { token, relayUrl, colorPreset, applyBackgroundOpacity } = useMemo(() => {
    const token = searchParams.get("token");
    let relayUrl = searchParams.get("relayUrl") || API_URL.replace("http", "ws");
    if (relayUrl.startsWith("http")) {
      relayUrl = relayUrl.replace(/^http/, "ws");
    }
    relayUrl = relayUrl.replace(/\/$/, "");

    const colorPresetQuery = searchParams.get("colorPreset") || "light";
    const colorPreset: ColorPresetName = buyBotColorPresets[colorPresetQuery as ColorPresetName]
      ? (colorPresetQuery as ColorPresetName)
      : "light";
    const applyBackgroundOpacity = searchParams.get("bgOpacity") === "true";
    return { token, relayUrl, colorPreset, applyBackgroundOpacity };
  }, [searchParams]);

  const processQueue = () => {
    if (alertQueue.current.length === 0) {
      return;
    }
    const donationData = alertQueue.current.shift();
    setActiveDonation(donationData || null);
  };

  useEffect(() => {
    if (!token) return;

    const connect = () => {
      if (document.readyState !== "complete") {
        window.addEventListener("load", connect, { once: true });
        return;
      }
      if (ws.current && ws.current.readyState < WebSocket.CLOSING) {
        return;
      }
      ws.current = new WebSocket(`${relayUrl}/donations/${token}`);

      ws.current.onopen = () => {
        console.log("⚡ Connected to donation relay server");
        reconnectAttempts.current = 0;
      };

      ws.current.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          if (message.type === "newDonation") {
            console.log("📨 New donation:", message.data);
            alertQueue.current.push(message.data);
            if (!isDonationActive.current) {
              processQueue();
            }
          }
        } catch (err) {
          console.error("Failed to parse message:", err);
        }
      };

      ws.current.onerror = (err) => console.error("❌ WebSocket error:", err);

      ws.current.onclose = () => {
        console.log("🚪 WebSocket closed");
        if (reconnectAttempts.current < MAX_RECONNECT_ATTEMPTS) {
          reconnectAttempts.current++;
          const delay = Math.min(1000 * 2 ** reconnectAttempts.current, 30000);
          setTimeout(connect, delay);
        }
      };
    };

    connect();

    return () => {
      window.removeEventListener("load", connect);
      if (ws.current) {
        ws.current.onclose = null;
        ws.current.close();
        ws.current = null;
      }
    };
  }, [token, relayUrl]);

  useEffect(() => {
    if (activeDonation) {
      setIsAlertVisible(true);
      const hideTimeout = setTimeout(() => {
        setIsAlertVisible(false);
        const cleanupTimeout = setTimeout(() => {
          setActiveDonation(null);
          processQueue(); // Look for next item in queue
        }, 200);
        return () => clearTimeout(cleanupTimeout);
      }, ALERT_DURATION_MS);
      return () => clearTimeout(hideTimeout);
    }
  }, [activeDonation]);

  if (!token) {
    return (
      <IFramePortal styles="">
        <div id="widgetErrorMessage" style={{ display: "block" }}>
          Something is wrong, check your widget link.
          <br />
          Please provide a 'token' parameter.
        </div>
      </IFramePortal>
    );
  }

  return (
    <IFramePortal styles="">
      {activeDonation && (
        <DonationCard
          {...{
            donaterAddress: activeDonation.donor_pubkey,
            solAmount: activeDonation.amount_lamports / 1e9, // Convert lamports to SOL
            message: activeDonation.message,
            colorPreset: colorPreset,
            isVisible: isAlertVisible,
            applyBackgroundOpacity: applyBackgroundOpacity,
          }}
        />
      )}
    </IFramePortal>
  );
};
