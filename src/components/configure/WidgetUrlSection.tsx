import React from "react";

interface WidgetUrlSectionProps {
  generatedUrl: string;
  copyButtonText: string;
  onCopy: () => void;
  children?: React.ReactNode;
  title?: string;
}

export const WidgetUrlSection: React.FC<WidgetUrlSectionProps> = ({
  generatedUrl,
  copyButtonText,
  onCopy,
  children,
  title = "Widget URL",
}) => {
  const isUrlGenerated = !generatedUrl.includes(" ");

  return (
    <div className="url-section w-full rounded-lg border border-config-form-border bg-config-url-section-bg p-6">
      <h2 className="mb-2 text-lg font-semibold text-white">{title}</h2>
      <div
        className="url-display mb-4 break-all rounded-md border border-config-input-border bg-config-form-bg p-3
          font-mono text-xs text-white"
      >
        {generatedUrl}
      </div>
      {children}
      {isUrlGenerated && (
        <button
          className="copy-btn btn w-full border-none bg-custom-pink bg-opacity-75 text-white transition-colors
            hover:bg-custom-pink/50"
          onClick={onCopy}
          disabled={!isUrlGenerated}
        >
          {copyButtonText}
        </button>
      )}
    </div>
  );
};
