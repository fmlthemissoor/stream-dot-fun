import { useQueries } from "@tanstack/react-query";

export function useTokenMetadata(mints: string[]) {
  return useQueries({
    queries: mints.map((mint) => ({
      queryKey: ["livestream-meta", mint],
      queryFn: async () => {
        const res = await fetch(`"https://livestream-api.pump.fun"/livestream?mintId=${encodeURIComponent(mint)}`, {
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
