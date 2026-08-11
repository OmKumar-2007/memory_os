// GET /api/events — list events (optionally date-filtered)
// PATCH/DELETE /api/events/:id — update/delete a specific event
// POST /api/events — manually create an event (admin/debug)

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { ok, unauthorized, badRequest, notFound } from "@/lib/api";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const url = new URL(req.url);
  const day = url.searchParams.get("day"); // YYYY-MM-DD
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const limit = parseInt(url.searchParams.get("limit") ?? "100", 10);

  const where: Record<string, unknown> = { userId: user.id, isDeleted: false };
  if (day) {
    const d = new Date(day);
    d.setHours(0, 0, 0, 0);
    const end = new Date(d);
    end.setHours(23, 59, 59, 999);
    where.startTime = { gte: d, lte: end };
  } else if (from && to) {
    where.startTime = { gte: new Date(from), lte: new Date(to) };
  }

  const events = await db.event.findMany({
    where,
    orderBy: { startTime: "desc" },
    take: limit,
    include: { entityLinks: { include: { entity: true } }, media: true },
  });

  return ok({ events });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => ({}));
  if (!body.title || !body.startTime) return badRequest("title and startTime are required");

  const event = await db.event.create({
    data: {
      userId: user.id,
      title: body.title,
      description: body.description ?? null,
      eventType: body.eventType ?? "other",
      startTime: new Date(body.startTime),
      endTime: body.endTime ? new Date(body.endTime) : null,
      importanceScore: body.importanceScore ?? 0.5,
      confidenceScore: body.confidenceScore ?? 1.0,
      sourceType: body.sourceType ?? "user",
      memoryDecision: body.memoryDecision ?? "long_term",
      userEdited: true,
      provenance: JSON.stringify({ sourceType: "user", confidence: 1.0 }),
    },
  });

  return ok({ event });
}
