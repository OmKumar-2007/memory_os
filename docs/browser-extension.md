# MemoryOS — Browser Extension

A Chrome Manifest V3 extension that captures user-authorized browser activity for MemoryOS.

## What it captures

- URL, domain, page title
- Visit timestamp
- Active time on the page (duration)
- Tab activation / focus changes

## What it NEVER captures

- Passwords
- Cookies
- Authentication tokens
- Form contents (including search queries, comment fields, message bodies)
- Payment information
- Private keys
- Clipboard contents

The extension only listens to `chrome.tabs` events. It does not inject content scripts into pages and does not read DOM. There is no way for it to access form fields, payment info, or auth tokens.

## Build

```bash
cd apps/extension
npm install
npm run build
```

The build output is in `apps/extension/dist/`.

## Load into Chrome

1. Run `npm run build` in `apps/extension/`
2. Open `chrome://extensions/`
3. Enable **Developer mode** (top right toggle)
4. Click **Load unpacked**
5. Select the `apps/extension/dist/` folder
6. Pin the MemoryOS icon to your toolbar

## Configure

Click the MemoryOS icon to open the popup:

- **Pause / Resume** — immediately halts all capture
- **Quick capture** — type a memory in the popup; it gets stored as a manual memory via `POST /api/memories/manual`
- **Excluded domains** — never collect any data on these domains (one per line)

The API URL defaults to `http://localhost:3000` — change it by editing the popup config (saved to `chrome.storage.local`).

## Architecture

```
[chrome.tabs events]
        ↓
[background.ts service worker]
        ↓
[tabState Map<tabId, TabState>]
        ↓
[flushTab() on navigation / focus change / alarm]
        ↓
POST /api/browser-events
        ↓
[MemoryOS sessionizer + extractor pipeline]
```

### Sessionization (server-side, §12)

Raw browser events are noisy. The server:

1. Filters out trivial visits (< 3 seconds, noisy domains like google.com)
2. Groups by domain + temporal proximity (5-minute gap threshold)
3. Drops sessions shorter than 30 seconds
4. Sends only meaningful sessions to the LLM extraction step (sessions ≥ 60 seconds)

```
50 browser events → 8 sessions → 3 meaningful activities
```

### Privacy filter (client + server)

The client-side filter checks against the user's excluded domains list before sending.
The server-side filter (`POST /api/browser-events`) double-checks:

- Refuses events from excluded domains
- Refuses events where the user has disabled the browser source
- Truncates titles to 500 chars
- Validates URL scheme (must be `http://` or `https://`)
- Only stores the schema fields (url, domain, title, visitedAt, durationSec) — never accepts additional fields

## Service worker lifecycle (Manifest V3)

Manifest V3 service workers can be killed by Chrome at any time. To handle this:

- Tab state is held in-memory; on worker restart, in-flight state is lost (acceptable — sessions are flushed every minute via `chrome.alarms`)
- `chrome.alarms.create("memoryos-flush", { periodInMinutes: 1 })` triggers periodic flushes
- `chrome.idle.onStateChanged` flushes all tabs when the user goes idle

## Permissions

| Permission | Why |
|------------|-----|
| `tabs` | Listen to navigation events, read URL/title |
| `storage` | Persist config (API URL, excluded domains, paused state) |
| `activeTab` | Read the active tab's URL/title on activation |
| `alarms` | Periodic flush timer |

We deliberately do **not** request:
- `cookies` — we don't need cookies
- `webRequest` / `webRequestBlocking` — we don't intercept requests
- `contentSettings` — we don't modify browser settings
- `history` — we only track active tab focus, not browser history
- `clipboardRead` — never
- `<all_urls>` host permission — we only request specific hosts
