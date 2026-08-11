// GET /api/stories — list stories
// POST /api/stories/generate — generate a story for a period

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { ok, unauthorized, badRequest } from "@/lib/api";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const url = new URL(req.url);
  const type = url.searchParams.get("type"); // daily | weekly | monthly | yearly

  const where: Record<string, unknown> = { userId: user.id };
  if (type) where.storyType = type;

  const stories = await db.story.findMany({
    where,
    orderBy: { periodStart: "desc" },
    take: 50,
  });
  return ok({ stories });
}
