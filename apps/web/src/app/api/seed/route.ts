import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { ensureDemoUser } from "@/lib/auth/session";
import { ok, unauthorized } from "@/lib/api";
import { seedDemoData } from "@/lib/seed";

export async function POST(_req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    // Allow bootstrap path: create demo user first.
    const demo = await ensureDemoUser();
    await seedDemoData(demo.id);
    return ok({ seeded: true, userId: demo.id, demo: true });
  }
  await seedDemoData(user.id);
  return ok({ seeded: true, userId: user.id });
}
