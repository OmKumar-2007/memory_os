# MemoryOS — Privacy

> MemoryOS observes only the sources you authorize.

## What we collect

Only metadata that you explicitly authorize, from sources you explicitly enable:

| Source | What we collect | What we never collect |
|--------|------------------|----------------------|
| Browser | URL, domain, page title, visit timestamp, duration | passwords, cookies, auth tokens, form contents, payment info, private keys, clipboard |
| Manual | text you type into "Remember this" | — |
| Voice | audio recording, transcript | — |
| Image | image bytes, vision-extracted description | — |
| Calendar | event title, time, location, attendees (planned) | event body, attachments |
| Gmail | message metadata, sender, subject, timestamp (planned) | message body, attachments |
| GitHub | commits, PRs, issues (planned) | code contents, secrets |
| YouTube | watched videos, watch duration (planned) | — |

## What we never collect (across all sources)

- Passwords
- Cookies
- Authentication tokens
- Payment information
- Form contents (search queries, comment fields, message bodies, etc.)
- Clipboard contents
- Private keys / cryptographic secrets

The Chrome extension explicitly filters these out before sending any data.

## Default excluded domains

The browser extension refuses to collect any data on these domains by default:

```
bank.com
paypal.com
1password.com
lastpass.com
bitwarden.com
accounts.google.com
login.microsoftonline.com
signin.aws.amazon.com
```

Users can extend this list in the extension popup.

## User controls

All of these are implemented as real backend behavior — not placeholder buttons:

| Action | Where | API |
|--------|-------|-----|
| Toggle individual sources | Settings → Data Sources | `PATCH /api/sources` |
| Pause all collection | Settings → Collection control | `POST /api/account/pause { action: "pause" }` |
| Resume collection | Settings → Collection control | `POST /api/account/pause { action: "resume" }` |
| Edit excluded domains | Settings → Browser exclusions | `PATCH /api/sources { sourceType: "browser", config: { excludedDomains: [...] } }` |
| Delete today's data | Settings → Your data | `DELETE /api/account/today` |
| Export all data (JSON) | Settings → Your data | `GET /api/export` |
| Delete account permanently | Settings → Danger zone | `DELETE /api/account` |
| Edit any memory | Memories → click memory → Edit | `PATCH /api/memories/:id` |
| Delete any memory | Memories → click memory → Delete | `DELETE /api/memories/:id` |
| Edit any event | Timeline → ⋯ → Edit | `PATCH /api/events/:id` |
| Delete any event | Timeline → ⋯ → Delete | `DELETE /api/events/:id` |

## Audit trail

Every mutation (create / update / delete / export / pause / resume / source toggle) is recorded in the `AuditLog` table and visible at the **Audit Log** tab.

## AI usage transparency

Every AI call (chat, vision, ASR, embedding) is recorded in `AiUsageLog` with:
- provider
- model
- input/output token counts
- cost in USD
- latency in milliseconds
- success/failure
- error message (if any)

You can fetch your usage stats at `/api/ai-usage`.

## Provenance

Every memory and event has a `provenance` field documenting:
- `sourceType` — where the data came from
- `sourceIds` — IDs of the raw inputs that produced this memory
- `confidence` — 0..1 (1.0 = explicit user statement, 0.5 = inferred from browsing)
- `generatedBy` — gemini | openai | user | sessionizer | extraction-pipeline
- `model` — which model was used
- `note` — human-readable explanation

You can inspect provenance for any event via the ⋯ menu → "View provenance".

## Anti-hallucination

The chat system prompt explicitly forbids the LLM from inventing personal history:

```
- Never use outside knowledge about the user's life.
- If the evidence does not cover the question, say so explicitly.
- Do not invent dialogue, emotions, dates, people, places, or events.
- Cite the evidence indices like [1], [2] inline where the claim comes from.
- Mark anything inferred (not directly stated in evidence) with "(inferred)".
```

If the LLM cannot find supporting evidence, it responds with:
> "I don't have enough information in your memories to answer that."

Every chat reply shows:
- The number of memories/events it's based on
- Expandable evidence citations
- Uncertainty markers when present

## Data retention

- **Hard delete** — only triggered by:
  - "Delete today's data" (raw browser events hard-deleted; events/memories soft-deleted)
  - "Delete my account" (everything cascade-deleted; audit log entry retained without user reference)
- **Soft delete** — events and memories use `isDeleted` flags for user recoverability
- **Cleanup job** — `cleanup_expired_data` Celery task removes short-term memories past their TTL

## Data export

`GET /api/export` returns a single JSON object containing all of your:
- user profile
- events, memories, entities, media metadata
- people, projects, places, topics, organizations
- stories, sources, browser events, raw events
- audit log

You can download this from Settings → Your data → "Export all data (JSON)".
