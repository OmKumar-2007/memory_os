// POST /api/memories/image — upload image, vision-describe it, extract event (§25)
// Multipart form: file=image, occurredAt=ISO

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { ok, unauthorized, badRequest } from "@/lib/api";
import { getLLMProvider, trackAiUsage } from "@/lib/ai/provider";
import { getFileStorage, extFromMime } from "@/lib/storage";
import { extractEventFromInput, persistExtractedEvent } from "@/lib/pipeline/extraction";
import type { Provenance } from "@/lib/types";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const formData = await req.formData().catch(() => null);
  if (!formData) return badRequest("multipart/form-data required");

  const file = formData.get("file");
  if (!(file instanceof File)) return badRequest("file is required");
  if (!file.type.startsWith("image/")) return badRequest("File must be an image");

  const occurredAtStr = formData.get("occurredAt") as string | null;
  const occurredAt = occurredAtStr ? new Date(occurredAtStr) : new Date();

  const buf = Buffer.from(await file.arrayBuffer());
  const storage = getFileStorage();
  const stored = await storage.put(buf, file.type, extFromMime(file.type));

  // Vision analysis — describe scene, candidates for entities, OCR.
  const llm = getLLMProvider();
  const started = Date.now();
  let description = "";
  try {
    const imageBase64 = buf.toString("base64");
    const prompt = `Describe this image for a personal memory system. Include:
- a one-sentence scene summary
- objects detected
- any people present (describe as "Person candidate: <brief description>" if identity is uncertain)
- any visible text (OCR)
- likely location type
Be concise and factual. Do not invent details.`;
    const { content, usage } = await llm.analyzeImage({ imageBase64, mimeType: file.type, prompt });
    description = content;
    await trackAiUsage({
      userId: user.id,
      provider: llm.name,
      model: usage.model,
      requestType: "vision",
      usage,
      latencyMs: Date.now() - started,
    });
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    return ok({ description: "", error: `Vision failed: ${errorMessage}`, storageKey: stored.storageKey });
  }

  // Persist media.
  const media = await db.media.create({
    data: {
      userId: user.id,
      type: "image",
      storageKey: stored.storageKey,
      mimeType: file.type,
      size: stored.size,
      metadata: JSON.stringify({ description }),
    },
  });

  // Extract event from description.
  const provenance: Provenance = {
    sourceType: "image",
    confidence: 0.8,
    generatedBy: "vision",
    sourceIds: [media.id],
  };
  const normalized = {
    sourceType: "image" as const,
    text: description,
    occurredAt,
    provenance,
    media: [{ type: "image" as const, storageKey: stored.storageKey, mimeType: file.type }],
    rawPayload: { description, occurredAt: occurredAt.toISOString(), imageStorageKey: stored.storageKey },
  };
  const { extracted } = await extractEventFromInput(user.id, normalized);
  let eventId = "";
  let memoryId: string | undefined;
  if (extracted) {
    const r = await persistExtractedEvent(user.id, normalized, extracted);
    eventId = r.eventId;
    memoryId = r.memoryId;
    if (eventId) {
      await db.media.update({ where: { id: media.id }, data: { eventId } }).catch(() => null);
    }
  }

  return ok({ description, eventId, memoryId, mediaId: media.id });
}
