// MemoryOS Browser Extension — configuration persisted in chrome.storage.local

export interface ExtensionConfig {
  apiUrl: string;
  paused: boolean;
  excludedDomains: string[];
}

export const DEFAULT_CONFIG: ExtensionConfig = {
  apiUrl: "http://localhost:3000",
  paused: false,
  excludedDomains: [
    "bank.com",
    "paypal.com",
    "1password.com",
    "lastpass.com",
    "bitwarden.com",
    "accounts.google.com",
    "login.microsoftonline.com",
  ],
};

export async function getConfig(): Promise<ExtensionConfig> {
  return new Promise((resolve) => {
    chrome.storage.local.get("memoryos_config", (res) => {
      const stored = res.memoryos_config as Partial<ExtensionConfig> | undefined;
      resolve({ ...DEFAULT_CONFIG, ...(stored ?? {}) });
    });
  });
}

export async function setConfig(cfg: ExtensionConfig): Promise<void> {
  return new Promise((resolve) => {
    chrome.storage.local.set({ memoryos_config: cfg }, () => resolve());
  });
}
