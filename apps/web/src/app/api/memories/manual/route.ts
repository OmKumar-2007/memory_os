// POST /api/memories/manual — quick manual memory capture (§23)
// Body: { text: string, occurredAt?: string, importance?: number }
// Triggers the full extraction pipeline so manual notes also get entities + importance.

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { ok, unauthorized, badRequest } from "@/lib/api";
import { extractEventFromInput, persistExtractedEvent } from "@/lib/pipeline/extraction";
import type { Provenance } from "@/lib/types";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => ({}));
  if (!body.text) return badRequest("text is required");

  const occurredAt = body.occurredAt ? new Date(body.occurredAt) : new Date();
  const provenance: Provenance = { sourceType: "user", confidence: 1.0 };

  // Store raw input.
  const rawEvent = await db.rawEvent.create({
    data: {
      userId: user.id,
      sourceType: "manual",
      payload: JSON.stringify({ text: body.text, occurredAt: occurredAt.toISOString() }),
    },
  });

  // Run extraction pipeline.
  const normalized = {
    sourceType: "manual" as const,
    text: body.text,
    occurredAt,
    provenance,
    rawPayload: { text: body.text, occurredAt: occurredAt.toISOString() },
  };

  const { extracted } = await extractEventFromInput(user.id, normalized);
  let eventId = "";
  let memoryId: string | undefined;
  let decision = "short_term";

  if (extracted) {
    // Override importance with user value if provided.
    if (typeof body.importance === "number") extracted.importance = body.importance;
    const result = await persistExtractedEvent(user.id, normalized, extracted);
    eventId = result.eventId;
    memoryId = result.memoryId;
    decision = result.decision;
  } else {
    // Extraction failed — still create a bare memory so the user's note isn't lost.
    const m = await db.memory.create({
      data: {
        userId: user.id,
        memoryType: "episodic",
        content: body.text,
        importance: body.importance ?? 0.7,
        confidence: 1.0,
        source: "manual",
        provenance: JSON.stringify(provenance),
      },
    });
    memoryId = m.id;
    decision = "important";
  }

  await db.rawEvent.update({
    where: { id: rawEvent.id },
    data: { processed: true, eventId: eventId || null },
  }).catch(() => null);

  return ok({ eventId, memoryId, decision });
}
