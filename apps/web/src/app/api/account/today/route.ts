// DELETE /api/account/today — delete today's data (§29)

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { ok, unauthorized } from "@/lib/api";

export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const url = new URL(req.url);
  const day = url.searchParams.get("day") ?? new Date().toISOString().slice(0, 10);
  const d = new Date(day);
  d.setHours(0, 0, 0, 0);
  const end = new Date(d);
  end.setHours(23, 59, 59, 999);

  const events = await db.event.updateMany({
    where: { userId: user.id, startTime: { gte: d, lte: end } },
    data: { isDeleted: true },
  });
  const memories = await db.memory.updateMany({
    where: { userId: user.id, createdAt: { gte: d, lte: end } },
    data: { isDeleted: true },
  });
  const browserEvents = await db.browserEvent.deleteMany({
    where: { userId: user.id, visitedAt: { gte: d, lte: end } },
  });

  await db.auditLog.create({
    data: { userId: user.id, action: "delete_today", resourceType: "user", resourceId: user.id, metadata: JSON.stringify({ day }) },
  });
  return ok({ eventsSoftDeleted: events.count, memoriesSoftDeleted: memories.count, browserEventsDeleted: browserEvents.count });
}
