import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

interface MarketCapPreviewProps {
  widgetUrl: string;
  scale: number;
  setScale: (scale: number) => void;
}

export const MarketCapPreview = ({ widgetUrl, scale, setScale }: MarketCapPreviewProps) => {
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const [debouncedUrl, setDebouncedUrl] = useState(widgetUrl);

  // Debounce the widget URL updates
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedUrl(widgetUrl);
    }, 1000);

    return () => clearTimeout(timer);
  }, [widgetUrl]);

  const updateScale = useCallback(() => {
    if (previewContainerRef.current) {
      const computedStyle = getComputedStyle(previewContainerRef.current);
      const paddingX = parseFloat(computedStyle.paddingLeft) + parseFloat(computedStyle.paddingRight);
      const availableWidth = previewContainerRef.current.clientWidth - paddingX;

      // Scale based on 600px reference width
      console.log("availableWidth", availableWidth);
      const scaleValue = Math.min(availableWidth / 600, 1);
      setScale(scaleValue);
    }
  }, [setScale]);

  useLayoutEffect(() => {
    updateScale();
    window.addEventListener("resize", updateScale);
    return () => window.removeEventListener("resize", updateScale);
  }, [updateScale]);

  // Check if widget URL is valid (has required params)
  const isValidUrl = debouncedUrl.includes("token=");

  return (
    <div
      ref={previewContainerRef}
      className="relative mx-auto flex w-full items-center justify-center overflow-hidden rounded-lg border-2
        border-custom-pink"
      style={{
        aspectRatio: "1 / 1",
        backgroundColor: "#1e1e1e",
        backgroundImage:
          "linear-gradient(45deg, #3a3a3a 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #3a3a3a 75%), linear-gradient(45deg, #3a3a3a 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #3a3a3a 75%)",
        backgroundSize: "20px 20px",
        backgroundPosition: "0 0, 0 0, 10px 10px, 10px 10px",
      }}
    >
      {isValidUrl ? (
        <div
          style={{
            width: "600px",
            height: "600px",
            transform: `scale(${scale})`,
            transformOrigin: "center center",
          }}
        >
          <iframe
            src={debouncedUrl}
            title="Market Cap Widget Preview"
            style={{
              width: "600px",
              height: "600px",
              border: "none",
              background: "transparent",
            }}
          />
        </div>
      ) : (
        <div className="text-center text-white">
          <p>Enter token address to see preview</p>
        </div>
      )}
    </div>
  );
};
