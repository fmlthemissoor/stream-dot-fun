import { useAuth0 } from "@auth0/auth0-react";
import { useEffect, useState } from "react";
import { FaTrash, FaSave, FaFolderOpen } from "react-icons/fa";
import { createSavedConfig, deleteSavedConfig, getSavedConfig, getSavedConfigs } from "../../api/savedWidgetConfig";
import { requireEmailVerification } from "../../auth/config";
import { SavedWidgetConfigData, SavedWidgetConfigListItem } from "../../types/saved-widget-config";

interface SavedConfigsManagerProps {
  currentConfig: SavedWidgetConfigData;
  onLoadConfig: (config: SavedWidgetConfigData) => void;
}

export const SavedConfigsManager = ({ currentConfig, onLoadConfig }: SavedConfigsManagerProps) => {
  const { user, isAuthenticated, isLoading, loginWithRedirect } = useAuth0();
  const [savedConfigs, setSavedConfigs] = useState<SavedWidgetConfigListItem[]>([]);
  const [isLoadingConfigs, setIsLoadingConfigs] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveConfigName, setSaveConfigName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [showSaveForm, setShowSaveForm] = useState(false);

  const isEmailVerified = user?.email_verified === true;
  const canUseFeature = isAuthenticated && (!requireEmailVerification || isEmailVerified);

  // Load saved configs on mount
  useEffect(() => {
    if (canUseFeature) {
      loadSavedConfigs();
    }
  }, [canUseFeature]);

  const loadSavedConfigs = async () => {
    setIsLoadingConfigs(true);
    setError(null);
    try {
      const configs = await getSavedConfigs();
      setSavedConfigs(configs);
    } catch (err: any) {
      console.error("Failed to load saved configs:", err);
      setError(err.message || "Failed to load saved configurations");
    } finally {
      setIsLoadingConfigs(false);
    }
  };

  const handleSave = async () => {
    if (!saveConfigName.trim()) {
      setError("Please enter a name for this configuration");
      return;
    }

    setIsSaving(true);
    setError(null);
    setSuccessMessage(null);

    try {
      await createSavedConfig({
        configName: saveConfigName.trim(),
        widgetType: "market_cap",
        configData: currentConfig,
      });

      setSuccessMessage(`Configuration "${saveConfigName}" saved successfully!`);
      setSaveConfigName("");
      setShowSaveForm(false);
      await loadSavedConfigs();

      // Clear success message after 3 seconds
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err: any) {
      console.error("Failed to save config:", err);
      setError(err.message || "Failed to save configuration");
    } finally {
      setIsSaving(false);
    }
  };

  const handleLoad = async (configId: string) => {
    setError(null);
    setSuccessMessage(null);
    try {
      const config = await getSavedConfig(configId);
      onLoadConfig(config.configData);
      setSuccessMessage(`Configuration "${config.configName}" loaded!`);
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err: any) {
      console.error("Failed to load config:", err);
      setError(err.message || "Failed to load configuration");
    }
  };

  const handleDelete = async (configId: string, configName: string) => {
    if (!confirm(`Are you sure you want to delete "${configName}"?`)) {
      return;
    }

    setError(null);
    try {
      await deleteSavedConfig(configId);
      setSuccessMessage(`Configuration "${configName}" deleted!`);
      await loadSavedConfigs();
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err: any) {
      console.error("Failed to delete config:", err);
      setError(err.message || "Failed to delete configuration");
    }
  };

  // Not authenticated
  if (isLoading) {
    return (
      <div className="rounded-xl border border-config-form-border bg-config-form-bg p-6 shadow-xl">
        <div className="text-center text-white">Loading...</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="rounded-xl border border-config-form-border bg-config-form-bg p-6 shadow-xl">
        <h2 className="mb-4 text-xl font-semibold text-white">Save & Load Configurations</h2>
        <p className="mb-4 text-sm text-gray-300">
          Save your widget configurations and access them anytime by logging in.
        </p>
        <button
          onClick={() => loginWithRedirect()}
          className="w-full rounded bg-custom-pink px-4 py-2 font-semibold text-white transition-colors
            hover:bg-custom-pink/80"
        >
          Log In to Save Configs
        </button>
      </div>
    );
  }

  // Email not verified (only show if email verification is required)
  if (requireEmailVerification && !isEmailVerified) {
    return (
      <div className="rounded-xl border border-yellow-600 bg-yellow-900/20 p-6 shadow-xl">
        <h2 className="mb-4 text-xl font-semibold text-yellow-200">Save & Load Configurations</h2>
        <p className="mb-2 text-sm font-semibold text-yellow-200">Email Verification Required</p>
        <p className="text-sm text-yellow-300">
          Please verify your email address to save configurations. Check your inbox for the verification link from
          Auth0.
        </p>
      </div>
    );
  }

  // Authenticated & verified
  return (
    <div className="space-y-6 rounded-xl border border-config-form-border bg-config-form-bg p-6 shadow-xl">
      <h2 className="text-xl font-semibold text-white">Save & Load Configurations</h2>

      {/* Error/Success Messages */}
      {error && (
        <div className="rounded border border-red-600 bg-red-900/20 p-3 text-sm text-red-200">
          <strong>Error:</strong> {error}
        </div>
      )}
      {successMessage && (
        <div className="rounded border border-green-600 bg-green-900/20 p-3 text-sm text-green-200">
          {successMessage}
        </div>
      )}

      {/* Save Section */}
      <div>
        {!showSaveForm ? (
          <button
            onClick={() => setShowSaveForm(true)}
            className="flex items-center justify-center space-x-2 rounded-lg bg-custom-pink px-6 py-3 font-semibold
              text-white transition-colors hover:bg-custom-pink/80"
          >
            <FaSave />
            <span>Save Current Configuration</span>
          </button>
        ) : (
          <div className="space-y-3 rounded-lg border border-config-input-border bg-config-input-bg p-4">
            <div>
              <input
                type="text"
                placeholder="Enter configuration name..."
                className="input w-full rounded-lg border border-config-input-border bg-black/30 text-white
                  placeholder-config-placeholder-text focus:border-custom-pink focus:outline-none"
                value={saveConfigName}
                onChange={(e) => setSaveConfigName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSave();
                  if (e.key === "Escape") {
                    setShowSaveForm(false);
                    setSaveConfigName("");
                    setError(null);
                  }
                }}
                autoFocus
              />
              <p className="mt-1.5 text-xs text-gray-400">
                Each configuration must have a unique name. Press Enter to save, Esc to cancel.
              </p>
            </div>
            <div className="flex space-x-2">
              <button
                onClick={handleSave}
                disabled={isSaving || !saveConfigName.trim()}
                className="flex-1 rounded bg-custom-pink px-4 py-2 text-sm font-semibold text-white transition-colors
                  hover:bg-custom-pink/80 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSaving ? "Saving..." : "Save"}
              </button>
              <button
                onClick={() => {
                  setShowSaveForm(false);
                  setSaveConfigName("");
                  setError(null);
                }}
                className="rounded border border-white/30 px-4 py-2 text-sm text-white transition-colors
                  hover:bg-white/10"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Load Section */}
      <div>
        <h3 className="mb-3 flex items-center space-x-2 text-lg font-semibold text-white">
          <FaFolderOpen />
          <span>Your Saved Configurations</span>
        </h3>

        {isLoadingConfigs ? (
          <div className="text-center text-sm text-gray-400">Loading...</div>
        ) : savedConfigs.length === 0 ? (
          <p className="text-sm text-gray-400">No saved configurations yet. Save your first one above!</p>
        ) : (
          <div className="space-y-2">
            {savedConfigs.map((config) => (
              <div
                key={config.id}
                className="flex items-center justify-between rounded-lg border border-config-input-border
                  bg-config-input-bg p-3 transition-colors hover:border-custom-pink/50"
              >
                <div className="flex-1">
                  <div className="font-medium text-white">{config.configName}</div>
                  <div className="text-xs text-gray-400">
                    Updated: {new Date(config.updatedAt).toLocaleDateString()}
                  </div>
                </div>
                <div className="flex space-x-2">
                  <button
                    onClick={() => handleLoad(config.id)}
                    className="rounded bg-custom-pink/20 px-3 py-1.5 text-sm text-white transition-colors
                      hover:bg-custom-pink"
                    title="Load this configuration"
                  >
                    Load
                  </button>
                  <button
                    onClick={() => handleDelete(config.id, config.configName)}
                    className="rounded bg-red-900/20 px-2 py-1.5 text-white transition-colors hover:bg-red-600"
                    title="Delete this configuration"
                  >
                    <FaTrash size="0.875em" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
