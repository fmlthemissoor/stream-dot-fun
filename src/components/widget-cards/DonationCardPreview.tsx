import { buyBotColorPresets, type ColorPresetName } from "../../constants/color";

interface DonationCardPreviewProps {
  donaterAddress: string;
  solAmount: number;
  message?: string;
  colorPreset: ColorPresetName;
  isVisible: boolean;
}

export const DonationCardPreview = ({
  donaterAddress,
  solAmount,
  message,
  colorPreset,
  isVisible,
}: DonationCardPreviewProps) => {
  const { walletAddress, actionWord, buyAmount } = buyBotColorPresets[colorPreset];
  const shortAddress = donaterAddress.length > 6 ? `${donaterAddress.substring(0, 6)}` : donaterAddress;

  const overlayClasses = [
    "pointer-events-none",
    "relative",
    "flex",
    "h-full",
    "w-full",
    "flex-col",
    "items-center",
    "justify-center",
    "overflow-hidden",
    "bg-transparent",
    "p-2",
    "transition-[opacity,transform]",
    "duration-200",
    "ease-out",
    isVisible ? "scale-100 opacity-100" : "scale-80 opacity-0",
  ].join(" ");

  return (
    <div>
      <div id="flash-overlay-preview" className={overlayClasses}>
        <div className="relative z-[1] text-center text-white">
          <div className="text-[1.2rem] font-bold leading-[1.2]">
            <span style={{ color: walletAddress }}>{shortAddress}</span>{" "}
            <span style={{ color: actionWord }}>donated</span>{" "}
            <span style={{ color: buyAmount }}>{solAmount.toFixed(2)} SOL</span>
          </div>
          {message && message.trim() && (
            <div
              className="mx-auto mt-2 max-w-[90%] break-words text-[0.9rem] italic leading-[1.2]"
              style={{ color: actionWord }}
            >
              {message}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
