import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { ok, unauthorized, notFound } from "@/lib/api";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await ctx.params;
  const memory = await db.memory.findFirst({
    where: { id, userId: user.id, isDeleted: false },
    include: { entityLinks: { include: { entity: true } }, event: true },
  });
  if (!memory) return notFound();
  await db.memory.update({ where: { id }, data: { lastAccessedAt: new Date() } }).catch(() => null);
  return ok({ memory });
}

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await ctx.params;
  const body = await req.json().catch(() => ({}));

  const updated = await db.memory.updateMany({
    where: { id, userId: user.id },
    data: {
      ...(body.content !== undefined ? { content: body.content } : {}),
      ...(body.importance !== undefined ? { importance: body.importance } : {}),
      ...(body.memoryType !== undefined ? { memoryType: body.memoryType } : {}),
      ...(body.hasConflict !== undefined ? { hasConflict: body.hasConflict } : {}),
      ...(body.conflictNote !== undefined ? { conflictNote: body.conflictNote } : {}),
    },
  });
  if (!updated.count) return notFound();

  await db.auditLog.create({
    data: { userId: user.id, action: "update", resourceType: "memory", resourceId: id, metadata: JSON.stringify(body) },
  });
  const memory = await db.memory.findFirst({ where: { id, userId: user.id } });
  return ok({ memory });
}

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await ctx.params;
  const upd = await db.memory.updateMany({
    where: { id, userId: user.id },
    data: { isDeleted: true },
  });
  if (!upd.count) return notFound();
  await db.auditLog.create({
    data: { userId: user.id, action: "delete", resourceType: "memory", resourceId: id, metadata: "{}" },
  });
  return ok({ deleted: true });
}
