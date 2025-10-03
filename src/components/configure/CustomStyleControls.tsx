import { FontStyleControl } from "./FontStyleControl";
import { AllFontStyles, FontStyleKey, FontStyleSettings } from "../../types/font-style";
import { ColorOverrides, WidgetConfig } from "../../types/widget-config";
import { MarketCapColorPreset } from "../../constants/color";
import { isValidHexColor, normalizeHexColor } from "../../utils/color";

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
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3 2xl:grid-cols-1">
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
            <label className="block text-sm text-config-help-text">Main market cap text</label>
            <label
              className="flex h-8 cursor-pointer items-center overflow-hidden rounded-lg border
                border-config-input-border hover:bg-custom-pink/20"
            >
              <input
                type="color"
                className="h-8 w-[50%] cursor-pointer"
                value={colorOverrides.marketCapText || selectedPreset.marketCapText}
                onChange={(e) => onColorOverridesChange("marketCapText", e.target.value)}
              />
              <input
                type="text"
                className="h-8 flex-1 bg-config-input-bg px-2 text-center font-mono text-xs text-white
                  focus:outline-none"
                value={(colorOverrides.marketCapText || selectedPreset.marketCapText).toUpperCase()}
                onChange={(e) => onColorOverridesChange("marketCapText", e.target.value)}
                onBlur={(e) => {
                  const input = e.target.value.trim();
                  if (isValidHexColor(input)) {
                    onColorOverridesChange("marketCapText", normalizeHexColor(input));
                  } else {
                    e.target.value = (colorOverrides.marketCapText || selectedPreset.marketCapText).toUpperCase();
                  }
                }}
              />
            </label>
          </div>
          <div className="space-y-2">
            <label className="block text-sm text-config-help-text">Goal (not achieved)</label>
            <label
              className="flex h-8 cursor-pointer items-center overflow-hidden rounded-lg border
                border-config-input-border hover:bg-custom-pink/20"
            >
              <input
                type="color"
                className="h-8 w-[50%] cursor-pointer"
                value={colorOverrides.goalText || selectedPreset.goalText}
                onChange={(e) => onColorOverridesChange("goalText", e.target.value)}
              />
              <input
                type="text"
                className="h-8 flex-1 bg-config-input-bg px-2 text-center font-mono text-xs text-white
                  focus:outline-none"
                value={(colorOverrides.goalText || selectedPreset.goalText).toUpperCase()}
                onChange={(e) => onColorOverridesChange("goalText", e.target.value)}
                onBlur={(e) => {
                  const input = e.target.value.trim();
                  if (isValidHexColor(input)) {
                    onColorOverridesChange("goalText", normalizeHexColor(input));
                  } else {
                    e.target.value = (colorOverrides.goalText || selectedPreset.goalText).toUpperCase();
                  }
                }}
              />
            </label>
          </div>
          <div className="space-y-2">
            <label className="block text-sm text-config-help-text">Goal (achieved)</label>
            <label
              className="flex h-8 cursor-pointer items-center overflow-hidden rounded-lg border
                border-config-input-border hover:bg-custom-pink/20"
            >
              <input
                type="color"
                className="h-8 w-[50%] cursor-pointer"
                value={colorOverrides.goalReachedText || selectedPreset.goalReachedText}
                onChange={(e) => onColorOverridesChange("goalReachedText", e.target.value)}
              />
              <input
                type="text"
                className="h-8 flex-1 bg-config-input-bg px-2 text-center font-mono text-xs text-white
                  focus:outline-none"
                value={(colorOverrides.goalReachedText || selectedPreset.goalReachedText).toUpperCase()}
                onChange={(e) => onColorOverridesChange("goalReachedText", e.target.value)}
                onBlur={(e) => {
                  const input = e.target.value.trim();
                  if (isValidHexColor(input)) {
                    onColorOverridesChange("goalReachedText", normalizeHexColor(input));
                  } else {
                    e.target.value = (colorOverrides.goalReachedText || selectedPreset.goalReachedText).toUpperCase();
                  }
                }}
              />
            </label>
          </div>
          <div className="space-y-2">
            <label className="block text-sm text-config-help-text">Progress bar fill</label>
            <label
              className="flex h-8 cursor-pointer items-center overflow-hidden rounded-lg border
                border-config-input-border hover:bg-custom-pink/20"
            >
              <input
                type="color"
                className="h-8 w-[50%] cursor-pointer"
                value={colorOverrides.progressBarFill || selectedPreset.progressBarFill}
                onChange={(e) => onColorOverridesChange("progressBarFill", e.target.value)}
              />
              <input
                type="text"
                className="h-8 flex-1 bg-config-input-bg px-2 text-center font-mono text-xs text-white
                  focus:outline-none"
                value={(colorOverrides.progressBarFill || selectedPreset.progressBarFill).toUpperCase()}
                onChange={(e) => onColorOverridesChange("progressBarFill", e.target.value)}
                onBlur={(e) => {
                  const input = e.target.value.trim();
                  if (isValidHexColor(input)) {
                    onColorOverridesChange("progressBarFill", normalizeHexColor(input));
                  } else {
                    e.target.value = (colorOverrides.progressBarFill || selectedPreset.progressBarFill).toUpperCase();
                  }
                }}
              />
            </label>
          </div>
          <div className="space-y-2">
            <label className="block text-sm text-config-help-text">Progress % text</label>
            <label
              className="flex h-8 cursor-pointer items-center overflow-hidden rounded-lg border
                border-config-input-border hover:bg-custom-pink/20"
            >
              <input
                type="color"
                className="h-8 w-[50%] cursor-pointer"
                value={colorOverrides.progressPercentText || selectedPreset.progressPercentText}
                onChange={(e) => onColorOverridesChange("progressPercentText", e.target.value)}
              />
              <input
                type="text"
                className="h-8 flex-1 bg-config-input-bg px-2 text-center font-mono text-xs text-white
                  focus:outline-none"
                value={(colorOverrides.progressPercentText || selectedPreset.progressPercentText).toUpperCase()}
                onChange={(e) => onColorOverridesChange("progressPercentText", e.target.value)}
                onBlur={(e) => {
                  const input = e.target.value.trim();
                  if (isValidHexColor(input)) {
                    onColorOverridesChange("progressPercentText", normalizeHexColor(input));
                  } else {
                    e.target.value = (
                      colorOverrides.progressPercentText || selectedPreset.progressPercentText
                    ).toUpperCase();
                  }
                }}
              />
            </label>
          </div>
          <div className="space-y-2">
            <label className="block text-sm text-config-help-text">Progress bar background</label>
            <label
              className="flex h-8 cursor-pointer items-center overflow-hidden rounded-lg border
                border-config-input-border hover:bg-custom-pink/20"
            >
              <input
                type="color"
                className="h-8 w-[50%] cursor-pointer"
                value={colorOverrides.progressBarBg || "#e5e7eb"}
                onChange={(e) => onColorOverridesChange("progressBarBg", e.target.value)}
              />
              <input
                type="text"
                className="h-8 flex-1 bg-config-input-bg px-2 text-center font-mono text-xs text-white
                  focus:outline-none"
                value={(colorOverrides.progressBarBg || "#e5e7eb").toUpperCase()}
                onChange={(e) => onColorOverridesChange("progressBarBg", e.target.value)}
                onBlur={(e) => {
                  const input = e.target.value.trim();
                  if (isValidHexColor(input)) {
                    onColorOverridesChange("progressBarBg", normalizeHexColor(input));
                  } else {
                    e.target.value = (colorOverrides.progressBarBg || "#e5e7eb").toUpperCase();
                  }
                }}
              />
            </label>
          </div>
        </div>
      </div>

      {/* Design */}
      <div>
        <h3 className="mb-3 text-lg font-semibold text-white">Design</h3>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <label className="mb-1 block text-sm text-config-help-text">Alignment</label>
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
            <label className="text-sm text-config-help-text">Progress bar width</label>
            <div className="flex items-start space-x-3">
              <span className="w-10 text-sm leading-none text-white">{widgetConfig.progressBarWidthPercent}%</span>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                className="range-custom-pink range range-xs w-full bg-white"
                value={widgetConfig.progressBarWidthPercent}
                onChange={(e) =>
                  onWidgetConfigChange("progressBarWidthPercent", Math.max(20, Math.min(100, Number(e.target.value))))
                }
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
