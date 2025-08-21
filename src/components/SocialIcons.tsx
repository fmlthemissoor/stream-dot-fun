/*
  SocialIcons
  -----------
  Compact row of social icons (Website, X, Telegram). Always shows three
  icons in a consistent order. When a link is missing, the icon is
  greyed out and not clickable.
*/
import React from "react";

export type SocialLinks = {
  website?: string;
  x?: string;
  telegram?: string;
};

export const SocialIcons: React.FC<{ links: SocialLinks }> = ({ links }) => {
  const items = [
    { label: "Website", icon: "/images/icon_website.svg", href: links.website },
    { label: "X", icon: "/images/icon_twitter.svg", href: links.x },
    { label: "Telegram", icon: "/images/icon_telegram.svg", href: links.telegram },
  ];
  return (
    <div className="mt-1 flex items-center gap-2">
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
          >
            <img
              src={it.icon}
              alt={it.label}
              className="h-4 w-4 opacity-90 invert transition-opacity hover:opacity-100"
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
            <img src={it.icon} alt={it.label} className="h-4 w-4 opacity-30 invert" loading="lazy" />
          </span>
        ),
      )}
    </div>
  );
};
