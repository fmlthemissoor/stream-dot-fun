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
  // Transform camelCase to snake_case for backend
  const payload = {
    config_name: data.configName,
    widget_type: data.widgetType || "market_cap",
    config_version: data.configVersion || 1,
    config_data: data.configData,
  };

  const response = await apiClient.post<any>(BASE_PATH + "/", payload);

  // Transform snake_case response back to camelCase
  return {
    id: response.data.id,
    configName: response.data.config_name,
    widgetType: response.data.widget_type,
    configVersion: response.data.config_version,
    configData: response.data.config_data,
    updatedAt: response.data.updated_at,
  };
};

/**
 * Get all saved configurations for the current user
 */
export const getSavedConfigs = async (): Promise<SavedWidgetConfigListItem[]> => {
  const response = await apiClient.get<any[]>(BASE_PATH + "/");

  // Transform snake_case to camelCase
  return response.data.map((item: any) => ({
    id: item.id,
    configName: item.config_name,
    widgetType: item.widget_type,
    updatedAt: item.updated_at,
  }));
};

/**
 * Get a specific saved configuration by ID
 */
export const getSavedConfig = async (configId: string): Promise<SavedWidgetConfig> => {
  const response = await apiClient.get<any>(`${BASE_PATH}/${configId}`);

  // Transform snake_case to camelCase
  return {
    id: response.data.id,
    configName: response.data.config_name,
    widgetType: response.data.widget_type,
    configVersion: response.data.config_version,
    configData: response.data.config_data,
    updatedAt: response.data.updated_at,
  };
};

/**
 * Update an existing saved configuration
 */
export const updateSavedConfig = async (
  configId: string,
  data: SavedWidgetConfigUpdate,
): Promise<SavedWidgetConfig> => {
  // Transform camelCase to snake_case for backend
  const payload: any = {};
  if (data.configName !== undefined) payload.config_name = data.configName;
  if (data.configVersion !== undefined) payload.config_version = data.configVersion;
  if (data.configData !== undefined) payload.config_data = data.configData;

  const response = await apiClient.put<any>(`${BASE_PATH}/${configId}`, payload);

  // Transform snake_case response back to camelCase
  return {
    id: response.data.id,
    configName: response.data.config_name,
    widgetType: response.data.widget_type,
    configVersion: response.data.config_version,
    configData: response.data.config_data,
    updatedAt: response.data.updated_at,
  };
};

/**
 * Delete a saved configuration
 */
export const deleteSavedConfig = async (configId: string): Promise<void> => {
  await apiClient.delete(`${BASE_PATH}/${configId}`);
};
