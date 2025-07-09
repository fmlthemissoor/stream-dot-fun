import { buyBotColorPresets, type ColorPresetName } from "../../constants/color";
import styles from "./widget-styles.css?raw";

interface DonationCardProps {
  donaterAddress: string;
  solAmount: number;
  message?: string;
  colorPreset: ColorPresetName;
  isVisible: boolean;
  applyBackgroundOpacity: boolean;
}

export const DonationCard = ({
  donaterAddress,
  solAmount,
  message,
  colorPreset,
  isVisible,
  applyBackgroundOpacity,
}: DonationCardProps) => {
  const { walletAddress, actionWord, buyAmount } = buyBotColorPresets[colorPreset];
  const shortAddress = donaterAddress.length > 6 ? `${donaterAddress.substring(0, 6)}` : donaterAddress;

  return (
    <div>
      <style>{styles}</style>
      <div id="flash-overlay" className={isVisible ? "flash-visible" : ""}>
        {applyBackgroundOpacity && <div id="widgetBackgroundOpacityOverlay" />}
        <div className="widget-text">
          <div>
            <span style={{ color: walletAddress }}>{shortAddress}</span>{" "}
            <span style={{ color: actionWord }}>donated</span>{" "}
            <span style={{ color: buyAmount }}>{solAmount.toFixed(2)} SOL</span>
          </div>
          {message && message.trim() && (
            <div className="donation-message" style={{ color: actionWord }}>
              {message}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
