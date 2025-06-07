import { colorPresets, type ColorPresetName } from "../../constants/color";
import styles from "./BuyBotCard.css?raw";

const DEFAULT_GIF_URL = `\
https://i.giphy.com/media/v1.Y2lkPTc5MGI3NjExbHNqZm1yaWhovemQ1N3ZlMHB0NnNnaGdtZGI3dXQ5dGZzNW51ZHBmcyZlcD12MV9pbnRlcm5hb\
F9naWZfYnlfaWQmY3Q9Zw/3o6ZtpxSZbQRR7d0gU/giphy.gif`;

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
  const actionText = ["bought", "aped", "blasted"][tier];

  const { walletAddress, actionWord, buyAmount } = colorPresets[colorPreset];

  return (
    <div>
      <style>{styles}</style>
      <div id="flash-overlay" className={isVisible ? "flash-visible" : ""}>
        {applyBackgroundOpacity && <div id="previewBackgroundOpacityOverlay" />}
        <img
          src={gifUrl}
          alt="Tier Preview"
          onError={(e) => {
            e.currentTarget.src = DEFAULT_GIF_URL;
          }}
        />
        <div className="gif-text">
          <div style={{ color: walletAddress }}>{traderName}</div>
          <div>
            <span style={{ color: actionWord }}>{actionText}</span>{" "}
            <span style={{ color: buyAmount }}>
              {solAmountFormatted} SOL (${usdAmount})
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
