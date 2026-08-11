# MemoryOS Browser Extension

Chrome Manifest V3 extension that captures user-authorized browser activity for MemoryOS.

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

## Default excluded domains

```
bank.com
paypal.com
1password.com
lastpass.com
bitwarden.com
accounts.google.com
login.microsoftonline.com
```

You can extend this list in the extension popup → "Excluded domains".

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
3. Enable **Developer mode** (top right)
4. Click **Load unpacked**
5. Select the `apps/extension/dist/` folder
6. Pin the MemoryOS icon to your toolbar

## Privacy modes

The popup provides:

- **Pause / Resume** — immediately halts all capture (no new events are recorded until you resume)
- **Excluded domains** — never collect any data on these domains
- **Quick capture** — type a memory in the popup and it gets stored as a manual memory

## How it works

The service worker listens to `chrome.tabs.onActivated`, `onUpdated`, `onRemoved`, and `chrome.windows.onFocusChanged` events. For each navigation, it builds a `TabState` entry tracking when the user became active. When the user navigates away, closes the tab, or the browser loses focus, the extension flushes a single `BrowserEvent` to your MemoryOS API at `POST /api/browser-events`.

Events shorter than 3 seconds are dropped. Sessions shorter than 60 seconds are not sent to the LLM extraction pipeline. The sessionizer on the server side further groups them.

## Architecture

```
[Tab events] → [background.ts service worker] → [tabState Map]
                                                       ↓
                                              [flushTab()]
                                                       ↓
                                       POST /api/browser-events
                                                       ↓
                                       [MemoryOS sessionizer + extractor]
```
