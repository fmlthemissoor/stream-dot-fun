import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { BuyBotCard } from "../../components/buy-bot-card/BuyBotCard";
import { IFramePortal } from "../../components/iframe/IFramePortal";
import { audioPresets, type AudioPreset } from "../../constants/audio";
import { parseWidgetConfig } from "../../utils/parsers";
import styles from "./BuyBotPreview.css?raw";

const PREVIEW_SOL_AMOUNTS = [1, 5, 10];
const PREVIEW_USD_AMOUNTS = [170, 850, 1700];
const PAUSE_BETWEEN_FLASHES_MS = 1000;
const DEFAULT_GIF_DURATION_SECONDS = 3;

export const BuyBotPreview = () => {
  const [searchParams] = useSearchParams();
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const { error, config } = useMemo(() => parseWidgetConfig(searchParams), [searchParams]);

  const [currentTierIndex, setCurrentTierIndex] = useState(0);
  const [isVisible, setIsVisible] = useState(false);

  // TODO: this is a mess
  useEffect(() => {
    if (!config || error) return;

    const flashTimeout = setTimeout(() => {
      setIsVisible(true);

      if (config.audioPreset !== "off") {
        const audioSrc = audioPresets[config.audioPreset][`tier${currentTierIndex + 1}` as keyof AudioPreset];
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

        const cycleTimeout = setTimeout(() => {
          setCurrentTierIndex((prev) => (prev + 1) % 3);
        }, 200); // Wait for transition out

        return () => clearTimeout(cycleTimeout);
      }, DEFAULT_GIF_DURATION_SECONDS * 1000);

      return () => clearTimeout(hideTimeout);
    }, PAUSE_BETWEEN_FLASHES_MS);

    return () => {
      clearTimeout(flashTimeout);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, [config, error, currentTierIndex]);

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

  if (!config) {
    return null; // Or a loading spinner
  }

  const cardProps = {
    tier: currentTierIndex,
    gifUrl: config.gifTiers[currentTierIndex],
    traderName: "Yje2ax",
    solAmount: PREVIEW_SOL_AMOUNTS[currentTierIndex],
    usdAmount: PREVIEW_USD_AMOUNTS[currentTierIndex],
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
