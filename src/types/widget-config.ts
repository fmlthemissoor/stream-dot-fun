export interface ColorOverrides {
  marketCapText: string;
  goalText: string;
  goalReachedText: string;
  progressBarFill: string;
  progressPercentText: string;
  progressBarBg: string;
}

export interface WidgetConfig {
  alignment: "left" | "center" | "right";
  progressBarWidthPercent: number;
  addBackgroundOpacity: boolean;
}
