import { FontStyleControl } from "./FontStyleControl";
import { AllFontStyles, FontStyleKey, FontStyleSettings } from "../../types/font-style";
import { ColorOverrides, WidgetConfig } from "../../types/widget-config";
import { MarketCapColorPreset } from "../../constants/color";
import { isValidHexColor, normalizeHexColor } from "../../utils/color";
import { useState } from "react";
import { NumericInputWithButtons } from "./NumericInputWithButtons";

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
  const [widthPercentInput, setWidthPercentInput] = useState(String(widgetConfig.progressBar.widthPercent));

  // Handle alignment change and auto-switch conflicting positions
  const handleAlignmentChange = (newAlignment: WidgetConfig["alignment"]) => {
    let newPercentPosition = widgetConfig.progressBar.percentPosition;

    // If alignment is left and position is left, switch to bottom-left
    if (newAlignment === "left" && newPercentPosition === "left") {
      newPercentPosition = "bottom-left";
    }
    // If alignment is right and position is right, switch to bottom-right
    else if (newAlignment === "right" && newPercentPosition === "right") {
      newPercentPosition = "bottom-right";
    }

    onWidgetConfigChange("alignment", newAlignment);
    if (newPercentPosition !== widgetConfig.progressBar.percentPosition) {
      onWidgetConfigChange("progressBar", {
        ...widgetConfig.progressBar,
        percentPosition: newPercentPosition,
      });
    }
  };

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
        <div className="space-y-4">
          {/* Alignment */}
          <div className="space-y-2">
            <label className="mb-1 block text-sm text-config-help-text">Alignment</label>
            <div className="grid grid-cols-3 gap-2 py-1">
              <button
                aria-pressed={widgetConfig.alignment === "left"}
                className={`btn btn-md rounded-md border text-xs normal-case text-white hover:border-custom-pink/70
                  sm:text-sm ${
                  widgetConfig.alignment === "left"
                      ? "border-custom-pink bg-custom-pink/20 hover:bg-custom-pink/20"
                      : "border-config-input-border bg-config-input-bg hover:bg-custom-pink/10"
                  }`}
                onClick={() => handleAlignmentChange("left")}
              >
                Left
              </button>
              <button
                aria-pressed={widgetConfig.alignment === "center"}
                className={`btn btn-md rounded-md border text-xs normal-case text-white hover:border-custom-pink/70
                  sm:text-sm ${
                  widgetConfig.alignment === "center"
                      ? "border-custom-pink bg-custom-pink/20 hover:bg-custom-pink/20"
                      : "border-config-input-border bg-config-input-bg hover:bg-custom-pink/10"
                  }`}
                onClick={() => handleAlignmentChange("center")}
              >
                Center
              </button>
              <button
                aria-pressed={widgetConfig.alignment === "right"}
                className={`btn btn-md rounded-md border text-xs normal-case text-white hover:border-custom-pink/70
                  sm:text-sm ${
                  widgetConfig.alignment === "right"
                      ? "border-custom-pink bg-custom-pink/20 hover:bg-custom-pink/20"
                      : "border-config-input-border bg-config-input-bg hover:bg-custom-pink/10"
                  }`}
                onClick={() => handleAlignmentChange("right")}
              >
                Right
              </button>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="space-y-3">
            <label className="mb-1 block text-sm text-config-help-text">Progress Bar</label>
            <div className="space-y-3">
              {/* Width slider */}
              <div className="flex items-center">
                <span className="text-xs leading-none text-config-help-text">Width:</span>
                {/* <div className="ml-3 flex items-start space-x-3 sm:ml-[4.4rem]">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    className="range-custom-pink range range-xs hidden w-40 bg-white sm:block"
                    value={widgetConfig.progressBar.widthPercent}
                    onChange={(e) => {
                      const val = Math.max(20, Math.min(100, Number(e.target.value)));
                      setWidthPercentInput(String(val));
                      onWidgetConfigChange("progressBar", {
                        ...widgetConfig.progressBar,
                        widthPercent: val,
                      });
                    }}
                  />
                </div> */}
                <div className="ml-3 flex items-center">
                  <input
                    type="text"
                    className="input input-xs ml-[5.8rem] w-16 rounded-lg border border-config-input-border
                      bg-config-input-bg text-center text-white focus:border-custom-pink/70 focus:bg-custom-pink/10
                      sm:ml-[6.6rem]"
                    value={widthPercentInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      // Always update the input state
                      setWidthPercentInput(val);

                      // Only update config if it's a valid number in range
                      if (val !== "" && !isNaN(Number(val))) {
                        const num = Number(val);
                        if (num >= 20 && num <= 100) {
                          onWidgetConfigChange("progressBar", {
                            ...widgetConfig.progressBar,
                            widthPercent: num,
                          });
                        }
                      }
                    }}
                    onBlur={(e) => {
                      const val = e.target.value;
                      let sanitized: number;

                      if (val === "" || isNaN(Number(val))) {
                        // If empty or invalid, set to minimum
                        sanitized = 20;
                      } else {
                        // Clamp and round to valid range
                        sanitized = Math.max(20, Math.min(100, Math.round(Number(val))));
                      }

                      // Update both input and config with sanitized value
                      setWidthPercentInput(String(sanitized));
                      onWidgetConfigChange("progressBar", {
                        ...widgetConfig.progressBar,
                        widthPercent: sanitized,
                      });
                    }}
                  />
                  <span className="ml-1 text-sm text-white">%</span>
                </div>
              </div>

              {/* Thickness */}
              <div className="flex items-center">
                <span className="text-xs leading-none text-config-help-text">Thickness (px):</span>
                <NumericInputWithButtons
                  value={widgetConfig.progressBar.thicknessPx}
                  onChange={(val) =>
                    onWidgetConfigChange("progressBar", {
                      ...widgetConfig.progressBar,
                      thicknessPx: val,
                    })
                  }
                  min={4}
                  max={40}
                  placeholder="17"
                  className="ml-7 sm:ml-10"
                />
              </div>

              {/* Roundedness */}
              <div className="flex items-center">
                <span className="text-xs leading-none text-config-help-text">Roundedness (px):</span>
                <NumericInputWithButtons
                  value={widgetConfig.progressBar.borderRadiusPx}
                  onChange={(val) =>
                    onWidgetConfigChange("progressBar", {
                      ...widgetConfig.progressBar,
                      borderRadiusPx: val,
                    })
                  }
                  min={0}
                  max={50}
                  placeholder="12"
                  className="ml-2 sm:ml-5"
                />
              </div>

              {/* Percent Position */}
              <div className="space-y-2">
                <label className="text-xs text-config-help-text">Percent Position:</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={widgetConfig.alignment === "left"}
                    className={`btn btn-md rounded-md border text-xs normal-case sm:text-sm ${
                      widgetConfig.alignment === "left"
                        ? "disabled:border-config-input-border disabled:bg-gray-700/50 disabled:text-gray-400"
                        : widgetConfig.progressBar.percentPosition === "left"
                          ? "border-custom-pink bg-custom-pink/20 text-white hover:bg-custom-pink/20"
                          : `border-config-input-border bg-config-input-bg text-white hover:border-custom-pink/70
                            hover:bg-custom-pink/10`
                  
                      }`}
                    onClick={() =>
                      onWidgetConfigChange("progressBar", {
                        ...widgetConfig.progressBar,
                        percentPosition: "left",
                      })
                    }
                  >
                    <span className="hidden sm:inline">←</span> Left
                  </button>
                  <button
                    type="button"
                    className={`btn btn-md rounded-md border text-xs normal-case text-white hover:border-custom-pink/70
                      sm:text-sm ${
                      widgetConfig.progressBar.percentPosition === "none"
                          ? "border-custom-pink bg-custom-pink/20 hover:bg-custom-pink/20"
                          : "border-config-input-border bg-config-input-bg hover:bg-custom-pink/10"
                      }`}
                    onClick={() =>
                      onWidgetConfigChange("progressBar", {
                        ...widgetConfig.progressBar,
                        percentPosition: "none",
                      })
                    }
                  >
                    None
                  </button>
                  <button
                    type="button"
                    disabled={widgetConfig.alignment === "right"}
                    className={`btn btn-md rounded-md border text-xs normal-case sm:text-sm ${
                      widgetConfig.alignment === "right"
                        ? "disabled:border-config-input-border disabled:bg-gray-700/50 disabled:text-gray-400"
                        : widgetConfig.progressBar.percentPosition === "right"
                          ? "border-custom-pink bg-custom-pink/20 text-white hover:bg-custom-pink/20"
                          : `border-config-input-border bg-config-input-bg text-white hover:border-custom-pink/70
                            hover:bg-custom-pink/10`
                  
                      }`}
                    onClick={() =>
                      onWidgetConfigChange("progressBar", {
                        ...widgetConfig.progressBar,
                        percentPosition: "right",
                      })
                    }
                  >
                    Right <span className="hidden sm:inline">→</span>
                  </button>
                  <button
                    type="button"
                    className={`btn btn-md rounded-md border text-xs normal-case text-white hover:border-custom-pink/70
                      sm:text-sm ${
                      widgetConfig.progressBar.percentPosition === "bottom-left"
                          ? "border-custom-pink bg-custom-pink/20 hover:bg-custom-pink/20"
                          : "border-config-input-border bg-config-input-bg hover:bg-custom-pink/10"
                      }`}
                    onClick={() =>
                      onWidgetConfigChange("progressBar", {
                        ...widgetConfig.progressBar,
                        percentPosition: "bottom-left",
                      })
                    }
                  >
                    <span className="hidden sm:inline">↙</span> Bottom Left
                  </button>
                  <button
                    type="button"
                    className={`btn btn-md rounded-md border text-xs normal-case text-white hover:border-custom-pink/70
                      sm:text-sm ${
                      widgetConfig.progressBar.percentPosition === "bottom-center"
                          ? "border-custom-pink bg-custom-pink/20 hover:bg-custom-pink/20"
                          : "border-config-input-border bg-config-input-bg hover:bg-custom-pink/10"
                      }`}
                    onClick={() =>
                      onWidgetConfigChange("progressBar", {
                        ...widgetConfig.progressBar,
                        percentPosition: "bottom-center",
                      })
                    }
                  >
                    <span className="hidden sm:inline">↓</span> Center
                  </button>
                  <button
                    type="button"
                    className={`btn btn-md rounded-md border text-xs normal-case text-white hover:border-custom-pink/70
                      sm:text-sm ${
                      widgetConfig.progressBar.percentPosition === "bottom-right"
                          ? "border-custom-pink bg-custom-pink/20 hover:bg-custom-pink/20"
                          : "border-config-input-border bg-config-input-bg hover:bg-custom-pink/10"
                      }`}
                    onClick={() =>
                      onWidgetConfigChange("progressBar", {
                        ...widgetConfig.progressBar,
                        percentPosition: "bottom-right",
                      })
                    }
                  >
                    Bottom Right <span className="hidden sm:inline">↘</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Spacing */}
          <div className="space-y-3">
            <label className="mb-1 block text-sm text-config-help-text">Spacing</label>
            <div className="space-y-3">
              {/* Market Cap to Goals */}
              <div className="flex items-center">
                <span className="text-xs leading-none text-config-help-text">Market Cap → Goals (px):</span>
                <NumericInputWithButtons
                  value={widgetConfig.spacing.marketCapToGoalsPx}
                  onChange={(val) =>
                    onWidgetConfigChange("spacing", {
                      ...widgetConfig.spacing,
                      marketCapToGoalsPx: val,
                    })
                  }
                  min={0}
                  max={200}
                  placeholder="0"
                  className="ml-4"
                />
              </div>

              {/* Goals to Progress */}
              <div className="flex items-center">
                <span className="text-xs leading-none text-config-help-text">Goals → Progress (px):</span>
                <NumericInputWithButtons
                  value={widgetConfig.spacing.goalsToProgressPx}
                  onChange={(val) =>
                    onWidgetConfigChange("spacing", {
                      ...widgetConfig.spacing,
                      goalsToProgressPx: val,
                    })
                  }
                  min={0}
                  max={200}
                  placeholder="0"
                  className="ml-8"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
