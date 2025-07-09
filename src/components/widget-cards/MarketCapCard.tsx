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
}

export const MarketCapCard = ({ marketCap, goals, colorPreset, applyBackgroundOpacity }: MarketCapCardProps) => {
  const preset = marketCapColorPresets[colorPreset];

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
      <div id="market-cap-widget-container">
        {applyBackgroundOpacity && <div id="widgetBackgroundOpacityOverlay" />}

        <div id="market-cap-display" style={{ color: preset.marketCapText }}>
          Market Cap: ${marketCap > 0 ? formatCurrency(marketCap) : "Loading..."}
        </div>

        {goals.length > 0 && (
          <div id="goals-list">
            {goals.map((goal) => (
              <div
                key={goal.value}
                className={`goal-item ${goal.reached ? "goal-reached" : ""}`}
                style={{
                  color: goal.reached ? preset.goalReachedText : preset.goalText,
                }}
              >
                ${formatCurrency(goal.value)} - {goal.text}
              </div>
            ))}
          </div>
        )}

        {goals.length > 0 && (
          <div id="progress-section">
            <div id="market-cap-progress-bar">
              <div
                id="market-cap-progress-bar-fill"
                style={{ width: `${progress}%`, backgroundColor: preset.progressBarFill }}
              />
            </div>
            <div id="progress-text" style={{ color: preset.progressPercentText }}>
              {allGoalsReached ? "All Goals Reached!" : `${progress.toFixed(0)}%`}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
