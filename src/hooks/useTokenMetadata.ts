import { useQueries } from "@tanstack/react-query";

const DEV_BASE = "/livestream";
const PROD_BASE = "https://livestream-api.pump.fun";
const BASE = import.meta.env.DEV ? DEV_BASE : PROD_BASE;

export function useTokenMetadata(mints: string[]) {
  return useQueries({
    queries: mints.map((mint) => ({
      queryKey: ["livestream-meta", mint],
      queryFn: async () => {
        const res = await fetch(`${BASE}/livestream?mintId=${encodeURIComponent(mint)}`, {
          credentials: "omit",
        });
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
