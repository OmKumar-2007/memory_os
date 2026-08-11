// GET /api/people — list people

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { ok, unauthorized } from "@/lib/api";

export async function GET(_req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const people = await db.person.findMany({
    where: { userId: user.id },
    orderBy: { name: "asc" },
    include: { entity: { include: { eventLinks: true } } },
  });
  const out = people.map((p) => ({
    id: p.id,
    name: p.name,
    email: p.email,
    phone: p.phone,
    notes: p.notes,
    firstMetAt: p.firstMetAt?.toISOString() ?? null,
    eventCount: p.entity?.eventLinks?.length ?? 0,
    entityId: p.entityId,
  }));
  return ok({ people: out });
}
