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
  userId: string;
  configName: string;
  widgetType: string;
  configData: SavedWidgetConfigData;
  createdAt: string;
  updatedAt: string;
}

export interface SavedWidgetConfigCreate {
  configName: string;
  widgetType?: string;
  configData: SavedWidgetConfigData;
}

export interface SavedWidgetConfigUpdate {
  configName?: string;
  configData?: SavedWidgetConfigData;
}

export interface SavedWidgetConfigListItem {
  id: string;
  configName: string;
  widgetType: string;
  createdAt: string;
  updatedAt: string;
}
