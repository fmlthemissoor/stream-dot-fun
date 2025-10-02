import React from "react";
import { createPortal } from "react-dom";

export type NumericRange = { min?: number; max?: number };

export type FiltersState = {
  // Level metrics
  viewers?: NumericRange;
  marketCap?: NumericRange;
  msgs5m?: NumericRange;
  mpm?: NumericRange;
  volume5m?: NumericRange;
  volume1h?: NumericRange;
  volume24h?: NumericRange;
  prevStreams?: NumericRange;
  // Growth metrics
  viewerGrowth?: NumericRange;
  mpmGrowth?: NumericRange;
  mcChange?: NumericRange;
  // Flags
  requireVerified?: boolean;
  requireHasSocial?: boolean;
};

type FiltersModalProps = {
  open: boolean;
  onClose: () => void;
  state: FiltersState;
  onChange: (next: FiltersState) => void;
  onApply: () => void;
};

function FieldRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value?: NumericRange;
  onChange: (next: NumericRange) => void;
}) {
  const handleMin = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value.trim();
    onChange({ ...value, min: v === "" ? undefined : Number(v) });
  };
  const handleMax = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value.trim();
    onChange({ ...value, max: v === "" ? undefined : Number(v) });
  };
  return (
    <div className="flex flex-col items-start gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
      <div className="w-full shrink-0 text-sm text-gray-300 sm:w-36">{label}</div>
      <input
        type="number"
        inputMode="decimal"
        placeholder="Min"
        className="input input-sm h-9 w-full rounded-lg border border-config-input-border bg-config-input-bg text-sm
          text-white placeholder-config-placeholder-text focus:border-custom-pink focus:outline-none sm:w-32"
        value={value?.min ?? ""}
        onChange={handleMin}
      />
      <input
        type="number"
        inputMode="decimal"
        placeholder="Max"
        className="input input-sm h-9 w-full rounded-lg border border-config-input-border bg-config-input-bg text-sm
          text-white placeholder-config-placeholder-text focus:border-custom-pink focus:outline-none sm:w-32"
        value={value?.max ?? ""}
        onChange={handleMax}
      />
    </div>
  );
}

export const FiltersModal: React.FC<FiltersModalProps> = ({ open, onClose, state, onChange, onApply }) => {
  if (!open) return null;

  const set = (key: keyof FiltersState) => (next: NumericRange) => onChange({ ...state, [key]: next });
  const toggle = (key: keyof FiltersState) => () => onChange({ ...state, [key]: !state[key] } as FiltersState);

  const content = (
    <div
      className="fixed inset-0 z-[100000] flex items-start justify-center bg-black/70 px-4 py-10 backdrop-blur
        supports-[backdrop-filter]:bg-black/60"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative z-[100001] w-full max-w-md rounded-2xl border border-white/15 bg-black/95 p-4 shadow-2xl
          sm:max-w-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
          <div className="flex items-center gap-2">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="currentColor"
              className="h-4 w-4 text-white/90"
            >
              <path
                fillRule="evenodd"
                d="M3.75 5.25A.75.75 0 014.5 4.5h15a.75.75 0 01.53 1.28l-5.28 5.28v5.19a.75.75 0 01-1.28.53l-2.25-2.25a.75.75 0 01-.22-.53V11.06L4.03 5.78a.75.75 0 01-.28-.53z"
                clipRule="evenodd"
              />
            </svg>
            <h3 className="text-base font-bold text-white">Filters</h3>
          </div>
          <button
            className="btn btn-ghost btn-sm text-gray-300 hover:text-white"
            onClick={onClose}
            aria-label="Close filters"
          >
            ✕
          </button>
        </div>

        {/* Levels */}
        <div className="mb-3 rounded-xl border border-white/10 bg-white/[0.02] p-3">
          <div className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-gray-400">Metrics</div>
          <div className="space-y-2 pr-1">
            <FieldRow label="Viewers" value={state.viewers} onChange={set("viewers")} />
            <FieldRow label="Market Cap (USD)" value={state.marketCap} onChange={set("marketCap")} />
            <FieldRow label="Messages (5m)" value={state.msgs5m} onChange={set("msgs5m")} />
            <FieldRow label="Messages Per Minute" value={state.mpm} onChange={set("mpm")} />
            <FieldRow label="Volume (5m USD)" value={state.volume5m} onChange={set("volume5m")} />
            <FieldRow label="Volume (1h USD)" value={state.volume1h} onChange={set("volume1h")} />
            <FieldRow label="Volume (24h USD)" value={state.volume24h} onChange={set("volume24h")} />
            <FieldRow label="Previous Streams" value={state.prevStreams} onChange={set("prevStreams")} />
          </div>
        </div>

        {/* Growths */}
        <div className="mb-3 rounded-xl border border-white/10 bg-white/[0.02] p-3">
          <div className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-gray-400">Growth</div>
          <div className="flex flex-col gap-2">
            <FieldRow label="Viewer Growth (/min)" value={state.viewerGrowth} onChange={set("viewerGrowth")} />
            <FieldRow label="MPM Growth (/min)" value={state.mpmGrowth} onChange={set("mpmGrowth")} />
          </div>
        </div>

        {/* Socials */}
        <div className="mb-2 rounded-xl border border-white/10 bg-white/[0.02] p-3">
          <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-gray-400">Socials</div>
          <label className="label cursor-pointer justify-start gap-3 py-1">
            <input
              type="checkbox"
              className="checkbox checkbox-sm border-white/30 bg-transparent [--chkfg:white]"
              checked={Boolean(state.requireVerified)}
              onChange={toggle("requireVerified")}
            />
            <span className="label-text text-sm text-gray-200">Verified creator</span>
          </label>
          <label className="label cursor-pointer justify-start gap-3 py-1">
            <input
              type="checkbox"
              className="checkbox checkbox-sm border-white/30 bg-transparent [--chkfg:white]"
              checked={Boolean(state.requireHasSocial)}
              onChange={toggle("requireHasSocial")}
            />
            <span className="label-text text-sm text-gray-200">Has at least one social (Website / X / Telegram)</span>
          </label>
        </div>

        <div className="mt-2 flex items-center justify-end gap-2 border-t border-white/10 pt-2">
          <button
            className="btn btn-sm rounded-lg border border-white/20 bg-white/0 text-white hover:bg-white/10"
            onClick={() => onChange({})}
          >
            Reset
          </button>
          <button className="btn btn-sm rounded-lg bg-custom-pink text-white hover:brightness-110" onClick={onApply}>
            Apply
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
};

export default FiltersModal;
