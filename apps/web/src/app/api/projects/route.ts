import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { ok, unauthorized } from "@/lib/api";

export async function GET(_req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const projects = await db.project.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
    include: { entity: { include: { eventLinks: true } } },
  });
  const out = projects.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    status: p.status,
    startedAt: p.startedAt?.toISOString() ?? null,
    eventCount: p.entity?.eventLinks?.length ?? 0,
    entityId: p.entityId,
  }));
  return ok({ projects: out });
}
