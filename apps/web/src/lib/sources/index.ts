// MemoryOS — Concrete DataSources
// §10: Browser, Manual, Voice, Image are fully implemented. Gmail/Calendar/GitHub/YouTube are stubs.

import type { BrowserEventInput, BrowserSession, Provenance, SourceType } from "@/lib/types";
import type { CollectResult, DataSource, NormalizedInput, RawInput } from "./data-source";
import { getEmbeddingProvider } from "@/lib/ai/provider";

// ─── Browser source ──────────────────────────────────────────────────────────

export class BrowserSource implements DataSource {
  readonly type: SourceType = "browser";
  readonly displayName = "Browser Activity";
  readonly description =
    "Collects user-authorized metadata about page visits: URL, domain, title, timestamp, duration. Never collects passwords, cookies, form contents, or payment data.";

  async connect(): Promise<void> {
    /* Browser source is pull-based via the extension's POST /api/browser-events endpoint. */
  }
  async disconnect(): Promise<void> {}

  async collect(): Promise<CollectResult> {
    // In this MVP, the browser extension pushes events into the API as they happen.
    // Background jobs then sessionize them. This method is a no-op stub for parity with the interface.
    return { rawEvents: [] };
  }

  normalize(raw: RawInput): NormalizedInput {
    const p = raw.payload as { url: string; domain: string; title: string; visitedAt: string; durationSec: number };
    return {
      sourceType: "browser",
      text: `Visited ${p.domain} — ${p.title} (${p.url}) for ${p.durationSec}s`,
      occurredAt: new Date(p.visitedAt),
      provenance: raw.provenance,
      rawPayload: raw.payload,
    };
  }
}

// ─── Manual memory source ─────────────────────────────────────────────────────

export class ManualSource implements DataSource {
  readonly type: SourceType = "manual";
  readonly displayName = "Manual Memory";
  readonly description = "Manually typed memories: 'I just met Rahul for dinner.'";

  async connect(): Promise<void> {}
  async disconnect(): Promise<void> {}
  async collect(): Promise<CollectResult> {
    return { rawEvents: [] };
  }

  normalize(raw: RawInput): NormalizedInput {
    const p = raw.payload as { text: string; occurredAt?: string };
    return {
      sourceType: "manual",
      text: p.text,
      occurredAt: p.occurredAt ? new Date(p.occurredAt) : raw.occurredAt,
      provenance: raw.provenance,
      rawPayload: raw.payload,
    };
  }
}

// ─── Voice source ─────────────────────────────────────────────────────────────

export class VoiceSource implements DataSource {
  readonly type: SourceType = "voice";
  readonly displayName = "Voice Memory";
  readonly description = "Records and transcribes voice notes, then extracts events from the transcript.";

  async connect(): Promise<void> {}
  async disconnect(): Promise<void> {}
  async collect(): Promise<CollectResult> {
    return { rawEvents: [] };
  }

  normalize(raw: RawInput): NormalizedInput {
    const p = raw.payload as { transcript: string; occurredAt?: string; audioStorageKey?: string };
    return {
      sourceType: "voice",
      text: p.transcript,
      occurredAt: p.occurredAt ? new Date(p.occurredAt) : raw.occurredAt,
      media: p.audioStorageKey
        ? [{ type: "audio", storageKey: p.audioStorageKey, mimeType: "audio/webm" }]
        : undefined,
      provenance: raw.provenance,
      rawPayload: raw.payload,
    };
  }
}

// ─── Image source ──────────────────────────────────────────────────────────────

export class ImageSource implements DataSource {
  readonly type: SourceType = "image";
  readonly displayName = "Image Memory";
  readonly description = "Uploads images and uses a vision model to extract scene context, OCR text, and person candidates.";

  async connect(): Promise<void> {}
  async disconnect(): Promise<void> {}
  async collect(): Promise<CollectResult> {
    return { rawEvents: [] };
  }

  normalize(raw: RawInput): NormalizedInput {
    const p = raw.payload as {
      storageKey: string;
      mimeType: string;
      description: string;
      occurredAt?: string;
    };
    return {
      sourceType: "image",
      text: p.description,
      occurredAt: p.occurredAt ? new Date(p.occurredAt) : raw.occurredAt,
      media: [{ type: "image", storageKey: p.storageKey, mimeType: p.mimeType }],
      provenance: raw.provenance,
      rawPayload: raw.payload,
    };
  }
}

// ─── Stubs (Gmail, Calendar, GitHub, YouTube) ────────────────────────────────
// These implement the interface so the architecture can be extended later without
// touching the pipeline. They throw "not implemented" until the integration is built.

abstract class StubSource implements DataSource {
  abstract readonly type: SourceType;
  abstract readonly displayName: string;
  readonly description = "Planned integration. Not yet implemented in MVP.";

  async connect(): Promise<void> {
    throw new Error(`${this.displayName} integration is not implemented yet.`);
  }
  async disconnect(): Promise<void> {}
  async collect(): Promise<CollectResult> {
    return { rawEvents: [] };
  }
  normalize(raw: RawInput): NormalizedInput {
    return {
      sourceType: this.type,
      text: JSON.stringify(raw.payload),
      occurredAt: raw.occurredAt,
      provenance: raw.provenance,
      rawPayload: raw.payload,
    };
  }
}

export class GmailSource extends StubSource {
  readonly type = "email";
  readonly displayName = "Gmail";
}
export class CalendarSource extends StubSource {
  readonly type = "calendar";
  readonly displayName = "Google Calendar";
}
export class GitHubSource extends StubSource {
  readonly type = "github";
  readonly displayName = "GitHub";
}
export class YouTubeSource extends StubSource {
  readonly type = "youtube";
  readonly displayName = "YouTube";
}

// ─── Register all sources ─────────────────────────────────────────────────────

import { registerDataSource } from "./data-source";

export function registerAllSources() {
  registerDataSource(new BrowserSource());
  registerDataSource(new ManualSource());
  registerDataSource(new VoiceSource());
  registerDataSource(new ImageSource());
  registerDataSource(new GmailSource());
  registerDataSource(new CalendarSource());
  registerDataSource(new GitHubSource());
  registerDataSource(new YouTubeSource());
}

// ─── Browser sessionization (§12) ────────────────────────────────────────────
// Raw browser events → noise filtering → domain grouping → temporal grouping → sessions.
// Sessions become candidates for the LLM extraction step. We never send raw events to an LLM.

export interface SessionizationConfig {
  maxGapMs: number;          // merge events within the same domain if gap <= this
  minSessionDurationSec: number; // sessions shorter than this are dropped
  maxEventsPerSession: number;  // cap session size
}

export const DEFAULT_SESSION_CONFIG: SessionizationConfig = {
  maxGapMs: 5 * 60 * 1000,       // 5 minutes
  minSessionDurationSec: 30,
  maxEventsPerSession: 200,
};

export function sessionizeBrowserEvents(
  events: BrowserEventInput[],
  config: SessionizationConfig = DEFAULT_SESSION_CONFIG,
): BrowserSession[] {
  if (events.length === 0) return [];

  const sorted = [...events].sort(
    (a, b) => new Date(a.visitedAt).getTime() - new Date(b.visitedAt).getTime(),
  );

  // ── Step 1: noise filtering — drop extremely short visits to noisy domains
  const NOISE_DOMAINS = new Set([
    "google.com",
    "google.co.in",
    "bing.com",
    "duckduckgo.com",
    "localhost",
  ]);
  const filtered = sorted.filter(
    (e) => e.durationSec >= 3 || !NOISE_DOMAINS.has(e.domain),
  );

  // ── Step 2: domain grouping + temporal grouping → sessions
  const sessions: BrowserSession[] = [];
  let current: BrowserSession | null = null;

  for (const ev of filtered) {
    const ts = new Date(ev.visitedAt);
    if (current) {
      const gap = ts.getTime() - current.endTime.getTime();
      const sameDomain = current.domain === ev.domain;
      if (sameDomain && gap <= config.maxGapMs) {
        current.events.push(ev);
        current.endTime = ts;
        current.totalDurationSec += ev.durationSec;
        // Prefer the title with the longest duration (proxy for "main page").
        if (ev.durationSec > 0 && ev.title.length > current.title.length) {
          current.title = ev.title;
          current.url = ev.url;
        }
        continue;
      }
      sessions.push(current);
      current = null;
    }
    current = {
      id: `sess_${ts.getTime()}_${ev.domain}`,
      domain: ev.domain,
      startTime: ts,
      endTime: ts,
      totalDurationSec: ev.durationSec,
      events: [ev],
      title: ev.title,
      url: ev.url,
    };
  }
  if (current) sessions.push(current);

  // ── Step 3: candidate filtering — drop trivial sessions
  return sessions.filter((s) => {
    if (s.totalDurationSec < config.minSessionDurationSec) return false;
    if (s.events.length > config.maxEventsPerSession) return false;
    return true;
  });
}

// ─── Embeddings for session text (used by retrieval) ──────────────────────────

export async function sessionEmbedding(session: BrowserSession): Promise<number[]> {
  const text = `Domain: ${session.domain}. Title: ${session.title}. Duration: ${session.totalDurationSec}s.`;
  return getEmbeddingProvider().embed(text);
}

export function sessionToProvenance(session: BrowserSession): Provenance {
  return {
    sourceType: "browser",
    sourceIds: session.events.map((_, i) => `${session.id}#${i}`),
    confidence: 0.7,
    generatedBy: "sessionizer",
    note: `Derived from ${session.events.length} raw browser events.`,
  };
}
