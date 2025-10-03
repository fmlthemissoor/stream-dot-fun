export interface ColorOverrides {
  marketCapText: string;
  goalText: string;
  goalReachedText: string;
  progressBarFill: string;
  progressPercentText: string;
  progressBarBg: string;
}

export type Alignment = "left" | "center" | "right";

export interface WidgetConfig {
  alignment: Alignment;
  progressBarWidthPercent: number;
  addBackgroundOpacity: boolean;
}
