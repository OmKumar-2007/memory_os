// POST /api/memories/voice — upload a voice recording, transcribe, extract event (§24)
// Multipart form: file=audio.webm, occurredAt=ISO, note=optional text
// Returns: transcript, eventId, memoryId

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

  const occurredAtStr = formData.get("occurredAt") as string | null;
  const occurredAt = occurredAtStr ? new Date(occurredAtStr) : new Date();

  // Store audio file.
  const buf = Buffer.from(await file.arrayBuffer());
  const storage = getFileStorage();
  const stored = await storage.put(buf, file.type || "audio/webm", extFromMime(file.type || "audio/webm"));

  // Transcribe.
  const llm = getLLMProvider();
  const started = Date.now();
  let transcript = "";
  try {
    const audioBase64 = buf.toString("base64");
    const { text, usage } = await llm.transcribeAudio({ audioBase64, mimeType: file.type });
    transcript = text;
    await trackAiUsage({
      userId: user.id,
      provider: llm.name,
      model: usage.model,
      requestType: "asr",
      usage,
      latencyMs: Date.now() - started,
    });
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    return ok({ transcript: "", error: `Transcription failed: ${errorMessage}`, storageKey: stored.storageKey });
  }

  if (!transcript || transcript.trim().length === 0) {
    return ok({ transcript: "", error: "Empty transcript.", storageKey: stored.storageKey });
  }

  // Persist media record.
  const media = await db.media.create({
    data: {
      userId: user.id,
      type: "audio",
      storageKey: stored.storageKey,
      mimeType: file.type,
      size: stored.size,
      metadata: JSON.stringify({ transcript }),
    },
  });

  // Extract event from transcript.
  const provenance: Provenance = {
    sourceType: "voice",
    confidence: 0.95,
    generatedBy: "asr",
    sourceIds: [media.id],
  };
  const normalized = {
    sourceType: "voice" as const,
    text: transcript,
    occurredAt,
    provenance,
    media: [{ type: "audio" as const, storageKey: stored.storageKey, mimeType: file.type }],
    rawPayload: { transcript, occurredAt: occurredAt.toISOString(), audioStorageKey: stored.storageKey },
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

  return ok({ transcript, eventId, memoryId, mediaId: media.id });
}
