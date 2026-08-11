import { getCurrentUser } from "@/lib/auth/session";
import { ok, unauthorized } from "@/lib/api";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  return ok({ user: { id: user.id, email: user.email, name: user.name, timezone: user.timezone } });
}
