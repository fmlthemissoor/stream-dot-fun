import { useInfiniteQuery } from "@tanstack/react-query";

const BASE_URL = "/pumpapi/coins/currently-live?limit=48&sort=currently_live&order=DESC&includeNsfw=true";

export function useLiveTokens() {
  return useInfiniteQuery({
    queryKey: ["live-coins"],
    queryFn: async ({ pageParam = 0 }) => {
      const res = await fetch(`${BASE_URL}&offset=${pageParam}`, {
        headers: { accept: "application/json" },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const batch: any[] = Array.isArray(json) ? json : json.coins || [];
      return {
        batch,
        nextOffset: batch.length === 48 ? pageParam + 48 : undefined,
      } as const;
    },
    getNextPageParam: (last) => last.nextOffset,
    initialPageParam: 0,
    refetchInterval: 15_000,
    staleTime: 15_000,
  });
}
