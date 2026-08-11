// POST /api/browser-events — ingestion endpoint for the Chrome extension (§11)
// Body: { events: [{ url, domain, title, visitedAt, durationSec }] }
// Stores raw browser events for later sessionization + extraction.

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { ok, unauthorized, badRequest } from "@/lib/api";
import { sessionizeBrowserEvents } from "@/lib/sources";
import { extractEventFromInput, persistExtractedEvent } from "@/lib/pipeline/extraction";
import type { Provenance } from "@/lib/types";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => ({}));
  const events = body.events as Array<{
    url: string;
    domain: string;
    title: string;
    visitedAt: string;
    durationSec: number;
  }> | undefined;
  if (!Array.isArray(events) || events.length === 0) return badRequest("events[] required");

  // ── Privacy filter (§11) — refuse to store events from excluded domains
  const excluded = new Set([
    "bank.com",
    "bank.example.com",
    "password-manager.com",
    "1password.com",
    "lastpass.com",
    "bitwarden.com",
    "paypal.com",
  ]);
  // Also check the user's source config for an exclusion list.
  const sourceConfig = await db.source.findUnique({
    where: { userId_sourceType: { userId: user.id, sourceType: "browser" } },
  });
  if (sourceConfig?.config) {
    try {
      const cfg = JSON.parse(sourceConfig.config) as { excludedDomains?: string[] };
      if (Array.isArray(cfg.excludedDomains)) for (const d of cfg.excludedDomains) excluded.add(d.toLowerCase());
    } catch { /* ignore */ }
  }
  if (!sourceConfig?.enabled) {
    return ok({ accepted: 0, dropped: events.length, reason: "browser_source_disabled" });
  }

  const accepted: typeof events = [];
  const dropped: Array<{ url: string; reason: string }> = [];
  for (const ev of events) {
    const dom = ev.domain.toLowerCase();
    if (excluded.has(dom) || ev.url.startsWith("https://") === false && ev.url.startsWith("http://") === false) {
      dropped.push({ url: ev.url, reason: "excluded_or_invalid" });
      continue;
    }
    // Never store credentials/tokens/etc — we only accept the schema fields.
    accepted.push({
      url: ev.url,
      domain: ev.domain,
      title: ev.title.slice(0, 500),
      visitedAt: ev.visitedAt,
      durationSec: ev.durationSec,
    });
  }

  // Persist raw browser events.
  if (accepted.length > 0) {
    await db.browserEvent.createMany({
      data: accepted.map((e) => ({
        userId: user.id,
        url: e.url,
        domain: e.domain,
        title: e.title,
        visitedAt: new Date(e.visitedAt),
        durationSec: e.durationSec,
      })),
    });
  }

  // ── Sessionize (§12) and run extraction only on sessions that look meaningful.
  const sessions = sessionizeBrowserEvents(
    accepted.map((e) => ({
      url: e.url,
      domain: e.domain,
      title: e.title,
      visitedAt: e.visitedAt,
      durationSec: e.durationSec,
    })),
  );

  let extractedCount = 0;
  for (const session of sessions) {
    // Skip sessions shorter than 60s — they're not worth an LLM call.
    if (session.totalDurationSec < 60) continue;

    const provenance: Provenance = {
      sourceType: "browser",
      sourceIds: session.events.map((_, i) => `${session.id}#${i}`),
      confidence: 0.7,
      generatedBy: "sessionizer",
      note: `Derived from ${session.events.length} raw browser events on ${session.domain}`,
    };

    const normalized = {
      sourceType: "browser" as const,
      text: `Browser session on ${session.domain} — ${session.title}. Duration: ${session.totalDurationSec}s. URL: ${session.url}.`,
      occurredAt: session.startTime,
      provenance,
      rawPayload: { sessionId: session.id, domain: session.domain, title: session.title, durationSec: session.totalDurationSec },
    };

    try {
      const { extracted } = await extractEventFromInput(user.id, normalized);
      if (extracted && extracted.should_remember) {
        await persistExtractedEvent(user.id, normalized, extracted);
        extractedCount++;
      }
    } catch {
      // Don't let one bad session break ingestion.
    }
  }

  return ok({
    accepted: accepted.length,
    dropped: dropped.length,
    sessions: sessions.length,
    extracted: extractedCount,
  });
}
