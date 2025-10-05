export interface ColorOverrides {
  marketCapText: string;
  goalText: string;
  goalReachedText: string;
  progressBarFill: string;
  progressPercentText: string;
  progressBarBg: string;
}

export const PROGRESS_PERCENT_POSITIONS = [
  "left",
  "bottom-left",
  "bottom-center",
  "bottom-right",
  "right",
  "none",
] as const;

export type ProgressPercentPosition = (typeof PROGRESS_PERCENT_POSITIONS)[number];

export interface ProgressBarConfig {
  widthPercent: number;
  thicknessPx: number;
  borderRadiusPx: number;
  percentPosition: ProgressPercentPosition;
}

export interface SpacingConfig {
  marketCapToGoalsPx: number;
  goalsToProgressPx: number;
}

export type Alignment = "left" | "center" | "right";

export interface WidgetConfig {
  alignment: Alignment;
  progressBar: ProgressBarConfig;
  spacing: SpacingConfig;
  addBackgroundOpacity: boolean;
}
