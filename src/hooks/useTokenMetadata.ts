import { useQueries } from "@tanstack/react-query";

import { API_URL } from "../constants/api";

export function useTokenMetadata(mints: string[]) {
  return useQueries({
    queries: mints.map((mint) => ({
      queryKey: ["livestream-meta", mint],
      queryFn: async () => {
        const res = await fetch(`${API_URL}/token-info/livestream-meta/${encodeURIComponent(mint)}`);
        if (!res.ok) throw new Error("failed to fetch livestream meta");
        return res.json();
      },
      staleTime: Infinity,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      enabled: Boolean(mint),
    })),
  });
}
