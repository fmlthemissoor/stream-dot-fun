import { useMemo } from "react";
import { ColorPresetName, marketCapColorPresets } from "../../constants/color";
import { MarketCapGoal } from "../../types/market-cap-goal";
import { formatCurrency } from "../../utils/currency";
import marketCapStyles from "./market-cap-widget.css?raw";
import sharedStyles from "./widget-styles.css?raw";

interface MarketCapCardProps {
  marketCap: number;
  goals: MarketCapGoal[];
  colorPreset: ColorPresetName;
  applyBackgroundOpacity: boolean;
  align?: "left" | "center" | "right";
  progressBarWidthPercent?: number;
  colorOverrides?: {
    marketCapText?: string;
    goalText?: string;
    goalReachedText?: string;
    progressBarFill?: string;
    progressPercentText?: string;
    progressBarBg?: string;
  };
  fontOverrides?: {
    marketCap?: {
      family?: string;
      sizePx?: number;
      weight?: number;
      italic?: boolean;
      stroke?: { enabled?: boolean; widthPx?: number; color?: string };
      glow?: { enabled?: boolean; blurPx?: number; color?: string };
    };
    goals?: {
      family?: string;
      sizePx?: number;
      weight?: number;
      italic?: boolean;
      stroke?: { enabled?: boolean; widthPx?: number; color?: string };
      glow?: { enabled?: boolean; blurPx?: number; color?: string };
    };
    progress?: {
      family?: string;
      sizePx?: number;
      weight?: number;
      italic?: boolean;
      stroke?: { enabled?: boolean; widthPx?: number; color?: string };
      glow?: { enabled?: boolean; blurPx?: number; color?: string };
    };
  };
}

export const MarketCapCard = ({
  marketCap,
  goals,
  colorPreset,
  applyBackgroundOpacity,
  align = "center",
  progressBarWidthPercent,
  colorOverrides,
  fontOverrides,
}: MarketCapCardProps) => {
  const preset = marketCapColorPresets[colorPreset];
  const activeColors = {
    marketCapText: colorOverrides?.marketCapText ?? preset.marketCapText,
    goalText: colorOverrides?.goalText ?? preset.goalText,
    goalReachedText: colorOverrides?.goalReachedText ?? preset.goalReachedText,
    progressBarFill: colorOverrides?.progressBarFill ?? preset.progressBarFill,
    progressPercentText: colorOverrides?.progressPercentText ?? preset.progressPercentText,
    progressBarBg: colorOverrides?.progressBarBg ?? "#e5e7eb",
  };
  const activeFonts = {
    marketCap: {
      family: fontOverrides?.marketCap?.family || undefined,
      sizePx: fontOverrides?.marketCap?.sizePx || undefined,
      weight: fontOverrides?.marketCap?.weight || undefined,
      italic: fontOverrides?.marketCap?.italic || false,
      stroke: fontOverrides?.marketCap?.stroke || undefined,
      glow: fontOverrides?.marketCap?.glow || undefined,
    },
    goals: {
      family: fontOverrides?.goals?.family || undefined,
      sizePx: fontOverrides?.goals?.sizePx || undefined,
      weight: fontOverrides?.goals?.weight || undefined,
      italic: fontOverrides?.goals?.italic || false,
      stroke: fontOverrides?.goals?.stroke || undefined,
      glow: fontOverrides?.goals?.glow || undefined,
    },
    progress: {
      family: fontOverrides?.progress?.family || undefined,
      sizePx: fontOverrides?.progress?.sizePx || undefined,
      weight: fontOverrides?.progress?.weight || undefined,
      italic: fontOverrides?.progress?.italic || false,
      stroke: fontOverrides?.progress?.stroke || undefined,
      glow: fontOverrides?.progress?.glow || undefined,
    },
  };

  const nextGoal = useMemo(() => {
    let nextGoal: MarketCapGoal | null = null;

    for (const goal of goals) {
      if (marketCap < goal.value && !nextGoal) {
        nextGoal = goal;
      }
    }
    return nextGoal;
  }, [marketCap, goals]);

  const progress = useMemo(() => {
    if (!nextGoal) return goals.length > 0 ? 100 : 0;
    return Math.max(0, Math.min((marketCap / nextGoal.value) * 100, 100));
  }, [marketCap, goals, nextGoal]);

  const allGoalsReached = useMemo(() => goals.length > 0 && goals.every((g) => g.reached), [goals]);

  return (
    <div>
      <style>{sharedStyles}</style>
      <style>{marketCapStyles}</style>
      <div
        id="market-cap-widget-container"
        style={{
          alignItems: align === "left" ? "flex-start" : align === "right" ? "flex-end" : "center",
          textAlign: align === "left" ? "left" : align === "right" ? "right" : "center",
        }}
      >
        {applyBackgroundOpacity && <div id="widgetBackgroundOpacityOverlay" />}

        <div
          id="market-cap-display"
          style={{
            color: activeColors.marketCapText,
            fontFamily: activeFonts.marketCap.family,
            fontSize: activeFonts.marketCap.sizePx ? `${activeFonts.marketCap.sizePx}px` : undefined,
            fontWeight: activeFonts.marketCap.weight || 400,
            fontStyle: activeFonts.marketCap.italic ? "italic" : "normal",
            WebkitTextStroke:
              activeFonts.marketCap.stroke?.widthPx &&
              activeFonts.marketCap.stroke?.color &&
              activeFonts.marketCap.stroke?.enabled
                ? `${activeFonts.marketCap.stroke.widthPx}px ${activeFonts.marketCap.stroke.color}`
                : undefined,
            textShadow:
              activeFonts.marketCap.glow?.blurPx &&
              activeFonts.marketCap.glow?.color &&
              activeFonts.marketCap.glow?.enabled
                ? `0 0 ${activeFonts.marketCap.glow.blurPx}px ${activeFonts.marketCap.glow.color}, 0 0 ${
                    (activeFonts.marketCap.glow.blurPx || 0) * 2
                  }px ${activeFonts.marketCap.glow.color}`
                : undefined,
          }}
        >
          Market Cap: ${marketCap > 0 ? formatCurrency(marketCap) : "Loading..."}
        </div>

        {goals.length > 0 && (
          <div id="goals-list">
            {goals.map((goal) => (
              <div
                key={goal.value}
                className={`goal-item ${goal.reached ? "goal-reached" : ""}`}
                style={{
                  color: goal.reached ? activeColors.goalReachedText : activeColors.goalText,
                  fontFamily: activeFonts.goals.family,
                  fontSize: activeFonts.goals.sizePx ? `${activeFonts.goals.sizePx}px` : undefined,
                  fontWeight: activeFonts.goals.weight || 400,
                  fontStyle: activeFonts.goals.italic ? "italic" : "normal",
                  WebkitTextStroke:
                    activeFonts.goals.stroke?.widthPx &&
                    activeFonts.goals.stroke?.color &&
                    activeFonts.goals.stroke?.enabled
                      ? `${activeFonts.goals.stroke.widthPx}px ${activeFonts.goals.stroke.color}`
                      : undefined,
                  textShadow:
                    activeFonts.goals.glow?.blurPx && activeFonts.goals.glow?.color && activeFonts.goals.glow?.enabled
                      ? `0 0 ${activeFonts.goals.glow.blurPx}px ${activeFonts.goals.glow.color}, 0 0 ${
                          (activeFonts.goals.glow.blurPx || 0) * 2
                        }px ${activeFonts.goals.glow.color}`
                      : undefined,
                }}
              >
                ${formatCurrency(goal.value)} - {goal.text}
              </div>
            ))}
          </div>
        )}

        {goals.length > 0 && (
          <div
            id="progress-section"
            style={{
              alignItems: align === "left" ? "flex-start" : align === "right" ? "flex-end" : "center",
            }}
          >
            <div
              id="market-cap-progress-bar"
              style={{
                backgroundColor: activeColors.progressBarBg,
                width: `${Math.max(10, Math.min(progressBarWidthPercent ?? 70, 100))}%`,
              }}
            >
              <div
                id="market-cap-progress-bar-fill"
                style={{ width: `${progress}%`, backgroundColor: activeColors.progressBarFill }}
              />
            </div>
            <div
              id="progress-text"
              style={{
                color: activeColors.progressPercentText,
                fontFamily: activeFonts.progress.family,
                fontSize: activeFonts.progress.sizePx ? `${activeFonts.progress.sizePx}px` : undefined,
                fontWeight: activeFonts.progress.weight || 400,
                fontStyle: activeFonts.progress.italic ? "italic" : "normal",
                WebkitTextStroke:
                  activeFonts.progress.stroke?.widthPx &&
                  activeFonts.progress.stroke?.color &&
                  activeFonts.progress.stroke?.enabled
                    ? `${activeFonts.progress.stroke.widthPx}px ${activeFonts.progress.stroke.color}`
                    : undefined,
                textShadow:
                  activeFonts.progress.glow?.blurPx &&
                  activeFonts.progress.glow?.color &&
                  activeFonts.progress.glow?.enabled
                    ? `0 0 ${activeFonts.progress.glow.blurPx}px ${activeFonts.progress.glow.color}, 0 0 ${
                        (activeFonts.progress.glow.blurPx || 0) * 2
                      }px ${activeFonts.progress.glow.color}`
                    : undefined,
              }}
            >
              {allGoalsReached ? "All Goals Reached!" : `${progress.toFixed(0)}%`}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
