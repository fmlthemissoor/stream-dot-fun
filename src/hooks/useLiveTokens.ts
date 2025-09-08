import { useQuery } from "@tanstack/react-query";
import apiClient from "../api/client";

export function useLiveTokens() {
  return useQuery({
    queryKey: ["live-coins"],
    queryFn: async () => {
      const response = await apiClient.get(`/token-info/live-tokens`);
      const json = response.data;
      return Array.isArray(json) ? json : json.coins || [];
    },
    refetchInterval: 15_000,
    staleTime: 15_000,
  });
}
