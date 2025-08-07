import React, { useEffect, useState } from "react";

interface LiveCoin {
  address: string;
  name: string;
  usd_market_cap: number;
  thumbnail?: string;
  description?: string;
  num_participants?: number;
  firstLivedAt?: number; // unix ms
}

const BASE_URL = "/pumpapi/coins/currently-live?limit=48&sort=currently_live&order=DESC&includeNsfw=false";

export const Explore = () => {
  const [streams, setStreams] = useState<LiveCoin[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<string>("newest"); // newest, oldest, viewers-desc, viewers-asc, mc-desc, mc-asc
  const [query, setQuery] = useState<string>("");

  useEffect(() => {
    const fetchStreams = async (showLoader = false) => {
      if (showLoader) setIsLoading(true);
      try {
        // fetch all pages
        let offset = 0;
        let aggregated: any[] = [];
        while (true) {
          const url = `${BASE_URL}&offset=${offset}`;
          const res = await fetch(url, { headers: { accept: "application/json" } });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.json();
          const batch: any[] = Array.isArray(data) ? data : data.coins || [];
          aggregated = aggregated.concat(batch);
          if (batch.length < 48) break; // last page
          offset += 48;
          if (offset > 480) break; // safety limit to avoid huge loops
        }

        // Merge: prepend new streams not already in state, keep up to 120
        setStreams((prev) => {
          const seen = new Set(prev.map((p) => p.address));
          const newItems = aggregated.filter((c) => !seen.has(c.address));
          const merged = [...newItems, ...prev];
          return merged.slice(0, 120);
        });
      } catch (e: any) {
        console.error(e);
        setError(e.message || "Failed to load live streams");
      } finally {
        if (showLoader) setIsLoading(false);
      }
    };

    fetchStreams(true);

    // optional: poll every 30s
    const id = setInterval(() => fetchStreams(false), 30000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="container mx-auto max-w-7xl px-4 py-12">
      <h1 className="mb-8 text-center text-3xl font-extrabold text-white sm:text-4xl">Live Tokens</h1>

      {isLoading && (
        <div className="flex justify-center">
          <span className="loading loading-spinner loading-lg text-white"></span>
        </div>
      )}

      {error && <p className="text-center text-red-400">{error}</p>}

      {/* Controls */}
      {!isLoading && !error && (
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex w-full max-w-sm items-center gap-2">
            <input
              type="text"
              placeholder="Search token…"
              className="input input-sm flex-1 rounded-lg border border-config-input-border bg-config-input-bg text-sm
                text-white placeholder-config-placeholder-text focus:border-custom-pink focus:outline-none"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select
            className="select select-sm w-40 rounded-lg border border-config-input-border bg-config-input-bg text-sm
              text-white focus:border-custom-pink focus:outline-none"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="viewers-desc">Viewers ↓</option>
            <option value="viewers-asc">Viewers ↑</option>
            <option value="mc-desc">MC ↓</option>
            <option value="mc-asc">MC ↑</option>
          </select>
        </div>
      )}

      {!isLoading && !error && (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
          {streams
            .filter((s) => s.name.toLowerCase().includes(query.toLowerCase()))
            .slice()
            .sort((a, b) => {
              switch (sort) {
                case "viewers-desc":
                  return (b.num_participants ?? 0) - (a.num_participants ?? 0);
                case "viewers-asc":
                  return (a.num_participants ?? 0) - (b.num_participants ?? 0);
                case "mc-desc":
                  return b.usd_market_cap - a.usd_market_cap;
                case "mc-asc":
                  return a.usd_market_cap - b.usd_market_cap;
                case "oldest":
                  return (a.firstLivedAt ?? 0) - (b.firstLivedAt ?? 0);
                case "newest":
                default:
                  return (b.firstLivedAt ?? 0) - (a.firstLivedAt ?? 0);
              }
            })
            .map((s) => (
              <div
                key={s.address}
                className="flex min-h-[220px] flex-col rounded-2xl border border-white/20 bg-black p-4 shadow-lg"
              >
                {/* Thumbnail */}
                {s.thumbnail ? (
                  <img src={s.thumbnail} alt={s.name} className="mb-3 h-32 w-full rounded-lg object-cover" />
                ) : (
                  <div
                    className="mb-3 flex h-32 w-full items-center justify-center rounded-lg bg-config-form-bg
                      text-gray-500"
                  >
                    No Image
                  </div>
                )}

                {/* Name & MC */}
                <div className="mb-1 flex items-center justify-between">
                  <span className="max-w-[70%] truncate font-bold text-white">{s.name || "Unnamed"}</span>
                  <span className="text-xs font-semibold text-custom-pink">
                    MC{" "}
                    {Intl.NumberFormat("en-US", {
                      notation: "compact",
                      maximumFractionDigits: 1,
                    }).format(s.usd_market_cap)}
                  </span>
                </div>

                {/* Description */}
                <p className="mb-3 line-clamp-2 text-sm text-gray-400">{s.description || "No description"}</p>

                {/* Footer metrics */}
                <div className="mt-auto flex items-center gap-4 text-xs text-gray-500">
                  <span>👥 {s.num_participants ?? 0}</span>
                  {s.firstLivedAt && <span>{Math.floor((Date.now() - s.firstLivedAt) / 1000 / 60)}m ago</span>}
                </div>
              </div>
            ))}
          {streams.length === 0 && (
            <p className="col-span-full text-center text-gray-400">No live streams right now.</p>
          )}
        </div>
      )}
    </div>
  );
};
