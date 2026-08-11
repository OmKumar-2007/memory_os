// MemoryOS — Event Extraction Pipeline (§13) & Story Generation (§26)
// RAW DATA → NORMALIZATION → FILTERING → SESSIONIZATION → EVENT CANDIDATE
// → LLM EXTRACTION → STRUCTURED EVENT → IMPORTANCE SCORING → MEMORY DECISION → DB.

import { z } from "zod";
import { db } from "@/lib/db";
import { getLLMProvider, trackAiUsage, getEmbeddingProvider } from "@/lib/ai/provider";
import {
  EVENT_TYPES,
  ENTITY_TYPES,
  type EventType,
  type ExtractedEvent,
  type Provenance,
  type EntityType,
  type StoryStyle,
} from "@/lib/types";
import { computeImportance, decideMemoryTier, deriveImportanceInputs } from "@/lib/memory/importance";
import { resolveEntity, linkEntityToEvent, upsertMemory } from "@/lib/memory/consolidation";
import type { NormalizedInput } from "@/lib/sources/data-source";

// ─── Zod schema for LLM structured output (§13) ──────────────────────────────

const ExtractedEntitySchema = z.object({
  name: z.string(),
  type: z.enum(ENTITY_TYPES as unknown as [EntityType, ...EntityType[]]),
  role: z.string().optional(),
});

export const ExtractedEventSchema = z.object({
  event: z.object({
    title: z.string().min(1).max(200),
    description: z.string().max(2000).optional().default(""),
    type: z.enum(EVENT_TYPES as unknown as [EventType, ...EventType[]]),
    start_time: z.string(), // ISO
    end_time: z.string().optional(),
  }),
  entities: z.object({
    people: z.array(ExtractedEntitySchema).default([]),
    projects: z.array(ExtractedEntitySchema).default([]),
    places: z.array(ExtractedEntitySchema).default([]),
    topics: z.array(ExtractedEntitySchema).default([]),
    organizations: z.array(ExtractedEntitySchema).default([]),
  }),
  importance: z.number().min(0).max(1),
  confidence: z.number().min(0).max(1),
  should_remember: z.boolean(),
  reason: z.string().max(500),
});

export function parseExtractedEvent(raw: string): ExtractedEvent {
  // Strip ```json fences if present.
  const cleaned = raw.trim().replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
  const obj = JSON.parse(cleaned);
  return ExtractedEventSchema.parse(obj);
}

export const EXTRACTED_EVENT_SCHEMA_DESCRIPTION = `{
  "event": {
    "title": "string (1-200 chars)",
    "description": "string (optional, <=2000 chars)",
    "type": "one of: ${EVENT_TYPES.join(", ")}",
    "start_time": "ISO 8601 datetime",
    "end_time": "ISO 8601 datetime (optional)"
  },
  "entities": {
    "people": [ {"name": "string", "type": "person", "role": "optional"} ],
    "projects": [ {"name": "string", "type": "project"} ],
    "places": [ {"name": "string", "type": "place"} ],
    "topics": [ {"name": "string", "type": "topic"} ],
    "organizations": [ {"name": "string", "type": "organization"} ]
  },
  "importance": "number 0..1",
  "confidence": "number 0..1",
  "should_remember": "boolean",
  "reason": "string <=500 chars explaining why"
}`;

// ─── LLM extraction ──────────────────────────────────────────────────────────

export async function extractEventFromInput(
  userId: string,
  input: NormalizedInput,
): Promise<{ extracted: ExtractedEvent | null; raw?: string; usage?: { inputTokens: number; outputTokens: number; model: string } }> {
  const llm = getLLMProvider();
  const started = Date.now();

  const systemPrompt = `You are MemoryOS, a personal memory extraction engine.
Given a piece of user-authorized digital trace (browser activity, voice transcript, image description, or manual note),
extract a single meaningful event and the entities mentioned (people, projects, places, topics, organizations).

Rules:
- Only extract what is actually supported by the input. If the input is too sparse to identify a meaningful event, return null.
- Never invent dialogue, emotions, locations, people, or chronology.
- Use ISO 8601 timestamps in UTC.
- Type must be one of: ${EVENT_TYPES.join(", ")}.
- importance should reflect novelty, achievement, social value, emotional weight. Casual browsing = low. Career milestones, achievements, social events = high.
- confidence reflects how clearly the event is supported by the input (1.0 = explicit user statement, 0.5 = inferred from browsing).
- should_remember=false for trivial activity (e.g., checking weather).
Reply with a single JSON object. No prose, no markdown fences.`;

  try {
    const userPrompt = `Input source: ${input.sourceType}
Occurred at: ${input.occurredAt.toISOString()}
Content:
${input.text}

Return JSON matching this shape:
${EXTRACTED_EVENT_SCHEMA_DESCRIPTION}`;

    const { data, raw, usage } = await llm.generateStructured<ExtractedEvent>({
      systemPrompt,
      messages: [{ role: "user", content: userPrompt }],
      temperature: 0.2,
      schemaDescription: EXTRACTED_EVENT_SCHEMA_DESCRIPTION,
      parse: parseExtractedEvent,
      role: "fast",
    });

    await trackAiUsage({
      userId,
      provider: llm.name,
      model: usage.model,
      requestType: "chat",
      usage,
      latencyMs: Date.now() - started,
    });

    return { extracted: data, raw, usage };
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    await trackAiUsage({
      userId,
      provider: llm.name,
      model: "unknown",
      requestType: "chat",
      usage: { inputTokens: 0, outputTokens: 0, model: "unknown" },
      latencyMs: Date.now() - started,
      success: false,
      errorMessage,
    });
    return { extracted: null };
  }
}

// ─── Persist extracted event ─────────────────────────────────────────────────

export async function persistExtractedEvent(
  userId: string,
  input: NormalizedInput,
  extracted: ExtractedEvent,
): Promise<{ eventId: string; memoryId?: string; decision: string }> {
  const startTime = new Date(extracted.event.start_time);
  const endTime = extracted.event.end_time ? new Date(extracted.event.end_time) : undefined;

  const durationSec = endTime ? (endTime.getTime() - startTime.getTime()) / 1000 : 0;
  const allEntities = [
    ...(extracted.entities.people ?? []),
    ...(extracted.entities.projects ?? []),
    ...(extracted.entities.places ?? []),
    ...(extracted.entities.topics ?? []),
    ...(extracted.entities.organizations ?? []),
  ];

  const isExplicit = input.sourceType === "manual" || input.sourceType === "voice";
  const importanceInputs = deriveImportanceInputs({
    title: extracted.event.title,
    description: extracted.event.description,
    type: extracted.event.type,
    shouldRemember: extracted.should_remember,
    importance: extracted.importance,
    durationSec,
    entityCount: allEntities.length,
    hasAchievement: extracted.event.type === "achievement" || extracted.event.type === "milestone",
    hasSocial: extracted.event.type === "social",
    isExplicit,
  });
  const importance = computeImportance(importanceInputs);
  const decision = decideMemoryTier(importance, isExplicit);

  if (decision === "ignore") {
    // Still record raw event for audit but skip memory creation.
    return { eventId: "", decision };
  }

  const provenance: Provenance = {
    ...input.provenance,
    confidence: extracted.confidence,
    generatedBy: input.provenance.generatedBy ?? "extraction-pipeline",
  };

  // ── Create the Event
  const event = await db.event.create({
    data: {
      userId,
      startTime,
      endTime: endTime ?? null,
      title: extracted.event.title,
      description: extracted.event.description ?? null,
      eventType: extracted.event.type,
      importanceScore: importance,
      confidenceScore: extracted.confidence,
      sourceType: input.sourceType,
      sourceId: input.provenance.sourceIds?.[0] ?? null,
      provenance: JSON.stringify(provenance),
      memoryDecision: decision,
    },
  });

  // ── Resolve entities & link them
  const entityIds: string[] = [];
  for (const e of allEntities) {
    try {
      const { id } = await resolveEntity(userId, e.type, e.name);
      entityIds.push(id);
      await linkEntityToEvent(id, event.id, e.role ?? "subject");
    } catch {
      // Resolution failure shouldn't block the event.
    }
  }

  // ── Create Memory (with dedup)
  let memoryId: string | undefined;
  if (decision !== "short_term" || isExplicit) {
    const content = buildMemoryContent(extracted, input);
    const upserted = await upsertMemory({
      userId,
      memoryType: extracted.event.type === "milestone" ? "milestone"
        : extracted.event.type === "social" ? "relationship"
        : extracted.event.type === "achievement" ? "milestone"
        : "episodic",
      content,
      importance,
      confidence: extracted.confidence,
      source: input.sourceType,
      provenance,
      eventId: event.id,
      entityIds,
    });
    memoryId = upserted.id;
  }

  return { eventId: event.id, memoryId, decision };
}

function buildMemoryContent(extracted: ExtractedEvent, input: NormalizedInput): string {
  const parts = [
    extracted.event.title,
    extracted.event.description ? `\n${extracted.event.description}` : "",
    `\nType: ${extracted.event.type}`,
    `\nOccurred: ${extracted.event.start_time}`,
    extracted.event.end_time ? ` → ${extracted.event.end_time}` : "",
    `\nSource: ${input.sourceType}`,
    extracted.reason ? `\nReason: ${extracted.reason}` : "",
  ];
  return parts.join("");
}

// ─── Story Generation (§26) ──────────────────────────────────────────────────

export async function generateStory(params: {
  userId: string;
  storyType: "daily" | "weekly" | "monthly" | "yearly";
  periodStart: Date;
  periodEnd: Date;
  style?: StoryStyle;
  title?: string;
}): Promise<{ id: string; content: string }> {
  const llm = getLLMProvider();
  const started = Date.now();
  const style = params.style ?? "narrative";

  // Pull all events in the period (sorted by time).
  const events = await db.event.findMany({
    where: {
      userId: params.userId,
      isDeleted: false,
      startTime: { gte: params.periodStart, lte: params.periodEnd },
    },
    orderBy: { startTime: "asc" },
    include: { entityLinks: { include: { entity: true } } },
  });

  if (events.length === 0) {
    return {
      id: "",
      content: `No recorded events between ${params.periodStart.toDateString()} and ${params.periodEnd.toDateString()}.`,
    };
  }

  // Compose evidence block — only facts; LLM is instructed not to invent.
  const evidence = events.map((e, i) => {
    const time = e.startTime.toISOString();
    const entities = e.entityLinks.map((el) => `${el.entity.name} (${el.entity.entityType})`).join(", ");
    return `[${i + 1}] ${time} | ${e.eventType} | importance=${e.importanceScore.toFixed(2)} | confidence=${e.confidenceScore.toFixed(2)} | ${e.title}${e.description ? ` — ${e.description}` : ""}${entities ? ` | entities: ${entities}` : ""}`;
  }).join("\n");

  const styleGuides: Record<StoryStyle, string> = {
    concise: "Be concise. One short paragraph summarizing the day.",
    narrative: "Write a flowing narrative of 3-5 paragraphs that reads naturally.",
    funny: "Bring out the funny / awkward moments with light humor. Do not invent jokes not supported by the evidence.",
    reflective: "Adopt a reflective, thoughtful tone about what the day meant.",
    raw_timeline: "Output a raw bulleted timeline. No prose.",
  };

  const systemPrompt = `You are MemoryOS, a personal life-story generator.
Construct a coherent story using ONLY the supplied evidence. Do not invent dialogue, events, emotions, locations, people, or chronology.
- Clearly distinguish uncertainty. Mark anything you are inferring with "(inferred)".
- If the evidence is sparse, say so rather than fabricating.
- Cite event indices like [3] inline where the claim comes from.
- ${styleGuides[style]}`;

  const userPrompt = `Period: ${params.periodStart.toDateString()} → ${params.periodEnd.toDateString()}
Story type: ${params.storyType}
Style: ${style}

Evidence (${events.length} events):
${evidence}

Write the story.`;

  try {
    const { content, usage } = await llm.generate({
      systemPrompt,
      messages: [{ role: "user", content: userPrompt }],
      temperature: style === "raw_timeline" ? 0.1 : 0.6,
      role: "strong",
    });

    await trackAiUsage({
      userId: params.userId,
      provider: llm.name,
      model: usage.model,
      requestType: "chat",
      usage,
      latencyMs: Date.now() - started,
    });

    // Upsert story.
    const story = await db.story.upsert({
      where: {
        userId_storyType_periodStart: {
          userId: params.userId,
          storyType: params.storyType,
          periodStart: params.periodStart,
        },
      },
      update: {
        content,
        title: params.title ?? defaultStoryTitle(params.storyType, params.periodStart),
        style,
        eventIds: JSON.stringify(events.map((e) => e.id)),
      },
      create: {
        userId: params.userId,
        storyType: params.storyType,
        periodStart: params.periodStart,
        periodEnd: params.periodEnd,
        title: params.title ?? defaultStoryTitle(params.storyType, params.periodStart),
        content,
        style,
        eventIds: JSON.stringify(events.map((e) => e.id)),
      },
    });

    return { id: story.id, content };
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    // Fallback: assemble a raw timeline from the events so the user still gets value.
    const fallback = events
      .map((e) => `- ${e.startTime.toISOString()} — ${e.title}${e.description ? ` — ${e.description}` : ""}`)
      .join("\n");
    return { id: "", content: `Story generation failed (${errorMessage}).\n\nRaw timeline:\n${fallback}` };
  }
}

function defaultStoryTitle(type: string, start: Date): string {
  const fmt = start.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  switch (type) {
    case "daily": return `Daily Story — ${fmt}`;
    case "weekly": return `Week of ${fmt}`;
    case "monthly": return start.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    case "yearly": return `${start.getFullYear()} — Year in Review`;
    default: return `Story — ${fmt}`;
  }
}

// ─── Daily consolidation (§16) ────────────────────────────────────────────────

export async function consolidateDay(userId: string, day: Date): Promise<void> {
  const start = new Date(day);
  start.setHours(0, 0, 0, 0);
  const end = new Date(day);
  end.setHours(23, 59, 59, 999);
  await generateStory({
    userId,
    storyType: "daily",
    periodStart: start,
    periodEnd: end,
  });
}

// ─── Re-embed any memories without embeddings (background) ───────────────────

export async function backfillEmbeddings(userId: string): Promise<number> {
  const missing = await db.memory.findMany({
    where: { userId, embedding: null },
    take: 100,
  });
  const provider = getEmbeddingProvider();
  let count = 0;
  for (const m of missing) {
    const emb = await provider.embed(m.content);
    await db.memory.update({ where: { id: m.id }, data: { embedding: JSON.stringify(emb) } });
    count++;
  }
  return count;
}
