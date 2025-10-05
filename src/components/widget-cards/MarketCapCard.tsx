import { useMemo } from "react";
import { ColorPresetName, marketCapColorPresets } from "../../constants/color";
import { MarketCapGoal } from "../../types/market-cap-goal";
import { FontStyleSettings } from "../../types/font-style";
import { ColorOverrides, ProgressBarConfig, SpacingConfig } from "../../types/widget-config";
import { formatCurrency } from "../../utils/currency";
import { getFontStack } from "../../constants/fonts";
import marketCapStyles from "./market-cap-widget.css?raw";
import sharedStyles from "./widget-styles.css?raw";

interface MarketCapCardProps {
  marketCap: number;
  goals: MarketCapGoal[];
  colorPreset: ColorPresetName;
  applyBackgroundOpacity: boolean;
  align?: "left" | "center" | "right";
  progressBarConfig?: Partial<ProgressBarConfig>;
  spacingConfig?: Partial<SpacingConfig>;
  colorOverrides?: Partial<ColorOverrides>;
  fontOverrides?: {
    marketCap?: Partial<FontStyleSettings>;
    goals?: Partial<FontStyleSettings>;
    progress?: Partial<FontStyleSettings>;
  };
}

export const MarketCapCard = ({
  marketCap,
  goals,
  colorPreset,
  applyBackgroundOpacity,
  align = "center",
  progressBarConfig,
  spacingConfig,
  colorOverrides,
  fontOverrides,
}: MarketCapCardProps) => {
  // Convert px to rem based on 24px base font size (defined in CSS)
  const pxToRem = (px: number, baseFontSize: number = 24) => px / baseFontSize;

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
      sizePx: fontOverrides?.marketCap?.sizePx,
      weight: fontOverrides?.marketCap?.weight || undefined,
      italic: fontOverrides?.marketCap?.italic || false,
      stroke: fontOverrides?.marketCap?.stroke,
      glow: fontOverrides?.marketCap?.glow,
    },
    goals: {
      family: fontOverrides?.goals?.family || undefined,
      sizePx: fontOverrides?.goals?.sizePx,
      weight: fontOverrides?.goals?.weight || undefined,
      italic: fontOverrides?.goals?.italic || false,
      stroke: fontOverrides?.goals?.stroke,
      glow: fontOverrides?.goals?.glow,
    },
    progress: {
      family: fontOverrides?.progress?.family || undefined,
      sizePx: fontOverrides?.progress?.sizePx,
      weight: fontOverrides?.progress?.weight || undefined,
      italic: fontOverrides?.progress?.italic || false,
      stroke: fontOverrides?.progress?.stroke,
      glow: fontOverrides?.progress?.glow,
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

  const margin = 1;
  return (
    <div style={{ padding: `${margin}rem`, width: "600px", height: "600px" }}>
      <style>{sharedStyles}</style>
      <style>{marketCapStyles}</style>
      <div
        id="market-cap-widget-container"
        style={{
          alignItems: align === "left" ? "flex-start" : align === "right" ? "flex-end" : "center",
          textAlign: align === "left" ? "left" : align === "right" ? "right" : "center",
          width: `calc(600px - ${margin * 2}rem)`,
          height: `calc(600px - ${margin * 2}rem)`,
        }}
      >
        {applyBackgroundOpacity && <div id="widgetBackgroundOpacityOverlay" />}

        <div
          id="market-cap-display"
          style={{
            color: activeColors.marketCapText,
            fontFamily: activeFonts.marketCap.family ? getFontStack(activeFonts.marketCap.family) : undefined,
            fontSize: activeFonts.marketCap.sizePx ? `${pxToRem(activeFonts.marketCap.sizePx)}rem` : undefined,
            fontWeight: activeFonts.marketCap.weight || undefined,
            fontStyle: activeFonts.marketCap.italic ? "italic" : undefined,
            WebkitTextStroke:
              activeFonts.marketCap.stroke && activeFonts.marketCap.stroke.widthPx > 0
                ? `${activeFonts.marketCap.stroke.widthPx}px ${activeFonts.marketCap.stroke.color}`
                : undefined,
            textShadow:
              activeFonts.marketCap.glow && activeFonts.marketCap.glow.blurPx > 0
                ? `0 0 ${activeFonts.marketCap.glow.blurPx}px ${activeFonts.marketCap.glow.color}, 0 0 ${activeFonts.marketCap.glow.blurPx * 2}px ${activeFonts.marketCap.glow.color}`
                : undefined,
            marginBottom: `${pxToRem(12 + (spacingConfig?.marketCapToGoalsPx ?? 0))}rem`,
          }}
        >
          Market Cap: ${marketCap > 0 ? formatCurrency(marketCap) : "Loading..."}
        </div>

        {goals.length > 0 && (
          <div
            id="goals-list"
            style={{
              marginBottom: `${pxToRem(12 + (spacingConfig?.goalsToProgressPx ?? 0))}rem`,
            }}
          >
            {goals.map((goal) => (
              <div
                key={goal.value}
                className={`goal-item ${goal.reached ? "goal-reached" : ""}`}
                style={{
                  color: goal.reached ? activeColors.goalReachedText : activeColors.goalText,
                  fontFamily: activeFonts.goals.family ? getFontStack(activeFonts.goals.family) : undefined,
                  fontSize: activeFonts.goals.sizePx ? `${pxToRem(activeFonts.goals.sizePx)}rem` : undefined,
                  fontWeight: activeFonts.goals.weight || undefined,
                  fontStyle: activeFonts.goals.italic ? "italic" : undefined,
                  WebkitTextStroke:
                    activeFonts.goals.stroke && activeFonts.goals.stroke.widthPx > 0
                      ? `${activeFonts.goals.stroke.widthPx}px ${activeFonts.goals.stroke.color}`
                      : undefined,
                  textShadow:
                    activeFonts.goals.glow && activeFonts.goals.glow.blurPx > 0
                      ? `0 0 ${activeFonts.goals.glow.blurPx}px ${activeFonts.goals.glow.color}, 0 0 ${activeFonts.goals.glow.blurPx * 2}px ${activeFonts.goals.glow.color}`
                      : undefined,
                }}
              >
                ${formatCurrency(goal.value)} - {goal.text}
              </div>
            ))}
          </div>
        )}

        {goals.length > 0 &&
          (() => {
            const percentPosition = progressBarConfig?.percentPosition ?? "bottom-center";
            const isLeftOrRight = percentPosition === "left" || percentPosition === "right";
            const isBottom = percentPosition.startsWith("bottom-");
            const showPercent = percentPosition !== "none";
            const barWidthPercent = Math.max(20, Math.min(progressBarConfig?.widthPercent ?? 70, 100));

            const progressText = (textAlign?: string, isAbsolute?: boolean) => (
              <div
                id="progress-text"
                style={{
                  color: activeColors.progressPercentText,
                  fontFamily: activeFonts.progress.family ? getFontStack(activeFonts.progress.family) : undefined,
                  fontSize: activeFonts.progress.sizePx ? `${pxToRem(activeFonts.progress.sizePx)}rem` : undefined,
                  fontWeight: activeFonts.progress.weight || undefined,
                  fontStyle: activeFonts.progress.italic ? "italic" : undefined,
                  WebkitTextStroke:
                    activeFonts.progress.stroke && activeFonts.progress.stroke.widthPx > 0
                      ? `${activeFonts.progress.stroke.widthPx}px ${activeFonts.progress.stroke.color}`
                      : undefined,
                  textShadow:
                    activeFonts.progress.glow && activeFonts.progress.glow.blurPx > 0
                      ? `0 0 ${activeFonts.progress.glow.blurPx}px ${activeFonts.progress.glow.color}, 0 0 ${activeFonts.progress.glow.blurPx * 2}px ${activeFonts.progress.glow.color}`
                      : undefined,
                  textAlign: textAlign as any,
                  width: isBottom ? "100%" : undefined,
                  whiteSpace: isLeftOrRight ? "nowrap" : undefined,
                  ...(isAbsolute && {
                    position: "absolute",
                    top: "0",
                    bottom: "0",
                    display: "flex",
                    alignItems: "center",
                    ...(percentPosition === "left" ? { right: "100%", paddingRight: "0.5rem" } : {}),
                    ...(percentPosition === "right" ? { left: "100%", paddingLeft: "0.5rem" } : {}),
                  }),
                }}
              >
                {allGoalsReached && !isLeftOrRight ? "All Goals Reached!" : `${progress.toFixed(0)}%`}
              </div>
            );

            return (
              <div
                id="progress-section"
                style={{
                  alignItems: align === "left" ? "flex-start" : align === "right" ? "flex-end" : "center",
                  justifyContent: align === "left" ? "flex-start" : align === "right" ? "flex-end" : "center",
                }}
              >
                {/* Absolute positioning layout for left/right text positions */}
                {/* Use absolute positioning only when widget alignment doesn't match text position */}
                {/* (e.g., center widget with left/right text, or left widget with right text, etc.) */}
                {isLeftOrRight ? (
                  <div
                    id="progress-bar-container"
                    style={{
                      position: "relative",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: align === "left" ? "flex-start" : align === "right" ? "flex-end" : "center",
                      width: `${barWidthPercent}%`,
                    }}
                  >
                    {showPercent && percentPosition === "left" && progressText(undefined, true)}
                    <div
                      id="market-cap-progress-bar"
                      style={{
                        backgroundColor: activeColors.progressBarBg,
                        width: "100%",
                        height:
                          progressBarConfig?.thicknessPx !== undefined
                            ? `${pxToRem(progressBarConfig.thicknessPx)}rem`
                            : `${pxToRem(17)}rem`,
                        borderRadius:
                          progressBarConfig?.borderRadiusPx !== undefined
                            ? `${pxToRem(progressBarConfig.borderRadiusPx)}rem`
                            : `${pxToRem(12)}rem`,
                      }}
                    >
                      <div
                        id="market-cap-progress-bar-fill"
                        style={{
                          width: `${progress}%`,
                          backgroundColor: activeColors.progressBarFill,
                          borderRadius:
                            progressBarConfig?.borderRadiusPx !== undefined
                              ? `${pxToRem(progressBarConfig.borderRadiusPx)}rem`
                              : `${pxToRem(12)}rem`,
                        }}
                      />
                    </div>
                    {showPercent && percentPosition === "right" && progressText(undefined, true)}
                  </div>
                ) : (
                  // Flex layout for bottom text positions only
                  <div
                    id="progress-bar-container"
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: align === "left" ? "flex-start" : align === "right" ? "flex-end" : "center",
                      width: `${barWidthPercent}%`,
                    }}
                  >
                    <div
                      id="market-cap-progress-bar"
                      style={{
                        backgroundColor: activeColors.progressBarBg,
                        width: "100%",
                        height:
                          progressBarConfig?.thicknessPx !== undefined
                            ? `${pxToRem(progressBarConfig.thicknessPx)}rem`
                            : `${pxToRem(17)}rem`,
                        borderRadius:
                          progressBarConfig?.borderRadiusPx !== undefined
                            ? `${pxToRem(progressBarConfig.borderRadiusPx)}rem`
                            : `${pxToRem(12)}rem`,
                      }}
                    >
                      <div
                        id="market-cap-progress-bar-fill"
                        style={{
                          width: `${progress}%`,
                          backgroundColor: activeColors.progressBarFill,
                          borderRadius:
                            progressBarConfig?.borderRadiusPx !== undefined
                              ? `${pxToRem(progressBarConfig.borderRadiusPx)}rem`
                              : `${pxToRem(12)}rem`,
                        }}
                      />
                    </div>
                    {showPercent && isBottom && (
                      <>
                        {percentPosition === "bottom-left" && progressText("left")}
                        {percentPosition === "bottom-center" && progressText("center")}
                        {percentPosition === "bottom-right" && progressText("right")}
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })()}
      </div>
    </div>
  );
};
