import { useInfiniteQuery } from "@tanstack/react-query";
import apiClient from "../api/client";

export function useLiveTokens() {
  return useInfiniteQuery({
    queryKey: ["live-coins"],
    queryFn: async ({ pageParam = 0 }) => {
      const response = await apiClient.get(`/token-info/live-tokens?offset=${pageParam}`);
      const json = response.data;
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
