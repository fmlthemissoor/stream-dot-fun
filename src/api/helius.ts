export interface HeliusAsset {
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
  data: HeliusAsset[];
}

const CACHE_DURATION_MS = 15 * 60 * 1000; // 15 minutes

export const getAssetsByCreator = async (creatorAddress: string): Promise<HeliusAsset[]> => {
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
  const response = await fetch(import.meta.env.VITE_SOLANA_RPC_HOST, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: "streamdotfun",
      method: "getAssetsByCreator",
      params: {
        creatorAddress,
        page: 1,
        limit: 5,
      },
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    console.error("Helius API Error:", errorBody);
    throw new Error("Failed to fetch assets from Helius API.");
  }

  const data: HeliusResponse = await response.json();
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
};
