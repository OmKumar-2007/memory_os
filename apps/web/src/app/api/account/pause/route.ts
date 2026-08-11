// POST /api/account/pause — pause/resume all collection (§29)

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { ok, unauthorized, badRequest } from "@/lib/api";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => ({}));
  const action = body.action as "pause" | "resume" | undefined;
  if (!action || !["pause", "resume"].includes(action)) return badRequest("action must be pause or resume");

  const enabled = action === "resume";
  const updated = await db.source.updateMany({
    where: { userId: user.id },
    data: { enabled },
  });
  await db.auditLog.create({
    data: { userId: user.id, action, resourceType: "sources", resourceId: "all", metadata: "{}" },
  });
  return ok({ action, sourcesUpdated: updated.count });
}
