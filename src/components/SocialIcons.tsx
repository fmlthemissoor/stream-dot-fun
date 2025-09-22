/*
  SocialIcons
  -----------
  Purpose: Compact, consistent row of external links for a stream/token.

  What this renders (left → right):
  - Website, X, Telegram (from token metadata)
  - Axiom (token page)
  - Padre (trade page)
  - Photon (trade page)
  - Blazing (trade bot link)
  - Minimal "CA" copy button

  Implementation details:
  - Per-item flags control visuals:
    • `noInvert` keeps white PNGs white (we don’t apply Tailwind `invert`)
    • `small` renders a slightly smaller 12px icon for visual balance
  - All icon clicks call stopPropagation to avoid triggering the parent
    card’s onClick (which opens Pump.fun).
  - Missing links show a greyed-out, non-interactive icon to keep layout stable.
*/
import React, { useEffect, useRef, useState } from "react";

export type SocialLinks = {
  website?: string;
  x?: string;
  telegram?: string;
};

export const SocialIcons: React.FC<{ links: SocialLinks; contractAddress?: string }> = ({ links, contractAddress }) => {
  const [copied, setCopied] = useState(false);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleCopyCA = async () => {
    if (!contractAddress) return;
    try {
      await navigator.clipboard.writeText(contractAddress);
      // Show checkmark briefly
      setCopied(true);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      hideTimerRef.current = setTimeout(() => setCopied(false), 1000);
    } catch (err) {
      console.error("Failed to copy contract address:", err);
    }
  };

  useEffect(() => {
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, []);

  const items = [
    { label: "Website", icon: "/images/icon_website.svg", href: links.website },
    { label: "X", icon: "/images/icon_twitter.svg", href: links.x },
    { label: "Telegram", icon: "/images/icon_telegram.svg", href: links.telegram },
    // External analytics/trade entries. These use the token's contract address.
    {
      label: "Axiom",
      icon: "/images/icon_axiom.png",
      href: contractAddress ? `https://axiom.trade/t/${contractAddress}/@streamfun` : undefined,
      noInvert: true,
      small: true,
    },
    {
      label: "Padre",
      icon: "/images/icon_padre.png",
      href: contractAddress ? `https://trade.padre.gg/trade/solana/${contractAddress}?rk=fml` : undefined,
      noInvert: true,
      small: true,
    },
    {
      label: "Photon",
      icon: "/images/icon_photon.png",
      href: contractAddress ? `https://photon-sol.tinyastro.io/en/r/@streamdotfun/${contractAddress}` : undefined,
      noInvert: true,
      small: true,
    },
    {
      label: "Blazing",
      icon: "/images/icon_blazing.png",
      href: contractAddress
        ? `https://t.me/blazing_trading_bot?start=ref_fmlthemissoor_${contractAddress}`
        : undefined,
      noInvert: true,
      small: true,
    },
  ];
  return (
    <div className="mt-1 flex items-center gap-2" aria-live="polite">
      {items.map((it) =>
        it.href ? (
          <a
            key={it.label}
            href={it.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={it.label}
            title={it.label}
            className="inline-flex items-center justify-center p-1"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={it.icon}
              alt={it.label}
              /*
                Icon styling:
                - 12px (h-3 w-3) for flagged small icons to align height with text
                - Default 16px for others
                - Avoid `invert` for white PNGs to keep their original look
              */
              className={`${it.small ? "h-3 w-3" : "h-4 w-4"} opacity-90 transition-opacity hover:opacity-100
                ${it.noInvert ? "" : "invert"}`}
              loading="lazy"
            />
          </a>
        ) : (
          <span
            key={it.label}
            aria-label={`${it.label} unavailable`}
            title={`${it.label} unavailable`}
            className="inline-flex cursor-not-allowed items-center justify-center p-1"
          >
            <img
              src={it.icon}
              alt={it.label}
              className={`${it.small ? "h-3 w-3" : "h-4 w-4"} opacity-30 ${it.noInvert ? "" : "invert"}`}
              loading="lazy"
            />
          </span>
        ),
      )}

      {/* Copy CA button: minimal monospace text that copies the contract address */}
      {contractAddress && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            handleCopyCA();
          }}
          aria-label="Copy contract address"
          title="Copy CA"
          className="inline-flex items-center justify-center p-1 font-mono text-[10px] text-white transition-colors
            hover:text-white"
        >
          {copied ? (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              className="h-3.5 w-3.5 text-emerald-300"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <title>Copied</title>
              <path d="M5 10l3 3 7-7" />
            </svg>
          ) : (
            "CA"
          )}
        </button>
      )}
    </div>
  );
};
