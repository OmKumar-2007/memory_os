// MemoryOS — Hybrid retrieval (§20)
// Combines vector similarity + keyword search + metadata + temporal + entity filters.

import { db } from "@/lib/db";
import { getEmbeddingProvider, cosineSimilarity } from "@/lib/ai/provider";
import { applyTemporalQuery, type TemporalQuery } from "@/lib/memory/consolidation";
import type { ChatCitation, RetrievalResult } from "@/lib/types";

export interface RetrievalQuery {
  userId: string;
  text: string;
  before?: Date;
  after?: Date;
  sameDay?: Date;
  between?: { start: Date; end: Date };
  entityIds?: string[];
  limit?: number;
}

export async function hybridRetrieve(q: RetrievalQuery): Promise<RetrievalResult[]> {
  const limit = q.limit ?? 20;
  const embedding = await getEmbeddingProvider().embed(q.text);

  // ── Build candidate set
  const where: Record<string, unknown> = { userId: q.userId, isDeleted: false };
  applyTemporalQuery(where, {
    before: q.before,
    after: q.after,
    sameDay: q.sameDay,
    between: q.between,
  });

  if (q.entityIds && q.entityIds.length > 0) {
    where.entityLinks = { some: { entityId: { in: q.entityIds } } };
  }

  const [memories, events] = await Promise.all([
    db.memory.findMany({
      where,
      include: { entityLinks: { include: { entity: true } } },
      take: 200,
      orderBy: { lastActivityAt: "desc" },
    }),
    db.event.findMany({
      where: { userId: q.userId, isDeleted: false },
      include: { entityLinks: { include: { entity: true } } },
      take: 200,
      orderBy: { startTime: "desc" },
    }),
  ]);

  const results: RetrievalResult[] = [];

  // ── Score memories by cosine sim + keyword overlap + recency
  for (const m of memories) {
    if (!m.embedding) continue;
    const stored = parseEmbedding(m.embedding);
    if (stored.length !== embedding.length) continue;
    const vecSim = cosineSimilarity(stored, embedding);
    const keywordScore = keywordOverlap(q.text, m.content);
    const recencyBoost = recencyFactor(m.lastActivityAt);
    const finalScore = 0.6 * vecSim + 0.25 * keywordScore + 0.15 * recencyBoost;
    results.push({
      type: "memory",
      id: m.id,
      content: m.content,
      score: finalScore,
      startTime: m.lastActivityAt,
      provenance: safeJsonParse(m.provenance),
      metadata: {
        memoryType: m.memoryType,
        importance: m.importance,
        hasConflict: m.hasConflict,
        entityLinks: m.entityLinks.map((el) => ({ id: el.entity.id, name: el.entity.name, type: el.entity.entityType })),
      },
    });
  }

  // ── Score events similarly (events have no embedding; use keyword + entity overlap)
  for (const e of events) {
    const text = `${e.title} ${e.description ?? ""}`;
    const keywordScore = keywordOverlap(q.text, text);
    const recencyBoost = recencyFactor(e.startTime);
    const importanceBoost = e.importanceScore;
    const finalScore = 0.6 * keywordScore + 0.25 * recencyBoost + 0.15 * importanceBoost;
    results.push({
      type: "event",
      id: e.id,
      content: text,
      score: finalScore,
      startTime: e.startTime,
      provenance: safeJsonParse(e.provenance),
      metadata: {
        eventType: e.eventType,
        importance: e.importanceScore,
        entityLinks: e.entityLinks.map((el) => ({ id: el.entity.id, name: el.entity.name, type: el.entity.entityType })),
      },
    });
  }

  // Sort, cap, return.
  results.sort((a, b) => b.score - a.score);
  return results.slice(0, limit);
}

// ─── Query classification (cheap rule-based, §20) ─────────────────────────────

export interface QueryClassification {
  temporal?: TemporalQuery;
  entityNames?: string[];
  isQuestion: boolean;
  isLookup: boolean;
}

export function classifyQuery(query: string): QueryClassification {
  const q = query.toLowerCase();
  const now = new Date();
  const result: QueryClassification = { isQuestion: false, isLookup: false };

  if (/\b(what|when|who|where|how|why|did|do|does)\b/.test(q) || q.includes("?")) {
    result.isQuestion = true;
  }
  if (/\b(show|list|find|give me|search)\b/.test(q)) {
    result.isLookup = true;
  }

  // Temporal keywords
  const temporal: TemporalQuery = {};
  if (/\byesterday\b/.test(q)) temporal.sameDay = new Date(now.getTime() - 24 * 3600 * 1000);
  if (/\btoday\b/.test(q)) temporal.sameDay = now;
  if (/\blast week\b/.test(q) || /\bthis week\b/.test(q)) {
    temporal.between = { start: new Date(now.getTime() - 7 * 24 * 3600 * 1000), end: now };
  }
  if (/\blast weekend\b/.test(q)) {
    const sat = new Date(now);
    sat.setDate(sat.getDate() - ((sat.getDay() + 1) % 7));
    const sun = new Date(sat);
    sun.setDate(sun.getDate() + 1);
    temporal.between = { start: sat, end: sun };
  }
  if (/\blast month\b/.test(q)) {
    temporal.between = { start: new Date(now.getFullYear(), now.getMonth() - 1, 1), end: now };
  }
  if (/\blast semester\b/.test(q)) {
    temporal.between = { start: new Date(now.getFullYear(), now.getMonth() - 6, 1), end: now };
  }
  if (/\bfirst\b/.test(q)) temporal.first = true;
  if (/\blast\b/.test(q) || /\bmost recent\b/.test(q)) temporal.last = true;

  if (Object.keys(temporal).length) result.temporal = temporal;

  // Entity detection (capitalized words) — naive but works for MVP.
  const matches = query.match(/\b[A-Z][a-zA-Z]+\b/g) ?? [];
  result.entityNames = matches.filter((m) => !["I", "The", "What", "When", "Where", "Who", "Show", "Today", "Yesterday"].includes(m));
  return result;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function parseEmbedding(s: string): number[] {
  try {
    return JSON.parse(s) as number[];
  } catch {
    return [];
  }
}

function safeJsonParse<T>(s: string | null | undefined): T | undefined {
  if (!s) return undefined;
  try {
    return JSON.parse(s) as T;
  } catch {
    return undefined;
  }
}

function keywordOverlap(query: string, content: string): number {
  const qTokens = tokenize(query);
  const cTokens = new Set(tokenize(content));
  if (qTokens.length === 0) return 0;
  let hit = 0;
  for (const t of qTokens) if (cTokens.has(t)) hit++;
  return hit / qTokens.length;
}

function tokenize(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2);
}

function recencyFactor(date: Date): number {
  const ageDays = (Date.now() - date.getTime()) / (24 * 3600 * 1000);
  return Math.exp(-ageDays / 30); // half-life ~ 3 weeks
}

export async function toCitations(results: RetrievalResult[]): Promise<ChatCitation[]> {
  const ids = { memory: [] as string[], event: [] as string[] };
  for (const r of results) ids[r.type].push(r.id);
  const memories = ids.memory.length
    ? await db.memory.findMany({ where: { id: { in: ids.memory } } })
    : [];
  const events = ids.event.length
    ? await db.event.findMany({ where: { id: { in: ids.event } } })
    : [];

  const out: ChatCitation[] = [];
  for (const r of results) {
    if (r.type === "memory") {
      const m = memories.find((x) => x.id === r.id);
      if (m) {
        out.push({
          type: "memory",
          id: m.id,
          title: m.content.split("\n")[0].slice(0, 80),
          snippet: m.content.slice(0, 200),
          startTime: m.lastActivityAt?.toISOString(),
          sourceType: m.source,
          confidence: m.confidence,
        });
      }
    } else {
      const e = events.find((x) => x.id === r.id);
      if (e) {
        out.push({
          type: "event",
          id: e.id,
          title: e.title,
          snippet: (e.description ?? "").slice(0, 200),
          startTime: e.startTime?.toISOString(),
          sourceType: e.sourceType,
          confidence: e.confidenceScore,
        });
      }
    }
  }
  return out;
}
