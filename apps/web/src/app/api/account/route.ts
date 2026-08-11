// DELETE /api/account — delete account and all user data (§29)
// POST /api/account/pause — pause all collection (toggles all sources off)

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser, clearSessionCookie } from "@/lib/auth/session";
import { ok, unauthorized } from "@/lib/api";

export async function DELETE(_req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  // Cascading deletes on the User relation clean up most tables.
  // AuditLog uses SetNull so we keep an audit trail of the deletion itself.
  await db.auditLog.create({
    data: {
      userId: null,
      action: "delete_account",
      resourceType: "user",
      resourceId: user.id,
      metadata: JSON.stringify({ email: user.email }),
    },
  });
  await db.user.delete({ where: { id: user.id } });
  await clearSessionCookie();
  return ok({ deleted: true });
}
