import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FaCheck, FaPause, FaPlay } from "react-icons/fa";
import { audioPresets } from "../constants/audio";
import { colorPresets as colorPresetsData } from "../constants/color";
import { DEFAULT_PREVIEW_GIF_URL, GIF_URL_MAP } from "../constants/gifs";

const colorPresets = Object.entries(colorPresetsData).map(([id, colors]) => ({
  id,
  name: id.charAt(0).toUpperCase() + id.slice(1),
  colors,
}));

const audioOptions = [
  { id: "audio1", name: "Off", files: null },
  { id: "audio2", name: "Clean", files: audioPresets.clean },
  { id: "audio3", name: "Brainrot", files: audioPresets.brainrot },
  { id: "audio4", name: "Anime girl", files: audioPresets["anime-girl"] },
];

const ALL_GIF_CATEGORIES = ["All", ...Object.keys(GIF_URL_MAP)];

const gifOptions = Object.entries(GIF_URL_MAP).flatMap(([category, urls]) =>
  urls.map((url, index) => ({
    id: `gif_${category.toLowerCase().replace(/[^a-z0-9]/g, "_")}_${index}`,
    name: `${category} GIF ${index + 1}`,
    url,
    category,
  })),
);

export const Landing = () => {
  const [tokenAddress, setTokenAddress] = useState("");
  const [valueThresholds, setValueThresholds] = useState(["", "", ""]);
  const [valueThresholdErrors, setValueThresholdErrors] = useState(["", "", ""]);
  const [selectedColorPresetId, setSelectedColorPresetId] = useState("light");
  const [addBackgroundOpacity, setAddBackgroundOpacity] = useState(false);
  const [selectedGifForTier, setSelectedGifForTier] = useState<(string | null)[]>([null, null, null]);
  const [currentGifCategory, setCurrentGifCategory] = useState("All");
  const [selectedAudioId, setSelectedAudioId] = useState("audio1");
  const [audioVolume, setAudioVolume] = useState(1);
  const [activePreviewTierIndex, setActivePreviewTierIndex] = useState(0);
  const [generatePreviewLink, setGeneratePreviewLink] = useState(false);
  const [generatedUrl, setGeneratedUrl] = useState("Enter your token address to get a widget link");
  const [copyButtonText, setCopyButtonText] = useState("📋 Copy");

  const audioRefs = useRef<(HTMLAudioElement | null)[]>([]);
  const [playingAudioIndex, setPlayingAudioIndex] = useState<number | null>(null);

  useEffect(() => {
    audioRefs.current.forEach((audio) => {
      if (audio) {
        audio.volume = audioVolume;
      }
    });
  }, [audioVolume]);

  useEffect(() => {
    audioRefs.current.forEach((audio) => {
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
    });
    setPlayingAudioIndex(null);
  }, [selectedAudioId]);

  const validateTierValues = useCallback(() => {
    const newErrors = ["", "", ""];
    const [val1Str, val2Str, val3Str] = valueThresholds;
    const val1 = parseFloat(val1Str.replace(/[^\d.-]/g, ""));
    const val2 = parseFloat(val2Str.replace(/[^\d.-]/g, ""));
    const val3 = parseFloat(val3Str.replace(/[^\d.-]/g, ""));
    let isValid = true;

    if (val1Str.trim() !== "" && isNaN(val1)) {
      newErrors[0] = "Tier 1 must be a valid number.";
      isValid = false;
    }
    if (val2Str.trim() !== "" && isNaN(val2)) {
      newErrors[1] = "Tier 2 must be a valid number.";
      isValid = false;
    } else if (!isNaN(val1) && !isNaN(val2) && val2 <= val1) {
      newErrors[1] = "Tier 2 must be > Tier 1.";
      isValid = false;
    }
    if (val3Str.trim() !== "" && isNaN(val3)) {
      newErrors[2] = "Tier 3 must be a valid number.";
      isValid = false;
    } else if (!isNaN(val2) && !isNaN(val3) && val3 <= val2) {
      newErrors[2] = "Tier 3 must be > Tier 2.";
      isValid = false;
    }

    setValueThresholdErrors(newErrors);
    return isValid;
  }, [valueThresholds]);

  useEffect(() => {
    const allTiersAreValid = validateTierValues();
    const allTierInputsFilled = valueThresholds.every((v) => v.trim() !== "");
    const threeGifsSelected = selectedGifForTier.every((gifId) => gifId !== null);
    const canGenerateUrl = tokenAddress && allTiersAreValid && allTierInputsFilled && threeGifsSelected;

    if (canGenerateUrl) {
      const baseUrl = `https://streamdotfun.com${generatePreviewLink ? "/preview" : "/widget"}`;
      const params = new URLSearchParams();
      params.set("token", tokenAddress);
      valueThresholds.forEach((val, index) => {
        const numVal = parseFloat(val.replace(/[^\d.-]/g, ""));
        if (!isNaN(numVal)) {
          params.set(`value${index + 1}`, String(numVal));
        }
      });
      selectedGifForTier.forEach((gifId, index) => {
        const gifOption = gifOptions.find((g) => g.id === gifId);
        if (gifOption?.url) {
          params.set(`gifTier${index + 1}`, gifOption.url);
        }
      });

      const currentAudioPreset = audioOptions.find((a) => a.id === selectedAudioId);
      if (currentAudioPreset?.files) {
        const audioPresetName = currentAudioPreset.name.toLowerCase().replace(/\s+/g, "-");
        params.set("audio", audioPresetName);
        params.set("volume", String(audioVolume));
      }

      params.set("colorPreset", selectedColorPresetId);
      params.set("bgOpacity", String(addBackgroundOpacity));

      setGeneratedUrl(`${baseUrl}?${params.toString()}`);
    } else {
      let message = "Enter your token address to get a widget link";
      if (!tokenAddress) message = "Enter your token address.";
      else if (!allTierInputsFilled) message = "Please fill in all three buy size tiers.";
      else if (!allTiersAreValid) message = "Please fix tier validation errors (must be numeric and ascending).";
      else if (!threeGifsSelected) message = "Please select 3 GIFs for the tiers.";
      else message = "Please complete all configuration steps.";
      setGeneratedUrl(message);
    }
  }, [
    tokenAddress,
    valueThresholds,
    selectedGifForTier,
    selectedAudioId,
    audioVolume,
    selectedColorPresetId,
    addBackgroundOpacity,
    generatePreviewLink,
    validateTierValues,
  ]);

  const handleTierValueChange = (index: number, value: string) => {
    const newThresholds = [...valueThresholds];
    newThresholds[index] = value;
    setValueThresholds(newThresholds);
  };

  const handleSelectGif = (gifId: string) => {
    const firstEmptyTierIndex = selectedGifForTier.findIndex((g) => g === null);
    if (firstEmptyTierIndex !== -1) {
      const newSelectedGifs = [...selectedGifForTier];
      newSelectedGifs[firstEmptyTierIndex] = gifId;
      setSelectedGifForTier(newSelectedGifs);
    }
  };

  const handleRemoveGif = (index: number) => {
    const newSelectedGifs = [...selectedGifForTier];
    newSelectedGifs[index] = null;
    setSelectedGifForTier(newSelectedGifs);
  };

  const toggleAudio = (index: number) => {
    const audio = audioRefs.current[index];
    if (!audio) return;

    if (audio.paused) {
      audioRefs.current.forEach((a, i) => {
        if (a && i !== index) {
          a.pause();
          a.currentTime = 0;
        }
      });
      audio.play().catch(console.error);
      setPlayingAudioIndex(index);
    } else {
      audio.pause();
      setPlayingAudioIndex(null);
    }
  };

  const previewGifUrl = useMemo(() => {
    const tierGifId = selectedGifForTier[activePreviewTierIndex];
    if (tierGifId) {
      const gifOption = gifOptions.find((g) => g.id === tierGifId);
      return gifOption?.url ?? DEFAULT_PREVIEW_GIF_URL;
    }
    return DEFAULT_PREVIEW_GIF_URL;
  }, [activePreviewTierIndex, selectedGifForTier]);

  const previewTexts = useMemo(() => {
    const traderName = "Yje2ax";
    const [solAmount, usdValue, actionText] = (
      [
        [1, "170", "bought"],
        [5, "850", "aped"],
        [10, "1700", "blasted"],
      ] as [number, string, string][]
    )[activePreviewTierIndex];

    const solAmountFormatted = solAmount < 10 ? solAmount.toFixed(2) : solAmount.toFixed(1);
    return {
      traderName,
      actionText,
      buyAmountText: `${solAmountFormatted} sol (${usdValue}$)`,
    };
  }, [activePreviewTierIndex]);

  const previewTextColors = useMemo(() => {
    const preset = colorPresets.find((p) => p.id === selectedColorPresetId);
    return preset?.colors;
  }, [selectedColorPresetId]);

  const selectedAudioPreset = useMemo(() => audioOptions.find((opt) => opt.id === selectedAudioId), [selectedAudioId]);

  const sortedAudioFiles = useMemo(() => {
    if (!selectedAudioPreset?.files) return [];
    if (Array.isArray(selectedAudioPreset.files)) {
      return selectedAudioPreset.files.map((file, i) => [`tier${i + 1}`, file]);
    }
    return Object.entries(selectedAudioPreset.files).sort(([a], [b]) => a.localeCompare(b));
  }, [selectedAudioPreset]);

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(generatedUrl);
      setCopyButtonText("✅ Copied!");
      setTimeout(() => setCopyButtonText("📋 Copy"), 2000);
    } catch (err) {
      console.error("Failed to copy: ", err);
    }
  };

  const filteredGifs = useMemo(() => {
    if (currentGifCategory === "All") return gifOptions;
    return gifOptions.filter((gif) => gif.category === currentGifCategory);
  }, [currentGifCategory]);

  return (
    <>
      <div
        className="container mx-auto flex max-w-7xl flex-col items-start p-4 pt-8 md:p-8 md:pt-12 xl:grid xl:grid-cols-3
          xl:gap-10"
      >
        <div
          className="form-section order-2 mt-6 w-full space-y-8 rounded-xl border border-config-form-border
            bg-config-form-bg p-6 shadow-xl md:mt-10 md:p-8 xl:order-1 xl:col-span-2 xl:mt-0"
        >
          <h1 className="mb-8 text-center text-3xl font-bold text-white">Buy Bot Widget Configuration</h1>

          {/* Section 1: Token CA */}
          <div>
            <h2 className="mb-4 text-xl font-semibold text-white">1. Enter token's CA</h2>
            <div className="form-control w-full">
              <input
                type="text"
                id="tokenAddress"
                placeholder="e.g., 9hAv86Yo..."
                className="input w-full rounded-lg border border-config-input-border bg-config-input-bg text-white
                  placeholder-config-placeholder-text focus:border-custom-pink focus:outline-none"
                value={tokenAddress}
                onChange={(e) => setTokenAddress(e.target.value)}
              />
            </div>
          </div>

          {/* Section 2: Buy Size Tiers */}
          <div>
            <h2 className="mb-4 text-xl font-semibold text-white">2. Select the buy size for each tier</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {valueThresholds.map((value, index) => (
                <div key={index} className="form-control w-full">
                  <input
                    type="text"
                    id={`valueThreshold${index + 1}`}
                    placeholder={`$${[500, 1000, 2000][index]}`}
                    className={`input w-full rounded-lg border border-config-input-border bg-config-input-bg text-white
                    placeholder-config-placeholder-text focus:border-custom-pink focus:outline-none ${
                    valueThresholdErrors[index] ? "input-error border-error" : "" }`}
                    value={value}
                    onChange={(e) => handleTierValueChange(index, e.target.value)}
                  />
                  {valueThresholdErrors[index] && (
                    <label className="label">
                      <span className="label-text-alt ml-2 text-base text-rose-500">{valueThresholdErrors[index]}</span>
                    </label>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Section 3: Choose Color & Style */}
          <div>
            <h2 className="mb-4 text-xl font-semibold text-white">3. Choose Color & Style</h2>
            <div className="mb-4 grid grid-cols-3 gap-4">
              {colorPresets.map((preset) => (
                <button
                  key={preset.id}
                  className={[
                    "btn",
                    "normal-case",
                    "flex-1",
                    "h-16",
                    "text-md",
                    "font-semibold",
                    "border",
                    "rounded-lg",
                    "relative",
                    "group",
                    "text-white",
                    "bg-config-input-bg",
                    "hover:border-custom-pink/70",
                    preset.id === selectedColorPresetId
                      ? "border-custom-pink bg-custom-pink/20 hover:bg-custom-pink/20"
                      : "border-config-input-border hover:bg-custom-pink/10",
                  ].join(" ")}
                  onClick={() => setSelectedColorPresetId(preset.id)}
                >
                  {preset.name}
                  {preset.id === selectedColorPresetId && (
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
                  checked={addBackgroundOpacity}
                  onChange={(e) => setAddBackgroundOpacity(e.target.checked)}
                />
                <span className="text-sm text-white">Add background opacity</span>
              </label>
            </div>
          </div>

          {/* Section 4: Choose your animation */}
          <div>
            <h2 className="mb-4 text-xl font-semibold text-white">4. Choose your animation</h2>
            <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
              {selectedGifForTier.map((gifId, index) => {
                const gifUrl = gifId ? gifOptions.find((g) => g.id === gifId)?.url : undefined;
                return (
                  <div
                    key={index}
                    className="tier-selection-slot flex h-48 flex-col items-center justify-between rounded-lg border
                      border-config-input-border bg-config-input-bg p-3 shadow-md"
                  >
                    <h3 className="text-md mb-2 font-semibold text-white">Tier {index + 1} GIF:</h3>
                    {gifUrl ? (
                      <img
                        className="mb-2 h-24 w-full rounded-md object-contain"
                        src={gifUrl}
                        alt={`Tier ${index + 1} selected`}
                      />
                    ) : (
                      <div className="mb-2 flex h-24 w-full items-center justify-center">
                        {/* No image shown if not selected */}
                      </div>
                    )}
                    <div className="flex w-full justify-center">
                      {gifId ? (
                        <button
                          className="btn btn-circle btn-outline btn-error btn-xs mt-1"
                          title={`Remove Tier ${index + 1} GIF`}
                          onClick={() => handleRemoveGif(index)}
                        >
                          &#x2715;
                        </button>
                      ) : (
                        <p
                          className="flex flex-grow items-center justify-center text-center text-xs
                            text-config-placeholder-text"
                        >
                          Click a GIF below to assign
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="mb-4 text-center text-sm text-config-help-text">
              Click a GIF below to assign it to the next available tier (Tier 1 &rarr; Tier 2 &rarr; Tier 3).
              <br />
              Use the '&#x2715;' button on a selection above to remove it.
            </p>
            <div className="mb-4 flex flex-wrap justify-center gap-2">
              {ALL_GIF_CATEGORIES.map((category) => (
                <button
                  key={category}
                  className={[
                    "btn",
                    "btn-sm",
                    "normal-case",
                    "border",
                    "hover:border-custom-pink/70",
                    "text-white",
                    "transition-colors",
                    "duration-150",
                    "bg-config-input-bg",
                    category === currentGifCategory
                      ? "border-custom-pink bg-custom-pink/30 hover:bg-custom-pink/30"
                      : "border-config-input-border hover:bg-custom-pink/10",
                  ].join(" ")}
                  onClick={() => setCurrentGifCategory(category)}
                >
                  {category}
                </button>
              ))}
            </div>
            <div
              className="grid max-h-[33.5rem] grid-cols-2 gap-4 overflow-y-auto rounded-lg border
                border-config-input-border p-2 sm:grid-cols-4"
            >
              {filteredGifs.map((gif) => {
                const isSelected = selectedGifForTier.includes(gif.id);
                return (
                  <div
                    key={gif.id}
                    className={[
                      "card",
                      "bg-config-input-bg",
                      "border",
                      "rounded-lg",
                      "cursor-pointer",
                      "transition-all",
                      "duration-200",
                      "ease-in-out",
                      "relative",
                      "group",
                      isSelected ? "border-custom-pink" : "border-config-input-border hover:border-custom-pink/70",
                    ].join(" ")}
                    onClick={() => handleSelectGif(gif.id)}
                  >
                    <figure className="flex h-32 items-center justify-center p-2 sm:h-40">
                      <img src={gif.url} alt={gif.name} className="max-h-full max-w-full rounded-md object-contain" />
                    </figure>
                    {isSelected && (
                      <div
                        className="badge absolute left-1 top-1 z-10 border-none bg-custom-pink p-2.5 text-xs text-white"
                      >
                        {selectedGifForTier
                          .map((id, i) => (id === gif.id ? `Tier ${i + 1}` : null))
                          .filter(Boolean)
                          .join(", ")}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 5: Choose audio */}
          <div>
            <h2 className="mb-4 text-xl font-semibold text-white">5. Choose audio</h2>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {audioOptions.map((audio) => (
                <button
                  key={audio.id}
                  className={[
                    "btn",
                    "h-20",
                    "text-lg",
                    "font-semibold",
                    "border",
                    "rounded-lg",
                    "relative",
                    "group",
                    "text-white",
                    "bg-config-input-bg",
                    "hover:border-custom-pink/70",
                    audio.id === selectedAudioId
                      ? "border-custom-pink bg-custom-pink/20 hover:bg-custom-pink/20"
                      : "border-config-input-border hover:bg-custom-pink/10",
                  ].join(" ")}
                  onClick={() => setSelectedAudioId(audio.id)}
                >
                  {audio.name}
                  {audio.id === selectedAudioId && (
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
            {selectedAudioId !== "audio1" && (
              <>
                <div className="mt-6 flex items-center gap-4">
                  <label htmlFor="volumeSlider" className="whitespace-nowrap text-sm font-medium text-white">
                    Volume: <span>{Math.round(audioVolume * 100)}%</span>
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={audioVolume * 100}
                    className="range-custom-pink range range-xs brightness-75 filter"
                    id="volumeSlider"
                    onChange={(e) => setAudioVolume(parseInt(e.target.value) / 100)}
                  />
                </div>
                {sortedAudioFiles.length > 0 && (
                  <div className="mt-4 flex flex-col gap-4 sm:flex-row">
                    {sortedAudioFiles.map(([tier, src], index) => (
                      <div
                        key={tier}
                        className="flex flex-1 items-center justify-center gap-4 rounded-lg border
                          border-config-input-border bg-config-input-bg p-3 shadow-md"
                      >
                        <audio
                          ref={(el) => {
                            audioRefs.current[index] = el;
                          }}
                          src={src as string}
                          preload="auto"
                          onEnded={() => setPlayingAudioIndex(null)}
                        />
                        <button
                          className="btn btn-circle btn-sm border border-gray-600 bg-transparent text-white
                            hover:border-custom-pink hover:bg-custom-pink/20"
                          onClick={() => toggleAudio(index)}
                        >
                          {playingAudioIndex === index ? <FaPause /> : <FaPlay />}
                        </button>
                        <span className="text-sm font-medium text-white">Tier {index + 1}</span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Preview and URL Wrapper */}
        <div
          className="order-1 grid w-full grid-cols-1 gap-6 md:grid-cols-2 md:gap-10 xl:sticky xl:top-8 xl:order-2
            xl:col-span-1 xl:flex xl:flex-col xl:gap-4"
        >
          <div
            className="actual-preview-content space-y-6 rounded-xl border border-config-form-border bg-config-form-bg
              p-6 shadow-xl md:col-span-1 md:p-8"
          >
            <h2 className="text-xl font-semibold text-white">Preview</h2>
            <div className="flex flex-col">
              <div className="mb-2 flex flex-row gap-2">
                {[...Array(3)].map((_, i) => (
                  <a
                    key={i}
                    href="#"
                    onClick={(e) => {
                      e.preventDefault();
                      setActivePreviewTierIndex(i);
                    }}
                    className={[
                      "btn",
                      "normal-case",
                      "flex-1",
                      "h-12",
                      "text-sm",
                      "font-semibold",
                      "text-white",
                      "rounded-lg",
                      "border",
                      "hover:border-custom-pink/70",
                      i === activePreviewTierIndex
                        ? "border-custom-pink bg-custom-pink/20 hover:bg-custom-pink/20"
                        : "border-config-input-border bg-config-input-bg hover:bg-custom-pink/10",
                    ].join(" ")}
                  >
                    Tier {i + 1}
                  </a>
                ))}
              </div>
              <div
                className="preview-box relative flex aspect-square w-full flex-col items-center justify-center
                  overflow-hidden rounded-lg border-2 border-custom-pink p-4 text-sm text-config-placeholder-text"
              >
                {addBackgroundOpacity && <div id="backgroundOpacityOverlay"></div>}
                <img
                  src={previewGifUrl}
                  alt="Preview GIF"
                  className="relative z-10 mb-3 h-[40%] w-[40%] object-contain"
                />
                <div
                  className="gif-text-preview relative z-10 px-2 text-center text-base font-semibold sm:text-2xl
                    md:text-lg lg:text-xl"
                >
                  <div className="mb-0.5" style={{ color: previewTextColors?.walletAddress }}>
                    {previewTexts.traderName}
                  </div>
                  <div>
                    <span style={{ color: previewTextColors?.actionWord }}>{previewTexts.actionText}</span>{" "}
                    <span style={{ color: previewTextColors?.buyAmount }}>{previewTexts.buyAmountText}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div
            className="url-section rounded-lg border border-config-form-border bg-config-url-section-bg p-4
              md:col-span-1"
          >
            <h2 className="mb-2 text-lg font-semibold text-white">Widget URL</h2>
            <div
              className="url-display mb-4 break-all rounded-md border border-config-input-border bg-config-form-bg p-3
                font-mono text-xs text-white"
            >
              {generatedUrl}
            </div>
            <div className="mb-3 ml-1 space-y-3">
              <label className="flex cursor-pointer items-center space-x-2">
                <input
                  type="checkbox"
                  className="checkbox-custom-pink checkbox checkbox-sm border border-config-input-border"
                  checked={generatePreviewLink}
                  onChange={(e) => setGeneratePreviewLink(e.target.checked)}
                />
                <span className="text-sm text-white">Generate temporary preview link</span>
              </label>
              <p className="ml-1 mt-1 text-xs text-config-help-text">
                The preview link will cycle through all tiers indefinitely instead of reacting to live trades.
              </p>
            </div>
            {!generatedUrl.includes(" ") && (
              <button
                className="copy-btn btn w-full border-none bg-custom-pink bg-opacity-75 text-white transition-colors
                  hover:bg-custom-pink/50"
                onClick={copyToClipboard}
              >
                {copyButtonText}
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
};
