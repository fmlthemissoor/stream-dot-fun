import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "https://api.streamdotfun.com/v1";

export interface Asset {
  id: string;
  name: string;
}

interface HeliusResponse {
  jsonrpc: string;
  id: string;
  result: {
    total: number;
    limit: number;
    page: number;
    items: { id: string; content: { metadata: { name: string } } }[];
  };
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

  console.log(`Fetching Helius assets from API for ${creatorAddress}`);
  try {
    const response = await axios.post(
      import.meta.env.VITE_SOLANA_RPC_HOST,
      {
        jsonrpc: "2.0",
        id: "1",
        method: "getAssetsByCreator",
        params: {
          creatorAddress,
          page: 1,
          limit: 5,
        },
      },
      {
        headers: {
          "Content-Type": "application/json",
        },
      },
    );

    const data: HeliusResponse = response.data;
    const assets = data.result.items
      .filter((item) => item.content?.metadata?.name)
      .map((asset) => ({
        id: asset.id,
        name: asset.content.metadata.name,
      }));

    const cachePayload: CachedHeliusAssetsResponse = {
      timestamp: Date.now(),
      data: assets,
    };
    sessionStorage.setItem(cacheKey, JSON.stringify(cachePayload));

    return assets;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response) {
      console.error("Helius API Error:", error.response.data);
      throw error.response.data;
    }
    console.error("An unexpected error occurred while fetching from Helius API.", error);
    throw new Error("Failed to fetch assets from Helius API.");
  }
};

// TODO: add caching?
export const getOldAssetsByCreator = async (walletAddress: string): Promise<Asset[]> => {
  const url = `${API_URL}/token-info/by-wallet/${walletAddress}`;
  console.log(`Fetching token info from the backend for wallet address ${walletAddress}`);

  try {
    const response = await axios.get(url);

    return response.data.data.tokens.map((token: any) => ({
      id: token.token_address,
      name: token.symbol,
    }));
  } catch (error) {
    if (axios.isAxiosError(error) && error.response) {
      console.error("Backend proxy API Error:", error.response.data);
      throw error.response.data;
    }
    console.error("An unexpected error occurred while fetching from backend proxy API.", error);
    throw new Error("Failed to fetch assets from backend proxy API.");
  }
};

export const getPumpTokenInfo = async (mintAddress: string): Promise<any> => {
  const url = `${API_URL}/token-info/by-mint/${mintAddress}`;
  console.log(`Fetching pump.fun token info from the backend for mint address ${mintAddress}`);

  try {
    const response = await axios.get(url);
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response) {
      console.error("Backend proxy API Error fetching pump.fun data:", error.response.data);
      throw error.response.data;
    }
    console.error("An unexpected error occurred while fetching pump.fun data from backend proxy API.", error);
    throw new Error("Failed to fetch pump.fun data from backend proxy API.");
  }
};
