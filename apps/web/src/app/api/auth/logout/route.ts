import { clearSessionCookie, getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { ok } from "@/lib/api";

export async function POST() {
  const user = await getCurrentUser();
  if (user) {
    await db.session.deleteMany({ where: { userId: user.id } }).catch(() => null);
  }
  await clearSessionCookie();
  return ok({ loggedOut: true });
}
