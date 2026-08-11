// GET /api/dashboard — aggregated stats for the home page (§36)

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { ok, unauthorized } from "@/lib/api";

export async function GET(_req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const endToday = new Date(today);
  endToday.setHours(23, 59, 59, 999);

  const weekStart = new Date(today);
  weekStart.setDate(weekStart.getDate() - 7);

  const [todayEvents, weekEvents, todayMemories, people, projects, recentStories] = await Promise.all([
    db.event.findMany({
      where: { userId: user.id, isDeleted: false, startTime: { gte: today, lte: endToday } },
      orderBy: { startTime: "asc" },
      include: { entityLinks: { include: { entity: true } } },
    }),
    db.event.findMany({
      where: { userId: user.id, isDeleted: false, startTime: { gte: weekStart } },
      orderBy: { startTime: "desc" },
      take: 50,
    }),
    db.memory.findMany({
      where: { userId: user.id, isDeleted: false, createdAt: { gte: today, lte: endToday } },
      take: 20,
    }),
    db.person.findMany({ where: { userId: user.id }, take: 50 }),
    db.project.findMany({ where: { userId: user.id }, take: 50 }),
    db.story.findMany({ where: { userId: user.id }, orderBy: { periodStart: "desc" }, take: 5 }),
  ]);

  const meaningful = todayEvents.filter((e) => e.memoryDecision === "important" || e.memoryDecision === "long_term");
  const achievements = todayEvents.filter((e) => e.eventType === "achievement" || e.eventType === "milestone");
  const peopleToday = new Set<string>();
  for (const e of todayEvents) {
    for (const el of e.entityLinks) {
      if (el.entity.entityType === "person") peopleToday.add(el.entity.name);
    }
  }

  // Greeting based on hour
  const hour = new Date().getHours();
  const greeting = hour < 5 ? "Good night" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return ok({
    user: { id: user.id, name: user.name, email: user.email, timezone: user.timezone },
    greeting,
    stats: {
      todayEvents: todayEvents.length,
      meaningfulMoments: meaningful.length,
      achievements: achievements.length,
      peopleToday: Array.from(peopleToday),
      weekEvents: weekEvents.length,
    },
    todayTimeline: todayEvents,
    todayMemories,
    people: people.slice(0, 12),
    projects: projects.slice(0, 12),
    recentStories,
  });
}
