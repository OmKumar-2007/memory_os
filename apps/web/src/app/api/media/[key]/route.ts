// GET /api/media/__key__ — serve a stored file (image/audio/etc).
// key format: subdir/filename.ext → encoded as subdir__filename.ext

import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getFileStorage } from "@/lib/storage";
import { db } from "@/lib/db";
import { notFound, unauthorized } from "@/lib/api";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ key: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { key } = await ctx.params;

  // Decode: a__b.ext → a/b.ext
  const storageKey = key.replace(/__/g, "/");
  // Authorize: user must own the media.
  const media = await db.media.findFirst({ where: { storageKey, userId: user.id } });
  if (!media) return notFound("Media not found");

  const storage = getFileStorage();
  let buf: Buffer;
  try {
    buf = await storage.get(storageKey);
  } catch {
    return notFound("File missing");
  }
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": media.mimeType,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
