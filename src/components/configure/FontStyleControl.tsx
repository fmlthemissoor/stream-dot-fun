import { AVAILABLE_FONTS, FONT_CAPABILITIES } from "../../constants/fonts";
import { FontStyleSettings } from "../../types/font-style";

interface FontStyleControlProps {
  label: string;
  value: FontStyleSettings;
  onChange: (value: FontStyleSettings) => void;
}

export const FontStyleControl = ({ label, value, onChange }: FontStyleControlProps) => {
  const caps = value.family
    ? (FONT_CAPABILITIES[value.family] ?? { supportsBold: false, supportsItalic: false })
    : { supportsBold: false, supportsItalic: false };

  const updateField = <K extends keyof FontStyleSettings>(field: K, fieldValue: FontStyleSettings[K]) => {
    onChange({ ...value, [field]: fieldValue });
  };

  const updateStroke = <K extends keyof FontStyleSettings["stroke"]>(
    field: K,
    fieldValue: FontStyleSettings["stroke"][K],
  ) => {
    onChange({ ...value, stroke: { ...value.stroke, [field]: fieldValue } });
  };

  const updateGlow = <K extends keyof FontStyleSettings["glow"]>(
    field: K,
    fieldValue: FontStyleSettings["glow"][K],
  ) => {
    onChange({ ...value, glow: { ...value.glow, [field]: fieldValue } });
  };

  return (
    <div className="space-y-2">
      <label className="text-xs text-config-help-text">{label}</label>
      <select
        className="select select-xs w-full rounded-lg border border-config-input-border bg-config-input-bg text-white"
        value={value.family}
        onChange={(e) => updateField("family", e.target.value)}
      >
        {AVAILABLE_FONTS.map((f) => (
          <option key={f}>{f}</option>
        ))}
      </select>

      {/* Size controls */}
      <div className="flex items-center space-x-1">
        <span className="w-[3.7rem] text-xs text-config-help-text">Size:</span>
        <button
          type="button"
          className="btn btn-ghost btn-xs h-6 min-h-6 w-6 rounded-lg border border-config-input-border text-white/80
            hover:text-white"
          onClick={() => updateField("size", value.size === "" ? 8 : Math.max(8, Number(value.size) - 1))}
          aria-label="Decrease size"
        >
          -
        </button>
        <input
          type="number"
          className="input input-xs w-16 rounded-lg border border-config-input-border bg-config-input-bg text-center
            text-white"
          placeholder="px"
          min={8}
          max={96}
          value={value.size}
          onChange={(e) => updateField("size", e.target.value === "" ? "" : Number(e.target.value))}
        />
        <button
          type="button"
          className="btn btn-ghost btn-xs h-6 min-h-6 w-6 rounded-lg border border-config-input-border text-white/80
            hover:text-white"
          onClick={() => updateField("size", value.size === "" ? 9 : Math.min(96, Number(value.size) + 1))}
          aria-label="Increase size"
        >
          +
        </button>
      </div>

      {/* Weight controls */}
      <div className="flex items-center space-x-1">
        <span className="w-[3.7rem] text-xs text-config-help-text">Weight:</span>
        <button
          type="button"
          className="btn btn-ghost btn-xs h-6 min-h-6 w-6 rounded-lg border border-config-input-border text-white/80
            hover:text-white"
          onClick={() =>
            updateField("weight", Math.max(100, (value.weight || 400) - 100) as FontStyleSettings["weight"])
          }
          aria-label="Decrease weight"
        >
          -
        </button>
        <input
          type="number"
          className="input input-xs w-16 rounded-lg border border-config-input-border bg-config-input-bg text-center
            text-white"
          placeholder="400"
          min={100}
          max={900}
          step={100}
          value={value.weight}
          onChange={(e) => {
            const val = e.target.value === "" ? undefined : Number(e.target.value);
            if (val === undefined || (val >= 100 && val <= 900 && val % 100 === 0)) {
              updateField("weight", val as FontStyleSettings["weight"]);
            }
          }}
        />
        <button
          type="button"
          className="btn btn-ghost btn-xs h-6 min-h-6 w-6 rounded-lg border border-config-input-border text-white/80
            hover:text-white"
          onClick={() =>
            updateField("weight", Math.min(900, (value.weight || 400) + 100) as FontStyleSettings["weight"])
          }
          aria-label="Increase weight"
        >
          +
        </button>
      </div>

      {/* Style toggles */}
      <div className="flex items-center gap-2">
        <div className={`flex-1 ${!caps.supportsItalic ? "cursor-not-allowed" : ""}`}>
          <button
            type="button"
            className={`btn btn-xs w-full rounded-md border normal-case text-white hover:border-custom-pink/70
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
            <em>I</em>
          </button>
        </div>
        <div className="flex-1">
          <button
            type="button"
            className={`btn btn-xs w-full rounded-md border normal-case text-white hover:border-custom-pink/70 ${
              value.stroke.enabled
                ? "border-custom-pink bg-custom-pink/20 hover:bg-custom-pink/20"
                : "border-config-input-border bg-config-input-bg hover:bg-custom-pink/10"
              }`}
            aria-pressed={value.stroke.enabled}
            title="Stroke"
            onClick={() => updateStroke("enabled", !value.stroke.enabled)}
          >
            A
          </button>
        </div>
        <div className="flex-1">
          <button
            type="button"
            className={`btn btn-xs w-full rounded-md border normal-case text-white hover:border-custom-pink/70 ${
              value.glow.enabled
                ? "border-custom-pink bg-custom-pink/20 hover:bg-custom-pink/20"
                : "border-config-input-border bg-config-input-bg hover:bg-custom-pink/10"
              }`}
            aria-pressed={value.glow.enabled}
            title="Glow"
            onClick={() => updateGlow("enabled", !value.glow.enabled)}
          >
            ✦
          </button>
        </div>
      </div>

      {value.stroke.enabled && (
        <div className="flex items-center space-x-1">
          <button
            type="button"
            className="btn btn-ghost btn-xs h-6 min-h-6 w-6 rounded-md text-white/80 hover:text-white"
            onClick={() =>
              updateStroke("width", value.stroke.width === "" ? 0 : Math.max(0, Number(value.stroke.width) - 1))
            }
            aria-label="Decrease stroke"
          >
            -
          </button>
          <input
            type="number"
            className="input input-xs w-16 rounded-lg border border-config-input-border bg-config-input-bg text-white"
            placeholder="Stroke"
            min={0}
            max={16}
            value={value.stroke.width}
            onChange={(e) => updateStroke("width", e.target.value === "" ? "" : Number(e.target.value))}
          />
          <button
            type="button"
            className="btn btn-ghost btn-xs h-6 min-h-6 w-6 rounded-md text-white/80 hover:text-white"
            onClick={() =>
              updateStroke("width", value.stroke.width === "" ? 1 : Math.min(16, Number(value.stroke.width) + 1))
            }
            aria-label="Increase stroke"
          >
            +
          </button>
          <input
            type="color"
            className="h-6 w-8 rounded"
            value={value.stroke.color}
            onChange={(e) => updateStroke("color", e.target.value)}
          />
        </div>
      )}

      {value.glow.enabled && (
        <div className="mt-1 flex items-center space-x-1">
          <button
            type="button"
            className="btn btn-ghost btn-xs h-6 min-h-6 w-6 rounded-md text-white/80 hover:text-white"
            onClick={() => updateGlow("blur", value.glow.blur === "" ? 0 : Math.max(0, Number(value.glow.blur) - 1))}
            aria-label="Decrease glow"
          >
            -
          </button>
          <input
            type="number"
            className="input input-xs w-16 rounded-lg border border-config-input-border bg-config-input-bg text-white"
            placeholder="Glow"
            min={0}
            max={50}
            value={value.glow.blur}
            onChange={(e) => updateGlow("blur", e.target.value === "" ? "" : Number(e.target.value))}
          />
          <button
            type="button"
            className="btn btn-ghost btn-xs h-6 min-h-6 w-6 rounded-md text-white/80 hover:text-white"
            onClick={() => updateGlow("blur", value.glow.blur === "" ? 1 : Math.min(50, Number(value.glow.blur) + 1))}
            aria-label="Increase glow"
          >
            +
          </button>
          <input
            type="color"
            className="h-6 w-8 rounded"
            value={value.glow.color}
            onChange={(e) => updateGlow("color", e.target.value)}
          />
        </div>
      )}
    </div>
  );
};
