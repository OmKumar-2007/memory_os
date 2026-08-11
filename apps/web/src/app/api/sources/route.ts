// GET /api/sources — list configured sources
// PATCH /api/sources — toggle / configure sources (§29)

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { ok, unauthorized, badRequest } from "@/lib/api";
import { listDataSources } from "@/lib/sources/data-source";

export async function GET(_req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  // All registered sources + the user's per-source config row (if any).
  const sources = listDataSources();
  const configured = await db.source.findMany({ where: { userId: user.id } });
  const map = new Map(configured.map((s) => [s.sourceType, s]));

  const out = sources.map((s) => ({
    type: s.type,
    displayName: s.displayName,
    description: s.description,
    enabled: map.get(s.type)?.enabled ?? false,
    config: map.get(s.type)?.config ?? "{}",
    lastSyncAt: map.get(s.type)?.lastSyncAt?.toISOString() ?? null,
  }));

  return ok({ sources: out });
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => ({}));
  const { sourceType, enabled, config } = body as {
    sourceType?: string;
    enabled?: boolean;
    config?: Record<string, unknown>;
  };
  if (!sourceType) return badRequest("sourceType is required");

  const updated = await db.source.upsert({
    where: { userId_sourceType: { userId: user.id, sourceType } },
    update: {
      ...(enabled !== undefined ? { enabled } : {}),
      ...(config !== undefined ? { config: JSON.stringify(config) } : {}),
    },
    create: {
      userId: user.id,
      sourceType,
      enabled: enabled ?? false,
      config: config ? JSON.stringify(config) : "{}",
    },
  });

  await db.auditLog.create({
    data: {
      userId: user.id,
      action: enabled ? "enable_source" : "disable_source",
      resourceType: "source",
      resourceId: sourceType,
      metadata: JSON.stringify({ enabled, config }),
    },
  });

  return ok({ source: updated });
}
