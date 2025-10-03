import axios from "axios";
import apiClient from "./client";

export interface Asset {
  id: string;
  name: string;
}

interface CachedHeliusAssetsResponse {
  timestamp: number;
  data: Asset[];
}

const CACHE_DURATION_MS = 15 * 60 * 1000; // 15 minutes

export const getAssetsByCreator = async (creatorAddress: string): Promise<Asset[]> => {
  const cacheKey = `helius-assets-${creatorAddress}`;

  const cachedDataString = sessionStorage.getItem(cacheKey);
  if (cachedDataString) {
    try {
      const cachedData: CachedHeliusAssetsResponse = JSON.parse(cachedDataString);
      if (Date.now() - cachedData.timestamp < CACHE_DURATION_MS) {
        console.log(`Returning cached Helius assets for ${creatorAddress}`);
        return cachedData.data;
      }
    } catch (e) {
      console.error("Failed to parse cached data, fetching from API", e);
      sessionStorage.removeItem(cacheKey);
    }
  }

  // console.log(`Fetching Helius assets from backend for ${creatorAddress}`);
  try {
    const response = await apiClient.get(`/token-info/assets/by-creator/${creatorAddress}`);
    const assets: Asset[] = response.data;

    const cachePayload: CachedHeliusAssetsResponse = {
      timestamp: Date.now(),
      data: assets,
    };
    sessionStorage.setItem(cacheKey, JSON.stringify(cachePayload));

    return assets;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response) {
      console.error("Backend API Error:", error.response.data);
      throw error.response.data;
    }
    console.error("An unexpected error occurred while fetching assets from backend API.", error);
    throw new Error("Failed to fetch assets from backend API.");
  }
};

// TODO: add caching?
export const getOldAssetsByCreator = async (walletAddress: string): Promise<Asset[]> => {
  // console.log(`Fetching token info from the backend for wallet address ${walletAddress}`);

  const response = await apiClient.get(`/token-info/by-wallet/${walletAddress}`);
  return response.data.data.tokens.map((token: any) => ({
    id: token.token_address,
    name: token.symbol,
  }));
};

export const getPumpTokenInfo = async (mintAddress: string): Promise<any> => {
  const response = await apiClient.get(`/token-info/by-mint/${mintAddress}`);
  return response.data;
};

export const getDexScreenerTokenInfo = async (mintAddress: string): Promise<{ marketCap: number }> => {
  const response = await apiClient.get(`/token-info/dexscreener/market-cap/${mintAddress}`);
  return response.data;
};
