// POST /api/bootstrap — sets up the demo user, default sources, and (optionally) seed data.
// Call this on first run.

import { db } from "@/lib/db";
import { ensureDemoUser, createSession, setSessionCookie } from "@/lib/auth/session";
import { ok } from "@/lib/api";
import { registerAllSources } from "@/lib/sources";
import { seedDemoData } from "@/lib/seed";

export async function POST(req: Request) {
  registerAllSources();
  const body = await req.json().catch(() => ({}));
  const withSeed = body.seed !== false; // default true

  const user = await ensureDemoUser();

  // Make sure the demo user has a default set of sources configured.
  const sourceTypes = ["browser", "manual", "voice", "images"];
  for (const st of sourceTypes) {
    await db.source.upsert({
      where: { userId_sourceType: { userId: user.id, sourceType: st } },
      update: {},
      create: { userId: user.id, sourceType: st, enabled: true },
    });
  }
  // Disabled by default (privacy):
  for (const st of ["gmail", "calendar", "github", "youtube"]) {
    await db.source.upsert({
      where: { userId_sourceType: { userId: user.id, sourceType: st } },
      update: {},
      create: { userId: user.id, sourceType: st, enabled: false },
    });
  }

  if (withSeed) {
    await seedDemoData(user.id);
  }

  // Auto-login.
  const session = await createSession(user.id);
  await setSessionCookie(session.token);

  return ok({
    user: { id: user.id, email: user.email, name: user.name, timezone: user.timezone },
    seeded: withSeed,
  });
}
