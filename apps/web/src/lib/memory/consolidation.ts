// MemoryOS — Entity resolution, memory deduplication, conflict resolution (§17, §18, §19)
// All operations are user-scoped.

import { db } from "@/lib/db";
import type { EntityType, Provenance } from "@/lib/types";
import { getEmbeddingProvider, cosineSimilarity } from "@/lib/ai/provider";

// ─── Entity resolution ──────────────────────────────────────────────────────

export async function resolveEntity(
  userId: string,
  type: EntityType,
  name: string,
): Promise<{ id: string; created: boolean }> {
  const cleaned = name.trim();
  if (!cleaned) throw new Error("Entity name cannot be empty");

  // Try exact match first (case-insensitive — but SQLite Prisma doesn't support `mode: insensitive`,
  // so we do a manual case-insensitive lookup via equals() with the trimmed name).
  // First, case-sensitive fast path.
  let existing = await db.entity.findFirst({
    where: { userId, entityType: type, name: cleaned },
  });
  if (!existing) {
    // Fallback: find all of this type and compare case-insensitively in JS.
    const candidates = await db.entity.findMany({
      where: { userId, entityType: type },
      select: { id: true, name: true },
    });
    const match = candidates.find((c) => c.name.toLowerCase() === cleaned.toLowerCase());
    if (match) existing = match;
  }
  if (existing) return { id: existing.id, created: false };

  // Create the typed row first, then the Entity that references it.
  const capType = type.charAt(0).toUpperCase() + type.slice(1);
  // Prisma model delegate name
  const modelMap: Record<EntityType, "person" | "project" | "place" | "topic" | "organization"> = {
    person: "person",
    project: "project",
    place: "place",
    topic: "topic",
    organization: "organization",
    object: "person", // fallback — objects are not separately modeled in MVP
  };

  // Create Entity first so we can FK to it.
  const entity = await db.entity.create({
    data: { userId, entityType: type, name: cleaned },
  });

  const delegate = db[modelMap[type]];
  await (delegate as { create: (args: { data: { entityId: string; userId: string; name: string } }) => Promise<unknown> }).create({
    data: { entityId: entity.id, userId, name: cleaned },
  });

  return { id: entity.id, created: true };
}

export async function linkEntityToEvent(entityId: string, eventId: string, role = "subject") {
  await db.entityEvent.upsert({
    where: { entityId_eventId_role: { entityId, eventId, role } },
    update: {},
    create: { entityId, eventId, role },
  });
}

export async function linkEntityToMemory(entityId: string, memoryId: string) {
  await db.entityMemory.upsert({
    where: { entityId_memoryId: { entityId, memoryId } },
    update: {},
    create: { entityId, memoryId },
  });
}

// ─── Memory deduplication (§17) ──────────────────────────────────────────────
// Do NOT blindly append duplicate memories. If a similar semantic memory exists,
// update lastActivityAt, activityCount, and append the new event reference instead.

export async function findDuplicateMemory(
  userId: string,
  content: string,
  memoryType: string,
  threshold = 0.85,
): Promise<{ id: string; similarity: number } | null> {
  const embedding = await getEmbeddingProvider().embed(content);
  const candidateMemories = await db.memory.findMany({
    where: { userId, memoryType, isDeleted: false },
    select: { id: true, embedding: true, content: true },
    take: 500,
  });

  let best: { id: string; similarity: number } | null = null;
  for (const m of candidateMemories) {
    if (!m.embedding) continue;
    const stored = parseEmbedding(m.embedding);
    if (stored.length !== embedding.length) continue;
    const sim = cosineSimilarity(stored, embedding);
    if (!best || sim > best.similarity) best = { id: m.id, similarity: sim };
    if (sim >= threshold) break;
  }
  if (best && best.similarity >= threshold) return best;
  return null;
}

export async function upsertMemory(params: {
  userId: string;
  memoryType: string;
  content: string;
  importance: number;
  confidence: number;
  source: string;
  provenance: Provenance;
  eventId?: string;
  entityIds?: string[];
}): Promise<{ id: string; created: boolean; updated: boolean }> {
  const dup = await findDuplicateMemory(params.userId, params.content, params.memoryType);
  if (dup) {
    // Update existing memory: bump activity, attach event if new.
    const existing = await db.memory.findUnique({
      where: { id: dup.id },
      select: { eventId: true, activityCount: true },
    });
    const patch: Record<string, unknown> = {
      lastActivityAt: new Date(),
      activityCount: (existing?.activityCount ?? 1) + 1,
      importance: Math.max(params.importance, 0.6), // consolidated memories trend upward
    };
    if (params.eventId && !existing?.eventId) patch.eventId = params.eventId;
    await db.memory.update({ where: { id: dup.id }, data: patch });
    if (params.entityIds) {
      for (const eid of params.entityIds) await linkEntityToMemory(eid, dup.id);
    }
    return { id: dup.id, created: false, updated: true };
  }

  const embedding = await getEmbeddingProvider().embed(params.content);
  const memory = await db.memory.create({
    data: {
      userId: params.userId,
      memoryType: params.memoryType,
      content: params.content,
      eventId: params.eventId ?? null,
      importance: params.importance,
      confidence: params.confidence,
      source: params.source,
      provenance: JSON.stringify(params.provenance),
      embedding: JSON.stringify(embedding),
      lastActivityAt: new Date(),
      lastAccessedAt: new Date(),
    },
  });
  if (params.entityIds) {
    for (const eid of params.entityIds) await linkEntityToMemory(eid, memory.id);
  }
  return { id: memory.id, created: true, updated: false };
}

// ─── Conflict resolution (§18) ────────────────────────────────────────────────
// Store conflicting memories instead of silently overwriting. Mark both with hasConflict=true.

export async function detectAndFlagConflict(
  userId: string,
  newMemory: { id: string; content: string },
): Promise<boolean> {
  // Heuristic: same memoryType, semantic similarity > 0.85 but content text differs non-trivially.
  // E.g. "Rahul's birthday is June 3" vs "Rahul's birthday is June 4".
  const embedding = await getEmbeddingProvider().embed(newMemory.content);
  const others = await db.memory.findMany({
    where: { userId, isDeleted: false, id: { not: newMemory.id } },
    select: { id: true, embedding: true, content: true },
    take: 200,
  });
  let conflicted = false;
  for (const o of others) {
    if (!o.embedding) continue;
    const stored = parseEmbedding(o.embedding);
    if (stored.length !== embedding.length) continue;
    const sim = cosineSimilarity(stored, embedding);
    if (sim >= 0.85 && sim < 0.98) {
      // Likely a conflicting fact about the same subject. Mark both.
      await db.memory.update({
        where: { id: newMemory.id },
        data: { hasConflict: true, conflictNote: `Conflicts with memory ${o.id} (sim=${sim.toFixed(2)})` },
      });
      await db.memory.update({
        where: { id: o.id },
        data: { hasConflict: true, conflictNote: `Conflicts with memory ${newMemory.id} (sim=${sim.toFixed(2)})` },
      });
      conflicted = true;
    }
  }
  return conflicted;
}

// ─── Temporal query helpers (§19) ──────────────────────────────────────────────

export interface TemporalQuery {
  before?: Date;
  after?: Date;
  sameDay?: Date;
  between?: { start: Date; end: Date };
  first?: boolean; // earliest
  last?: boolean;  // most recent
}

export function applyTemporalQuery(where: Record<string, unknown>, q: TemporalQuery): Record<string, unknown> {
  if (q.before) where.startTime = { ...(where.startTime as object | undefined), lt: q.before };
  if (q.after) where.startTime = { ...(where.startTime as object | undefined), gt: q.after };
  if (q.sameDay) {
    const start = new Date(q.sameDay);
    start.setHours(0, 0, 0, 0);
    const end = new Date(q.sameDay);
    end.setHours(23, 59, 59, 999);
    where.startTime = { gte: start, lte: end };
  }
  if (q.between) {
    where.startTime = { gte: q.between.start, lte: q.between.end };
  }
  return where;
}

// ─── Utilities ────────────────────────────────────────────────────────────────

function parseEmbedding(s: string): number[] {
  try {
    return JSON.parse(s) as number[];
  } catch {
    return [];
  }
}

export function serializeEmbedding(v: number[]): string {
  return JSON.stringify(v);
}
