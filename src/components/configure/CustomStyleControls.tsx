import { FontStyleControl } from "./FontStyleControl";
import { AllFontStyles, FontStyleKey, FontStyleSettings } from "../../types/font-style";
import { ColorOverrides, WidgetConfig } from "../../types/widget-config";
import { MarketCapColorPreset } from "../../constants/color";

interface CustomStyleControlsProps {
  fontStyles: AllFontStyles;
  onFontStyleChange: (key: FontStyleKey, value: FontStyleSettings) => void;
  colorOverrides: Partial<ColorOverrides>;
  onColorOverridesChange: <K extends keyof ColorOverrides>(field: K, value: ColorOverrides[K]) => void;
  widgetConfig: WidgetConfig;
  onWidgetConfigChange: <K extends keyof WidgetConfig>(field: K, value: WidgetConfig[K]) => void;
  selectedPreset: MarketCapColorPreset;
}

export const CustomStyleControls = ({
  fontStyles,
  onFontStyleChange,
  colorOverrides,
  onColorOverridesChange,
  widgetConfig,
  onWidgetConfigChange,
  selectedPreset,
}: CustomStyleControlsProps) => {
  return (
    <div className="mt-2 space-y-8">
      {/* Typography */}
      <div>
        <h3 className="mb-3 text-lg font-semibold text-white">Typography</h3>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <FontStyleControl
            label="Main market cap font"
            value={fontStyles.marketCap}
            onChange={(value) => onFontStyleChange("marketCap", value)}
          />

          <FontStyleControl
            label="Goals font"
            value={fontStyles.goals}
            onChange={(value) => onFontStyleChange("goals", value)}
          />

          <FontStyleControl
            label="Progress % font"
            value={fontStyles.progress}
            onChange={(value) => onFontStyleChange("progress", value)}
          />
        </div>
      </div>

      {/* Colors */}
      <div>
        <h3 className="mb-3 text-lg font-semibold text-white">Colors</h3>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="space-y-2">
            <label className="text-xs text-config-help-text">Main market cap text</label>
            <input
              type="color"
              className="h-8 w-full rounded-lg border border-config-input-border bg-config-input-bg p-0"
              value={colorOverrides.marketCapText || selectedPreset.marketCapText}
              onChange={(e) => onColorOverridesChange("marketCapText", e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs text-config-help-text">Goal (not achieved)</label>
            <input
              type="color"
              className="h-8 w-full rounded-lg border border-config-input-border bg-config-input-bg p-0"
              value={colorOverrides.goalText || selectedPreset.goalText}
              onChange={(e) => onColorOverridesChange("goalText", e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs text-config-help-text">Goal (achieved)</label>
            <input
              type="color"
              className="h-8 w-full rounded-lg border border-config-input-border bg-config-input-bg p-0"
              value={colorOverrides.goalReachedText || selectedPreset.goalReachedText}
              onChange={(e) => onColorOverridesChange("goalReachedText", e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs text-config-help-text">Progress bar fill</label>
            <input
              type="color"
              className="h-8 w-full rounded-lg border border-config-input-border bg-config-input-bg p-0"
              value={colorOverrides.progressBarFill || selectedPreset.progressBarFill}
              onChange={(e) => onColorOverridesChange("progressBarFill", e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs text-config-help-text">Progress % text</label>
            <input
              type="color"
              className="h-8 w-full rounded-lg border border-config-input-border bg-config-input-bg p-0"
              value={colorOverrides.progressPercentText || selectedPreset.progressPercentText}
              onChange={(e) => onColorOverridesChange("progressPercentText", e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs text-config-help-text">Progress bar background</label>
            <input
              type="color"
              className="h-8 w-full rounded-lg border border-config-input-border bg-config-input-bg p-0"
              value={colorOverrides.progressBarBg || "#e5e7eb"}
              onChange={(e) => onColorOverridesChange("progressBarBg", e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Design */}
      <div>
        <h3 className="mb-3 text-lg font-semibold text-white">Design</h3>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <label className="mb-1 block text-xs text-config-help-text">Alignment</label>
            <div className="py-1">
              <button
                aria-pressed={widgetConfig.alignment === "left"}
                className={`btn btn-sm w-20 rounded-md border normal-case text-white hover:border-custom-pink/70 ${
                  widgetConfig.alignment === "left"
                    ? "border-custom-pink bg-custom-pink/20 hover:bg-custom-pink/20"
                    : "border-config-input-border bg-config-input-bg hover:bg-custom-pink/10"
                  }`}
                onClick={() => onWidgetConfigChange("alignment", "left")}
              >
                Left
              </button>
              <button
                aria-pressed={widgetConfig.alignment === "center"}
                className={`btn btn-sm ml-1 w-20 rounded-md border normal-case text-white hover:border-custom-pink/70 ${
                  widgetConfig.alignment === "center"
                    ? "border-custom-pink bg-custom-pink/20 hover:bg-custom-pink/20"
                    : "border-config-input-border bg-config-input-bg hover:bg-custom-pink/10"
                  }`}
                onClick={() => onWidgetConfigChange("alignment", "center")}
              >
                Center
              </button>
              <button
                aria-pressed={widgetConfig.alignment === "right"}
                className={`btn btn-sm ml-1 w-20 rounded-md border normal-case text-white hover:border-custom-pink/70 ${
                  widgetConfig.alignment === "right"
                    ? "border-custom-pink bg-custom-pink/20 hover:bg-custom-pink/20"
                    : "border-config-input-border bg-config-input-bg hover:bg-custom-pink/10"
                  }`}
                onClick={() => onWidgetConfigChange("alignment", "right")}
              >
                Right
              </button>
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-xs text-config-help-text">Progress bar width</label>
            <div className="flex items-center space-x-3">
              <input
                type="range"
                min={20}
                max={100}
                step={1}
                className="range-custom-pink range w-full"
                value={widgetConfig.progressBarWidthPercent}
                onChange={(e) => onWidgetConfigChange("progressBarWidthPercent", Number(e.target.value))}
              />
              <span className="w-10 text-right text-xs text-white">{widgetConfig.progressBarWidthPercent}%</span>
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-xs text-config-help-text">Background opacity</label>
            <div className="form-control">
              <label className="flex cursor-pointer items-center space-x-2">
                <input
                  type="checkbox"
                  className="checkbox-custom-pink checkbox checkbox-sm border border-config-input-border"
                  checked={widgetConfig.addBackgroundOpacity}
                  onChange={(e) => onWidgetConfigChange("addBackgroundOpacity", e.target.checked)}
                />
                <span className="text-xs text-white">Add background opacity</span>
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
