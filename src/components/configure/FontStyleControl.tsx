import { AVAILABLE_FONTS, FONT_CAPABILITIES } from "../../constants/fonts";
import { FontStyleSettings } from "../../types/font-style";
import { isValidHexColor, normalizeHexColor } from "../../utils/color";
import { NumericInputWithButtons } from "./NumericInputWithButtons";

interface FontStyleControlProps {
  label: string;
  value: FontStyleSettings;
  onChange: (value: FontStyleSettings) => void;
}

export const FontStyleControl = ({ label, value, onChange }: FontStyleControlProps) => {
  const caps =
    value.family && FONT_CAPABILITIES[value.family]
      ? FONT_CAPABILITIES[value.family]
      : { supportsBold: false, supportsItalic: false, availableWeights: undefined };

  // Get available weights for the current font, default to all weights if not specified
  const availableWeights: number[] = caps.availableWeights || [400];

  const updateField = <K extends keyof FontStyleSettings>(field: K, fieldValue: FontStyleSettings[K]) => {
    const updated = { ...value, [field]: fieldValue };

    // When changing font family, auto-clear italic/weight if new font doesn't support them
    if (field === "family" && typeof fieldValue === "string") {
      const newCaps = FONT_CAPABILITIES[fieldValue] ?? { supportsBold: false, supportsItalic: false };
      const newAvailableWeights = newCaps.availableWeights || [400];

      // Clear italic if new font doesn't support it
      if (!newCaps.supportsItalic && updated.italic) {
        updated.italic = false;
      }

      // Adjust weight to match available weights for new font
      if (newAvailableWeights.length === 1) {
        // Font has only one weight - always set it
        updated.weight = newAvailableWeights[0] as FontStyleSettings["weight"];
      } else if (updated.weight) {
        // If current weight isn't available in new font, snap to nearest
        if (!newAvailableWeights.includes(updated.weight)) {
          const nearest = newAvailableWeights.reduce((prev, curr) =>
            Math.abs(curr - updated.weight!) < Math.abs(prev - updated.weight!) ? curr : prev,
          );
          updated.weight = nearest as FontStyleSettings["weight"];
        }
      }
    }

    onChange(updated);
  };

  const toggleStroke = () => {
    if (value.stroke) {
      // Disable stroke
      onChange({ ...value, stroke: undefined });
    } else {
      // Enable stroke with defaults
      onChange({ ...value, stroke: { widthPx: 1, color: "#ffffff" } });
    }
  };

  const updateStroke = (field: "widthPx" | "color", fieldValue: number | string) => {
    if (!value.stroke) return;
    onChange({ ...value, stroke: { ...value.stroke, [field]: fieldValue } });
  };

  const toggleGlow = () => {
    if (value.glow) {
      // Disable glow
      onChange({ ...value, glow: undefined });
    } else {
      // Enable glow with defaults
      onChange({ ...value, glow: { blurPx: 1, color: "#ffffff" } });
    }
  };

  const updateGlow = (field: "blurPx" | "color", fieldValue: number | string) => {
    if (!value.glow) return;
    onChange({ ...value, glow: { ...value.glow, [field]: fieldValue } });
  };

  return (
    <div className="space-y-2">
      <label className="text-sm font-semibold text-white">{label}</label>
      <select
        className="select select-md w-full rounded-lg border border-config-input-border bg-config-input-bg text-white
          hover:border-custom-pink/70 hover:bg-custom-pink/10 focus:border-config-input-border"
        value={value.family}
        onChange={(e) => updateField("family", e.target.value)}
      >
        {AVAILABLE_FONTS.map((f) => (
          <option key={f}>{f}</option>
        ))}
      </select>

      {/* Style toggles */}
      <div className="flex items-center gap-2">
        <div className={`flex-1 ${!caps.supportsItalic ? "cursor-not-allowed" : ""}`}>
          <button
            type="button"
            className={`btn btn-sm w-full rounded-md border text-sm normal-case text-white hover:border-custom-pink/70
              disabled:border-config-input-border disabled:bg-gray-700/50 disabled:text-gray-400 ${
              value.italic && caps.supportsItalic
                  ? "border-custom-pink bg-custom-pink/20 hover:bg-custom-pink/20"
                  : "border-config-input-border bg-config-input-bg hover:bg-custom-pink/10"
              }`}
            aria-pressed={value.italic}
            disabled={!caps.supportsItalic}
            title={caps.supportsItalic ? "Italic" : "Italic not supported for this font"}
            onClick={() => updateField("italic", !value.italic)}
          >
            <em>Italic</em>
          </button>
        </div>
        <div className="flex-1">
          <button
            type="button"
            className={`btn btn-sm w-full rounded-md border normal-case text-white hover:border-custom-pink/70 ${
              value.stroke
                ? "border-custom-pink bg-custom-pink/20 hover:bg-custom-pink/20"
                : "border-config-input-border bg-config-input-bg hover:bg-custom-pink/10"
              }`}
            aria-pressed={!!value.stroke}
            title="Stroke"
            onClick={toggleStroke}
          >
            Stroke
          </button>
        </div>
        <div className="flex-1">
          <button
            type="button"
            className={`btn btn-sm w-full rounded-md border normal-case text-white hover:border-custom-pink/70 ${
              value.glow
                ? "border-custom-pink bg-custom-pink/20 hover:bg-custom-pink/20"
                : "border-config-input-border bg-config-input-bg hover:bg-custom-pink/10"
              }`}
            aria-pressed={!!value.glow}
            title="Glow"
            onClick={toggleGlow}
          >
            Glow ✦
          </button>
        </div>
      </div>

      {/* Size controls */}
      <div className="flex items-center justify-between">
        <span className="ml-1 text-xs text-config-help-text">Size (px):</span>
        <NumericInputWithButtons
          value={value.sizePx ?? 8}
          onChange={(val) => updateField("sizePx", val)}
          min={8}
          max={96}
          placeholder="24"
        />
      </div>

      {/* Weight controls - only show if font has multiple weights */}
      {availableWeights.length > 1 && (
        <div className="flex items-center justify-between">
          <span className="ml-1 text-xs text-config-help-text">Weight:</span>
          <NumericInputWithButtons
            value={value.weight ?? 400}
            onChange={(val) => {
              // Snap to nearest available weight
              const nearest = availableWeights.reduce((prev: number, curr: number) =>
                Math.abs(curr - val) < Math.abs(prev - val) ? curr : prev,
              );
              updateField("weight", nearest as FontStyleSettings["weight"]);
            }}
            min={availableWeights[0]}
            max={availableWeights[availableWeights.length - 1]}
            step={100}
            placeholder="400"
          />
        </div>
      )}

      {value.stroke && (
        <div className="flex items-center justify-between">
          <span className="ml-1 text-xs text-config-help-text">Stroke (px):</span>
          <div className="flex items-center space-x-1">
            <label
              className="mr-1 flex h-6 cursor-pointer items-center overflow-hidden rounded-lg border
                border-config-input-border hover:bg-custom-pink/20"
            >
              <input
                type="color"
                className="h-6 w-6 cursor-pointer"
                value={value.stroke.color}
                onChange={(e) => updateStroke("color", e.target.value)}
              />
              <input
                type="text"
                className="h-6 w-[4.5rem] bg-config-input-bg px-2 text-center font-mono text-xs text-white
                  focus:outline-none"
                value={value.stroke.color.toUpperCase()}
                onChange={(e) => updateStroke("color", e.target.value)}
                onBlur={(e) => {
                  const input = e.target.value.trim();
                  if (isValidHexColor(input)) {
                    updateStroke("color", normalizeHexColor(input));
                  } else {
                    // Revert to current valid color
                    e.target.value = value.stroke!.color.toUpperCase();
                  }
                }}
              />
            </label>
            <NumericInputWithButtons
              value={value.stroke.widthPx}
              onChange={(val) => updateStroke("widthPx", val)}
              min={0}
              max={16}
              placeholder="1"
            />
          </div>
        </div>
      )}

      {value.glow && (
        <div className="flex items-center justify-between">
          <span className="ml-1 text-xs text-config-help-text">Glow (px):</span>
          <div className="flex items-center space-x-1">
            <label
              className="mr-1 flex h-6 cursor-pointer items-center overflow-hidden rounded-lg border
                border-config-input-border hover:bg-custom-pink/20"
            >
              <input
                type="color"
                className="h-6 w-6 cursor-pointer"
                value={value.glow.color}
                onChange={(e) => updateGlow("color", e.target.value)}
              />
              <input
                type="text"
                className="h-6 w-[4.5rem] bg-config-input-bg px-2 text-center font-mono text-xs text-white
                  focus:outline-none"
                value={value.glow.color.toUpperCase()}
                onChange={(e) => updateGlow("color", e.target.value)}
                onBlur={(e) => {
                  const input = e.target.value.trim();
                  if (isValidHexColor(input)) {
                    updateGlow("color", normalizeHexColor(input));
                  } else {
                    // Revert to current valid color
                    e.target.value = value.glow!.color.toUpperCase();
                  }
                }}
              />
            </label>
            <NumericInputWithButtons
              value={value.glow.blurPx}
              onChange={(val) => updateGlow("blurPx", val)}
              min={0}
              max={50}
              placeholder="1"
            />
          </div>
        </div>
      )}
    </div>
  );
};
