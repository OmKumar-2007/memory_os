// GET /api/export — export all user data as JSON (§29)
// POST /api/export — same but triggers a fresh export and audit log

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { ok, unauthorized } from "@/lib/api";

export async function GET(_req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const [
    u, events, memories, people, projects, places, topics, organizations,
    media, stories, sources, auditLogs, browserEvents, rawEvents,
  ] = await Promise.all([
    db.user.findUnique({ where: { id: user.id } }),
    db.event.findMany({ where: { userId: user.id } }),
    db.memory.findMany({ where: { userId: user.id } }),
    db.person.findMany({ where: { userId: user.id } }),
    db.project.findMany({ where: { userId: user.id } }),
    db.place.findMany({ where: { userId: user.id } }),
    db.topic.findMany({ where: { userId: user.id } }),
    db.organization.findMany({ where: { userId: user.id } }),
    db.media.findMany({ where: { userId: user.id } }),
    db.story.findMany({ where: { userId: user.id } }),
    db.source.findMany({ where: { userId: user.id } }),
    db.auditLog.findMany({ where: { userId: user.id } }),
    db.browserEvent.findMany({ where: { userId: user.id } }),
    db.rawEvent.findMany({ where: { userId: user.id } }),
  ]);

  await db.auditLog.create({
    data: { userId: user.id, action: "export", resourceType: "user", resourceId: user.id, metadata: "{}" },
  });

  const exportData = {
    exportedAt: new Date().toISOString(),
    user: u,
    events,
    memories,
    people,
    projects,
    places,
    topics,
    organizations,
    media,
    stories,
    sources,
    browserEvents,
    rawEvents,
    auditLogs,
  };

  return ok(exportData);
}
