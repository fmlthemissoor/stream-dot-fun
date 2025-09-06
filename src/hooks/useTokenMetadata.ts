import { useQueries } from "@tanstack/react-query";
import apiClient from "../api/client";

export function useTokenMetadata(mints: string[]) {
  return useQueries({
    queries: mints.map((mint) => ({
      queryKey: ["livestream-meta", mint],
      queryFn: async () => {
        const response = await apiClient.get(`/token-info/livestream-meta/${encodeURIComponent(mint)}`);
        return response.data;
      },
      staleTime: Infinity,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      enabled: Boolean(mint),
    })),
  });
}
