import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { ok, unauthorized, badRequest } from "@/lib/api";
import { upsertMemory, detectAndFlagConflict } from "@/lib/memory/consolidation";
import type { Provenance } from "@/lib/types";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const url = new URL(req.url);
  const limit = parseInt(url.searchParams.get("limit") ?? "100", 10);
  const memoryType = url.searchParams.get("type");

  const where: Record<string, unknown> = { userId: user.id, isDeleted: false };
  if (memoryType) where.memoryType = memoryType;

  const memories = await db.memory.findMany({
    where,
    orderBy: { lastActivityAt: "desc" },
    take: limit,
    include: { entityLinks: { include: { entity: true } }, event: true },
  });

  return ok({ memories });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => ({}));
  if (!body.content) return badRequest("content is required");

  const provenance: Provenance = body.provenance ?? { sourceType: "user", confidence: 1.0 };
  const result = await upsertMemory({
    userId: user.id,
    memoryType: body.memoryType ?? "episodic",
    content: body.content,
    importance: body.importance ?? 0.7,
    confidence: body.confidence ?? 1.0,
    source: body.source ?? "user",
    provenance,
    eventId: body.eventId,
    entityIds: body.entityIds,
  });

  // Conflict detection (§18) — only for newly created memories.
  if (result.created) {
    await detectAndFlagConflict(user.id, { id: result.id, content: body.content });
  }

  await db.auditLog.create({
    data: { userId: user.id, action: "create", resourceType: "memory", resourceId: result.id, metadata: JSON.stringify(body) },
  });

  const memory = await db.memory.findUnique({
    where: { id: result.id },
    include: { entityLinks: { include: { entity: true } }, event: true },
  });
  return ok({ memory, created: result.created, updated: result.updated });
}
