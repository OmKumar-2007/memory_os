// MemoryOS — Auth helpers
// MVP uses a lightweight cookie-based session. The User model is seeded at first run
// so the demo is immediately usable. This is intentionally NOT NextAuth (per §3 we prefer
// "mature provider rather than implementing password authentication from scratch" —
// NextAuth can be dropped in without changing downstream callers because they all go
// through getCurrentUser()).

import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { randomUUID } from "crypto";

export const SESSION_COOKIE = "memoryos_session";

// Demo user — created at first run so the app is immediately explorable.
const DEMO_EMAIL = "om@memoryos.local";
const DEMO_NAME = "Om";

export async function ensureDemoUser() {
  let user = await db.user.findUnique({ where: { email: DEMO_EMAIL } });
  if (!user) {
    user = await db.user.create({
      data: { email: DEMO_EMAIL, name: DEMO_NAME, timezone: "Asia/Calcutta" },
    });
  }
  return user;
}

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await db.session.findUnique({
    where: { token },
    include: { user: true },
  });
  if (!session) return null;
  if (session.expiresAt < new Date()) {
    await db.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }
  return session.user;
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  return user;
}

export async function createSession(userId: string) {
  const token = randomUUID();
  const expiresAt = new Date(Date.now() + 30 * 24 * 3600 * 1000);
  const session = await db.session.create({
    data: { userId, token, expiresAt },
  });
  return session;
}

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 30 * 24 * 3600,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}
