// GET /api/timeline — grouped events for a day or date range

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { ok, unauthorized } from "@/lib/api";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const url = new URL(req.url);
  const day = url.searchParams.get("day"); // YYYY-MM-DD
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");

  let start: Date;
  let end: Date;
  if (day) {
    start = new Date(day);
    start.setHours(0, 0, 0, 0);
    end = new Date(start);
    end.setHours(23, 59, 59, 999);
  } else if (from && to) {
    start = new Date(from);
    end = new Date(to);
  } else {
    // Default: today
    start = new Date();
    start.setHours(0, 0, 0, 0);
    end = new Date();
    end.setHours(23, 59, 59, 999);
  }

  const events = await db.event.findMany({
    where: {
      userId: user.id,
      isDeleted: false,
      startTime: { gte: start, lte: end },
    },
    orderBy: { startTime: "asc" },
    include: { entityLinks: { include: { entity: true } }, media: true },
  });

  // Stats for the period.
  const meaningful = events.filter((e) => e.memoryDecision === "important" || e.memoryDecision === "long_term");
  const achievements = events.filter((e) => e.eventType === "achievement" || e.eventType === "milestone");
  const peopleSet = new Set<string>();
  for (const e of events) {
    for (const el of e.entityLinks) {
      if (el.entity.entityType === "person") peopleSet.add(el.entity.name);
    }
  }

  return ok({
    period: { start: start.toISOString(), end: end.toISOString() },
    events,
    stats: {
      total: events.length,
      meaningful: meaningful.length,
      achievements: achievements.length,
      people: Array.from(peopleSet),
    },
  });
}
