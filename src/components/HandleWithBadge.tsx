/*
  HandleWithBadge
  ----------------
  Renders a creator handle (e.g., @alice) with an optional green
  outlined verification badge to the left. Keeps single-line layout
  and supports a surrounding tooltip in parent when needed.
*/
import React from "react";

export function HandleWithBadge({
  handle,
  verified,
}: {
  /** Creator username (minus the leading @). */
  handle: string;
  /** Whether to show the green outlined verified badge. */
  verified?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-1">
      {verified && (
        <svg
          viewBox="0 0 20 20"
          className="h-3.5 w-3.5 text-emerald-300"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <title>Verified creator</title>
          <circle cx="10" cy="10" r="8" />
          <path d="M6 10l2 2 5-5" />
        </svg>
      )}
      <span className={verified ? "text-emerald-300" : ""}>@{handle}</span>
    </span>
  );
}
