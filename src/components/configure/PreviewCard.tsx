import React from "react";

interface PreviewCardProps {
  title: string;
  children: React.ReactNode;
}

export const PreviewCard: React.FC<PreviewCardProps> = ({ title, children }) => {
  return (
    <div
      className="preview-section w-full space-y-6 rounded-xl border border-config-form-border bg-config-form-bg p-6
        shadow-xl md:p-8"
    >
      <h2 className="text-xl font-semibold text-white">{title}</h2>
      {children}
    </div>
  );
};
