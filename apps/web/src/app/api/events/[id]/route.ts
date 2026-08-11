import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { ok, unauthorized, notFound } from "@/lib/api";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await ctx.params;
  const event = await db.event.findFirst({
    where: { id, userId: user.id, isDeleted: false },
    include: { entityLinks: { include: { entity: true } }, media: true, memories: true },
  });
  if (!event) return notFound();
  return ok({ event });
}

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await ctx.params;
  const body = await req.json().catch(() => ({}));

  const updated = await db.event.updateMany({
    where: { id, userId: user.id },
    data: {
      ...(body.title !== undefined ? { title: body.title } : {}),
      ...(body.description !== undefined ? { description: body.description } : {}),
      ...(body.eventType !== undefined ? { eventType: body.eventType } : {}),
      ...(body.importanceScore !== undefined ? { importanceScore: body.importanceScore } : {}),
      ...(body.userMarkedImportant !== undefined ? { userMarkedImportant: body.userMarkedImportant } : {}),
      userEdited: true,
    },
  });
  if (!updated.count) return notFound();

  const event = await db.event.findFirst({ where: { id, userId: user.id } });
  await db.auditLog.create({
    data: { userId: user.id, action: "update", resourceType: "event", resourceId: id, metadata: JSON.stringify(body) },
  });
  return ok({ event });
}

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await ctx.params;
  // Soft-delete
  const upd = await db.event.updateMany({
    where: { id, userId: user.id },
    data: { isDeleted: true },
  });
  if (!upd.count) return notFound();
  await db.auditLog.create({
    data: { userId: user.id, action: "delete", resourceType: "event", resourceId: id, metadata: "{}" },
  });
  return ok({ deleted: true });
}
