// MemoryOS Browser Extension — Background service worker (Manifest V3)
// Captures user-authorized metadata only: URL, domain, title, visit duration.
// NEVER captures: passwords, cookies, auth tokens, form contents, payment info.

import { getConfig, setConfig, type ExtensionConfig, DEFAULT_CONFIG } from "./config.js";

// ─── State per tab ──────────────────────────────────────────────────────────

interface TabState {
  url: string;
  domain: string;
  title: string;
  visitedAt: number; // ms epoch
  lastActiveAt: number;
  durationAccumulatorMs: number;
  pendingFlushTimer?: number;
}

const tabState = new Map<number, TabState>();

const EXCLUDED_DEFAULT = new Set([
  "bank.com",
  "paypal.com",
  "1password.com",
  "lastpass.com",
  "bitwarden.com",
  "accounts.google.com",
  "login.microsoftonline.com",
  "signin.aws.amazon.com",
]);

function domainFromUrl(url: string): string {
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

function isExcluded(domain: string, cfg: ExtensionConfig): boolean {
  if (EXCLUDED_DEFAULT.has(domain)) return true;
  if (cfg.excludedDomains?.some((d) => d.toLowerCase() === domain)) return true;
  return false;
}

// ─── Event handlers ──────────────────────────────────────────────────────────

chrome.tabs.onActivated.addListener((activeInfo) => {
  void onTabActivated(activeInfo.tabId);
});

chrome.tabs.onUpdated.addListener((tabId, change, tab) => {
  if (change.url || change.title) {
    void onTabUpdated(tabId, tab);
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  void flushTab(tabId);
  tabState.delete(tabId);
});

chrome.windows.onFocusChanged.addListener((windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    // Browser lost focus — flush all tabs so durations are accurate.
    for (const id of tabState.keys()) void flushTab(id);
  } else {
    chrome.tabs.query({ active: true, windowId }, (tabs) => {
      if (tabs[0]) void onTabActivated(tabs[0].id!);
    });
  }
});

// Idle detection — flush tabs when user is idle.
chrome.idle?.onStateChanged?.addListener((state) => {
  if (state === "idle" || state === "locked") {
    for (const id of tabState.keys()) void flushTab(id);
  }
});

// Periodic flush via alarms (Manifest V3 service workers can be killed).
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "memoryos-flush") {
    for (const id of tabState.keys()) void flushTab(id);
  }
});

chrome.runtime.onInstalled.addListener(async () => {
  await setConfig(DEFAULT_CONFIG);
  chrome.alarms.create("memoryos-flush", { periodInMinutes: 1 });
});

// ─── Core logic ──────────────────────────────────────────────────────────────

async function onTabActivated(tabId: number) {
  const cfg = await getConfig();
  if (cfg.paused) return;

  // Mark previously active tab's duration end.
  for (const [id, s] of tabState.entries()) {
    if (id !== tabId) {
      s.durationAccumulatorMs += Date.now() - s.lastActiveAt;
      s.lastActiveAt = Date.now();
    }
  }

  const tab = await chrome.tabs.get(tabId).catch(() => null);
  if (!tab?.url || !tab.url.startsWith("http")) return;

  const domain = domainFromUrl(tab.url);
  if (!domain || isExcluded(domain, cfg)) return;

  tabState.set(tabId, {
    url: tab.url,
    domain,
    title: tab.title ?? "",
    visitedAt: Date.now(),
    lastActiveAt: Date.now(),
    durationAccumulatorMs: 0,
  });
}

async function onTabUpdated(tabId: number, tab: chrome.tabs.Tab | undefined) {
  if (!tab?.url || !tab.url.startsWith("http")) return;
  const cfg = await getConfig();
  if (cfg.paused) return;
  const domain = domainFromUrl(tab.url);
  if (!domain || isExcluded(domain, cfg)) return;

  const existing = tabState.get(tabId);
  if (existing && existing.domain === domain) {
    existing.title = tab.title ?? existing.title;
    existing.url = tab.url;
    return;
  }

  // Different domain — flush old, start new.
  if (existing) void flushTab(tabId);
  tabState.set(tabId, {
    url: tab.url,
    domain,
    title: tab.title ?? "",
    visitedAt: Date.now(),
    lastActiveAt: Date.now(),
    durationAccumulatorMs: 0,
  });
}

async function flushTab(tabId: number) {
  const state = tabState.get(tabId);
  if (!state) return;

  // Final duration = accumulated + time since lastActiveAt
  const durationMs = state.durationAccumulatorMs + (Date.now() - state.lastActiveAt);
  const durationSec = Math.round(durationMs / 1000);

  // Only send if meaningful (>= 3 seconds)
  if (durationSec >= 3) {
    const event = {
      url: state.url,
      domain: state.domain,
      title: state.title,
      visitedAt: new Date(state.visitedAt).toISOString(),
      durationSec,
    };
    await sendToApi(event).catch((err) => {
      console.warn("[MemoryOS] send failed", err);
    });
  }

  // Reset accumulator
  state.durationAccumulatorMs = 0;
  state.lastActiveAt = Date.now();
}

async function sendToApi(event: {
  url: string;
  domain: string;
  title: string;
  visitedAt: string;
  durationSec: number;
}) {
  const cfg = await getConfig();
  const endpoint = cfg.apiUrl.replace(/\/$/, "") + "/api/browser-events";
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ events: [event] }),
  });
  if (!res.ok) {
    console.warn(`[MemoryOS] API returned ${res.status}`);
  }
}

// ─── Message handlers (from popup) ──────────────────────────────────────────

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  (async () => {
    switch (msg?.type) {
      case "get-status": {
        const cfg = await getConfig();
        sendResponse({
          ok: true,
          data: {
            paused: cfg.paused,
            apiUrl: cfg.apiUrl,
            excludedDomains: cfg.excludedDomains,
            activeTabs: tabState.size,
          },
        });
        break;
      }
      case "pause": {
        const cfg = await getConfig();
        await setConfig({ ...cfg, paused: true });
        sendResponse({ ok: true });
        break;
      }
      case "resume": {
        const cfg = await getConfig();
        await setConfig({ ...cfg, paused: false });
        sendResponse({ ok: true });
        break;
      }
      case "set-config": {
        const cfg = await getConfig();
        await setConfig({ ...cfg, ...msg.config });
        sendResponse({ ok: true });
        break;
      }
      case "remember-this": {
        // Quick capture from popup — sends a manual memory.
        const cfg = await getConfig();
        const endpoint = cfg.apiUrl.replace(/\/$/, "") + "/api/memories/manual";
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ text: msg.text }),
        });
        const json = await res.json();
        sendResponse(json);
        break;
      }
      default:
        sendResponse({ ok: false, error: "unknown message" });
    }
  })();
  return true; // async
});
