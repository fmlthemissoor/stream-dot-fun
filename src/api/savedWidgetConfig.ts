import apiClient from "./client";
import {
  SavedWidgetConfig,
  SavedWidgetConfigCreate,
  SavedWidgetConfigListItem,
  SavedWidgetConfigUpdate,
} from "../types/saved-widget-config";

const BASE_PATH = "/saved-configs";

/**
 * Create a new saved widget configuration
 */
export const createSavedConfig = async (data: SavedWidgetConfigCreate): Promise<SavedWidgetConfig> => {
  const response = await apiClient.post<SavedWidgetConfig>(BASE_PATH + "/", data);
  return response.data;
};

/**
 * Get all saved configurations for the current user
 */
export const getSavedConfigs = async (): Promise<SavedWidgetConfigListItem[]> => {
  const response = await apiClient.get<SavedWidgetConfigListItem[]>(BASE_PATH + "/");
  return response.data;
};

/**
 * Get a specific saved configuration by ID
 */
export const getSavedConfig = async (configId: string): Promise<SavedWidgetConfig> => {
  const response = await apiClient.get<SavedWidgetConfig>(`${BASE_PATH}/${configId}`);
  return response.data;
};

/**
 * Update an existing saved configuration
 */
export const updateSavedConfig = async (
  configId: string,
  data: SavedWidgetConfigUpdate,
): Promise<SavedWidgetConfig> => {
  const response = await apiClient.put<SavedWidgetConfig>(`${BASE_PATH}/${configId}`, data);
  return response.data;
};

/**
 * Delete a saved configuration
 */
export const deleteSavedConfig = async (configId: string): Promise<void> => {
  await apiClient.delete(`${BASE_PATH}/${configId}`);
};
