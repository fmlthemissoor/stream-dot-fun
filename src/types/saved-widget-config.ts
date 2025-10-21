import { AllFontStyles } from "./font-style";
import { Alignment, ColorOverrides, WidgetConfig } from "./widget-config";

export interface MarketCapGoalInput {
  value: string;
  text: string;
}

export interface SavedWidgetConfigData {
  tokenAddress: string;
  goals: MarketCapGoalInput[];
  styleMode: "presets" | "custom";
  selectedPresetId: string;
  alignment?: Alignment;
  colorOverrides?: Partial<ColorOverrides>;
  fontStyles?: AllFontStyles;
  widgetConfig?: WidgetConfig;
  addBackgroundOpacity: boolean;
}

export interface SavedWidgetConfig {
  id: string;
  configName: string;
  widgetType: string;
  configVersion: number;
  configData: SavedWidgetConfigData;
  updatedAt: string;
}

export interface SavedWidgetConfigCreate {
  configName: string;
  widgetType?: string;
  configVersion?: number; // Defaults to 1 if not specified
  configData: SavedWidgetConfigData;
}

export interface SavedWidgetConfigUpdate {
  configName?: string;
  configVersion?: number;
  configData?: SavedWidgetConfigData;
}

export interface SavedWidgetConfigListItem {
  id: string;
  configName: string;
  widgetType: string;
  updatedAt: string;
}
