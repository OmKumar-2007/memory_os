// POST /api/auth/login — lightweight demo login
// MVP: any email is accepted; demo user is pre-seeded. Swap for NextAuth later.

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { createSession, setSessionCookie } from "@/lib/auth/session";
import { ok, badRequest } from "@/lib/api";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const email = (body.email as string | undefined)?.trim().toLowerCase();
  const name = (body.name as string | undefined)?.trim();

  if (!email) return badRequest("Email is required");

  let user = await db.user.findUnique({ where: { email } });
  if (!user) {
    user = await db.user.create({ data: { email, name: name ?? null } });
  }

  const session = await createSession(user.id);
  await setSessionCookie(session.token);

  return ok({ user: { id: user.id, email: user.email, name: user.name, timezone: user.timezone } });
}
