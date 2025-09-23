import { useEffect, useMemo, useState } from "react";
import { FaCheck, FaShieldAlt } from "react-icons/fa";
import { ChatPreview } from "../../components/configure/ChatPreview";
import { PreviewCard } from "../../components/configure/PreviewCard";
import { WidgetUrlSection } from "../../components/configure/WidgetUrlSection";

type StylePresetId = "pump-fun" | "classic";

const stylePresets: { id: StylePresetId; name: string }[] = [
  { id: "pump-fun", name: "Pump Fun" },
  { id: "classic", name: "Classic" },
];

// Preset blacklist words for quick anti-spam configuration
const ANTI_SPAM_PRESET_WORDS = [
  "fake",
  "tg",
  "dot",
  "pump",
  "tool",
  "bio",
  "biography",
  "@rugdbs",
  "ad",
  "indian",
  "fud",
  "cabal",
];

const getButtonStyle = (presetId: StylePresetId, selectedStyle: StylePresetId) => {
  return presetId === selectedStyle
    ? "border-custom-pink bg-custom-pink/20 hover:bg-custom-pink/20"
    : "border-config-input-border hover:bg-custom-pink/10";
};

export const Chat = () => {
  const [tokenAddress, setTokenAddress] = useState("");
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [minTokenAmount, setMinTokenAmount] = useState("0");
  const [selectedStyle, setSelectedStyle] = useState<StylePresetId>("pump-fun");
  const [removeAvatars, setRemoveAvatars] = useState(false);
  const [dimensions, setDimensions] = useState({ width: "", height: "" });
  const [blacklist, setBlacklist] = useState<string[]>([]);
  const [blacklistInput, setBlacklistInput] = useState("");

  const [generatedUrl, setGeneratedUrl] = useState("Complete the configuration to generate the widget link.");
  const [copyButtonText, setCopyButtonText] = useState("📋 Copy");

  const validationErrors = useMemo(() => {
    const errors: Record<string, string> = {};
    const width = Number(dimensions.width);
    const height = Number(dimensions.height);

    if (dimensions.width.trim() && (isNaN(width) || width < 200)) {
      errors.width = "Min width is 200px.";
    }
    if (dimensions.height.trim() && (isNaN(height) || height < 100)) {
      errors.height = "Min height is 100px.";
    }
    return errors;
  }, [dimensions]);

  useEffect(() => {
    const isValid = Object.keys(validationErrors).length === 0;
    if (!tokenAddress.trim()) {
      setGeneratedUrl("Enter the token address to generate the widget link.");
      return;
    }
    if (!isValid) {
      setGeneratedUrl(Object.values(validationErrors)[0] || "Please fix input errors.");
      return;
    }

    const baseUrl = "https://www.streamdotfun.com/widget/chat";
    const params = new URLSearchParams();
    params.set("token", tokenAddress);
    params.set("ttsEnabled", ttsEnabled.toString());
    params.set("minTokenAmount", minTokenAmount);
    params.set("style", selectedStyle);
    if (removeAvatars) params.set("removeAvatars", "true");
    if (dimensions.width.trim()) params.set("width", dimensions.width.trim());
    if (dimensions.height.trim()) params.set("height", dimensions.height.trim());
    if (blacklist.length > 0) params.set("blacklist", blacklist.join(","));

    setGeneratedUrl(`${baseUrl}?${params.toString()}`);
  }, [tokenAddress, ttsEnabled, minTokenAmount, selectedStyle, removeAvatars, dimensions, blacklist, validationErrors]);

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(generatedUrl);
      setCopyButtonText("✅ Copied!");
      setTimeout(() => setCopyButtonText("📋 Copy"), 2000);
    } catch (err) {
      console.error("Failed to copy: ", err);
      setCopyButtonText("Error");
    }
  };

  const addWordsToBlacklist = (text: string) => {
    const words = text
      .split(/[\s,]+/)
      .filter((w) => w.length > 0)
      .map((w) => w.toLowerCase());
    if (words.length > 0) {
      setBlacklist((prev) => [...new Set([...prev, ...words])]);
    }
    setBlacklistInput("");
  };

  const handleBlacklistKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "," || e.key === " " || e.key === "Enter") {
      e.preventDefault();
      addWordsToBlacklist(blacklistInput);
    }
  };

  const removeBlacklistWord = (wordToRemove: string) => {
    setBlacklist(blacklist.filter((word) => word !== wordToRemove));
  };

  const isAntiSpamPresetApplied = ANTI_SPAM_PRESET_WORDS.every((w) => blacklist.includes(w));

  const toggleAntiSpamPreset = () => {
    if (isAntiSpamPresetApplied) {
      setBlacklist((prev) => prev.filter((w) => !ANTI_SPAM_PRESET_WORDS.includes(w)));
    } else {
      // Use the same flow as manual input to ensure identical behavior
      addWordsToBlacklist(ANTI_SPAM_PRESET_WORDS.join(","));
    }
  };

  const presetButtonClasses = [
    "btn btn-xs rounded-md border text-white",
    "bg-config-input-bg",
    // keep it subtle: no glow, no ring, minimal hover
    isAntiSpamPresetApplied ? "border-custom-pink/70 bg-custom-pink/10" : "border-config-input-border",
    "text-xs",
  ].join(" ");

  return (
    <div
      className="container mx-auto mb-24 flex max-w-7xl flex-col items-center p-4 pt-8 lg:p-8 lg:pt-12 2xl:grid
        2xl:grid-cols-5 2xl:items-start 2xl:gap-x-10"
    >
      <div className="order-1 mt-6 flex w-full max-w-2xl flex-col gap-8 2xl:col-span-2 2xl:mt-0 2xl:max-w-none">
        <div
          className="form-section w-full space-y-8 rounded-xl border border-config-form-border bg-config-form-bg p-6
            shadow-xl lg:p-8"
        >
          <h1 className="text-center text-3xl font-bold text-white">Chat Widget Configuration</h1>

          <div>
            <h2 className="mb-4 text-xl font-semibold text-white">1. Enter Token's CA</h2>
            <div className="form-control w-full">
              <input
                type="text"
                placeholder="e.g., 9hAv86Yo..."
                className="input w-full rounded-lg border border-config-input-border bg-config-input-bg text-white
                  placeholder-config-placeholder-text focus:border-custom-pink focus:outline-none"
                value={tokenAddress}
                onChange={(e) => setTokenAddress(e.target.value)}
              />
            </div>
          </div>

          <div>
            <div>
              <h2 className="mb-4 text-xl font-semibold text-white">2. TTS Configuration</h2>
              <div className="form-control">
                <label className="flex cursor-pointer items-center space-x-2">
                  <input
                    type="checkbox"
                    className="checkbox-custom-pink checkbox checkbox-sm border border-config-input-border"
                    checked={ttsEnabled}
                    onChange={(e) => setTtsEnabled(e.target.checked)}
                  />
                  <span className="text-sm text-white">Enable Text-to-Speech</span>
                </label>
              </div>
              {ttsEnabled && (
                <div className="form-control mt-4 w-full">
                  <label className="label">
                    <span className="label-text text-white">Minimum Token Amount for TTS</span>
                  </label>
                  <input
                    type="text"
                    placeholder="0"
                    className="input w-full rounded-lg border border-config-input-border bg-config-input-bg text-white
                      placeholder-config-placeholder-text focus:border-custom-pink focus:outline-none"
                    value={minTokenAmount}
                    onChange={(e) => setMinTokenAmount(e.target.value.replace(/[^0-9]/g, ""))}
                  />
                  <label className="label">
                    <span className="label-text-alt text-config-help-text">
                      Users must hold this amount of your token to use !tts. Default is 0 (everyone can).
                    </span>
                  </label>
                </div>
              )}
            </div>
          </div>

          <div>
            <h2 className="mb-4 text-xl font-semibold text-white">3. Select Style</h2>
            <div className="mb-4 grid grid-cols-2 gap-4">
              {stylePresets.map((preset) => (
                <button
                  key={preset.id}
                  className={`group btn relative h-16 flex-1 rounded-lg border bg-config-input-bg text-sm font-semibold
                  normal-case text-white hover:border-custom-pink/70 ${getButtonStyle(preset.id, selectedStyle)}`}
                  onClick={() => setSelectedStyle(preset.id)}
                >
                  {preset.name}
                  {preset.id === selectedStyle && (
                    <div
                      className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full
                        bg-custom-pink p-0.5 text-xs text-white"
                    >
                      <FaCheck />
                    </div>
                  )}
                </button>
              ))}
            </div>
            <div className="form-control">
              <label className="flex cursor-pointer items-center space-x-2">
                <input
                  type="checkbox"
                  className="checkbox-custom-pink checkbox checkbox-sm border border-config-input-border"
                  checked={removeAvatars}
                  onChange={(e) => setRemoveAvatars(e.target.checked)}
                />
                <span className="text-sm text-white">Remove Avatars</span>
              </label>
            </div>
          </div>

          <div>
            <h2 className="mb-4 text-xl font-semibold text-white">
              4. Widget Dimensions <span className="text-base font-normal text-gray-400">(optional)</span>
            </h2>
            <div className="flex gap-4">
              <div className="form-control w-1/2">
                <label className="label">
                  <span className="label-text text-white">Width (px)</span>
                </label>
                <input
                  type="text"
                  placeholder="600"
                  className={[
                    "input w-full rounded-lg border bg-config-input-bg text-white",
                    "placeholder-config-placeholder-text",
                    "focus:border-custom-pink focus:outline-none",
                    validationErrors.width ? "border-rose-500" : "border-config-input-border",
                  ].join(" ")}
                  value={dimensions.width}
                  onChange={(e) => setDimensions({ ...dimensions, width: e.target.value.replace(/[^0-9]/g, "") })}
                />
                {validationErrors.width && (
                  <label className="label">
                    <span className="label-text-alt ml-1 text-base text-rose-500">{validationErrors.width}</span>
                  </label>
                )}
              </div>
              <div className="form-control w-1/2">
                <label className="label">
                  <span className="label-text text-white">Height (px)</span>
                </label>
                <input
                  type="text"
                  placeholder="600"
                  className={[
                    "input w-full rounded-lg border bg-config-input-bg text-white",
                    "placeholder-config-placeholder-text",
                    "focus:border-custom-pink focus:outline-none",
                    validationErrors.height ? "border-rose-500" : "border-config-input-border",
                  ].join(" ")}
                  value={dimensions.height}
                  onChange={(e) => setDimensions({ ...dimensions, height: e.target.value.replace(/[^0-9]/g, "") })}
                />
                {validationErrors.height && (
                  <label className="label">
                    <span className="label-text-alt ml-1 text-base text-rose-500">{validationErrors.height}</span>
                  </label>
                )}
              </div>
            </div>
            <label className="label">
              <span className="label-text-alt text-config-help-text">Min: 200x100. Defaults to 600x600 if empty.</span>
            </label>
          </div>

          <div>
            <h2 className="mb-4 text-xl font-semibold text-white">
              5. Blacklisted Words <span className="text-base font-normal text-gray-400">(optional)</span>
            </h2>
            <div className="form-control w-full">
              <input
                type="text"
                placeholder="e.g., badword, anotherbadword..."
                className="input w-full rounded-lg border border-config-input-border bg-config-input-bg text-white
                  placeholder-config-placeholder-text focus:border-custom-pink focus:outline-none"
                value={blacklistInput}
                onChange={(e) => setBlacklistInput(e.target.value)}
                onKeyDown={handleBlacklistKeyDown}
                onBlur={() => addWordsToBlacklist(blacklistInput)}
              />
            </div>
            <label className="label">
              <span className="label-text-alt text-config-help-text">
                Words are filtered if they appear in a message. Case-insensitive.
              </span>
            </label>
            <div className="mt-2">
              <button
                type="button"
                onClick={toggleAntiSpamPreset}
                className={presetButtonClasses}
              >
                <span className="flex items-center gap-1.5">
                  <FaShieldAlt
                    className={isAntiSpamPresetApplied ? "text-custom-pink" : "text-gray-300"}
                    size={12}
                  />
                  <span className="text-xs">{isAntiSpamPresetApplied ? "Remove Pump Spam Preset" : "Add Pump Spam Preset"}</span>
                </span>
              </button>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {blacklist.map((word) => (
                <div key={word} className="flex items-center gap-2 rounded-full bg-gray-600 px-3 py-1 text-sm">
                  <span>{word}</span>
                  <button onClick={() => removeBlacklistWord(word)} className="font-bold text-white">
                    &times;
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
        <WidgetUrlSection generatedUrl={generatedUrl} copyButtonText={copyButtonText} onCopy={copyToClipboard} />
      </div>

      <div className="order-2 mt-6 w-full max-w-2xl 2xl:sticky 2xl:top-8 2xl:col-span-3 2xl:mt-0 2xl:max-w-none">
        <PreviewCard title="Preview">
          <ChatPreview style={selectedStyle} removeAvatars={removeAvatars} dimensions={dimensions} />
        </PreviewCard>
      </div>
    </div>
  );
};
