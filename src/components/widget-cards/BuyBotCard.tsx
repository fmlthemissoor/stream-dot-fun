import { buyBotColorPresets, type ColorPresetName } from "../../constants/color";
import { DEFAULT_PREVIEW_GIF_URL } from "../../constants/gifs";
import styles from "./widget-styles.css?raw";

interface BuyBotCardProps {
  tier: number;
  gifUrl: string;
  traderName: string;
  solAmount: number;
  usdAmount: number;
  colorPreset: ColorPresetName;
  isVisible: boolean;
  applyBackgroundOpacity: boolean;
}

export const BuyBotCard = ({
  tier,
  gifUrl,
  traderName,
  solAmount,
  usdAmount,
  colorPreset,
  isVisible,
  applyBackgroundOpacity,
}: BuyBotCardProps) => {
  const solAmountFormatted = solAmount < 10 ? solAmount.toFixed(2) : solAmount.toFixed(1);
  const usdAmountFormatted = usdAmount.toFixed(0);
  const actionText = ["bought", "aped", "blasted"][tier];

  const { walletAddress, actionWord, buyAmount } = buyBotColorPresets[colorPreset];

  return (
    <div>
      <style>{styles}</style>
      <div id="flash-overlay" className={isVisible ? "flash-visible" : ""}>
        {applyBackgroundOpacity && <div id="widgetBackgroundOpacityOverlay" />}
        <img
          src={gifUrl}
          alt="Tier Preview"
          onError={(e) => {
            e.currentTarget.src = DEFAULT_PREVIEW_GIF_URL;
          }}
          style={{
            width: "30%",
            height: "30%",
            objectFit: "contain",
            marginBottom: "1.875rem",
            zIndex: 1,
          }}
        />
        <div className="widget-text">
          <div style={{ color: walletAddress }}>{traderName}</div>
          <div>
            <span style={{ color: actionWord }}>{actionText}</span>{" "}
            <span style={{ color: buyAmount }}>
              {solAmountFormatted} SOL (${usdAmountFormatted})
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
