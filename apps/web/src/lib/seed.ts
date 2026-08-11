// MemoryOS — Realistic seed data (§41)
// Creates People (Rahul, Arjun), Projects (WebTogether, MemoryOS), Places, Topics,
// and a sequence of Events spanning the last ~7 days so the dashboard, timeline,
// and stories are immediately demonstrable. Idempotent — safe to call multiple times.

import { db } from "@/lib/db";
import { resolveEntity, linkEntityToEvent, upsertMemory } from "@/lib/memory/consolidation";
import type { Provenance } from "@/lib/types";

function daysAgo(n: number, hour = 10, minute = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, minute, 0, 0);
  return d;
}

const userProvenance: Provenance = { sourceType: "user", confidence: 1.0 };
const browserProvenance: Provenance = { sourceType: "browser", confidence: 0.7, generatedBy: "sessionizer" };
const voiceProvenance: Provenance = { sourceType: "voice", confidence: 0.95, generatedBy: "asr" };
const inferenceProvenance: Provenance = { sourceType: "inference", confidence: 0.85, generatedBy: "extraction-pipeline" };

export async function seedDemoData(userId: string) {
  // ── Entities ────────────────────────────────────────────────────────────────
  const rahul = await resolveEntity(userId, "person", "Rahul");
  const arjun = await resolveEntity(userId, "person", "Arjun");
  const prof = await resolveEntity(userId, "person", "Professor Sharma");
  const webTogether = await resolveEntity(userId, "project", "WebTogether");
  const memoryOs = await resolveEntity(userId, "project", "MemoryOS");
  const college = await resolveEntity(userId, "place", "College");
  const restaurant = await resolveEntity(userId, "place", "Bombay Brasserie");
  const transformers = await resolveEntity(userId, "topic", "Transformers");
  const ai = await resolveEntity(userId, "topic", "AI");
  const memoryTopic = await resolveEntity(userId, "topic", "Long-context Memory");

  // ── Events (last 7 days) ─────────────────────────────────────────────────────
  type EventSpec = {
    title: string;
    description?: string;
    type: string;
    start: Date;
    end?: Date;
    importance: number;
    confidence: number;
    source: string;
    provenance: Provenance;
    decision: string;
    entities: { id: string; role: string }[];
    memoryContent: string;
    memoryType: string;
  };

  const specs: EventSpec[] = [
    {
      title: "Researching long-context memory architectures",
      description:
        "Spent the morning reading arXiv papers on long-context transformers and retrieval-augmented memory systems.",
      type: "learning",
      start: daysAgo(7, 9, 20),
      end: daysAgo(7, 11, 40),
      importance: 0.78,
      confidence: 0.85,
      source: "browser",
      provenance: browserProvenance,
      decision: "long_term",
      entities: [
        { id: memoryTopic.id, role: "topic" },
        { id: transformers.id, role: "topic" },
        { id: ai.id, role: "topic" },
      ],
      memoryContent:
        "Started researching long-context memory architectures for AI memory systems. Read multiple arXiv papers on transformer context windows and RAG.",
      memoryType: "episodic",
    },
    {
      title: "Started building MemoryOS",
      description:
        "Kicked off the MemoryOS project — a personal AI life-memory system. Designed the data model: User, Event, Memory, Entity graph, Media, Provenance.",
      type: "work",
      start: daysAgo(7, 11, 40),
      end: daysAgo(7, 13, 0),
      importance: 0.92,
      confidence: 1.0,
      source: "user",
      provenance: userProvenance,
      decision: "important",
      entities: [{ id: memoryOs.id, role: "subject" }, { id: ai.id, role: "topic" }],
      memoryContent:
        "Started building MemoryOS, my personal AI life-memory system. Designed the core data model around Events and Memories with full provenance.",
      memoryType: "milestone",
    },
    {
      title: "Coding session: MemoryOS backend",
      description: "Implemented event extraction pipeline, importance scoring, memory deduplication, and hybrid retrieval.",
      type: "work",
      start: daysAgo(6, 14, 0),
      end: daysAgo(6, 18, 30),
      importance: 0.74,
      confidence: 0.9,
      source: "browser",
      provenance: inferenceProvenance,
      decision: "long_term",
      entities: [{ id: memoryOs.id, role: "subject" }],
      memoryContent: "Spent 4+ hours coding MemoryOS backend: extraction pipeline, importance scoring, retrieval.",
      memoryType: "episodic",
    },
    {
      title: "Dinner with Rahul",
      description: "Met Rahul for dinner at Bombay Brasserie. Talked about startups, AI, and the new internship.",
      type: "social",
      start: daysAgo(6, 20, 10),
      end: daysAgo(6, 22, 30),
      importance: 0.68,
      confidence: 0.95,
      source: "voice",
      provenance: voiceProvenance,
      decision: "long_term",
      entities: [
        { id: rahul.id, role: "subject" },
        { id: restaurant.id, role: "location" },
      ],
      memoryContent:
        "Met Rahul for dinner at Bombay Brasserie. We talked about startups, AI, and the upcoming internship.",
      memoryType: "relationship",
    },
    {
      title: "Received internship confirmation",
      description: "Got the confirmation email for the AI internship starting next month.",
      type: "achievement",
      start: daysAgo(5, 14, 32),
      importance: 0.95,
      confidence: 1.0,
      source: "user",
      provenance: userProvenance,
      decision: "important",
      entities: [{ id: ai.id, role: "topic" }],
      memoryContent: "Received confirmation for the AI internship starting next month. Major milestone!",
      memoryType: "milestone",
    },
    {
      title: "Funny moment: called professor 'dad'",
      description:
        "During office hours I accidentally addressed Professor Sharma as 'dad'. Whole class burst out laughing. (Inferred from voice note.)",
      type: "funny",
      start: daysAgo(4, 16, 0),
      importance: 0.55,
      confidence: 0.9,
      source: "voice",
      provenance: voiceProvenance,
      decision: "important",
      entities: [
        { id: prof.id, role: "subject" },
        { id: college.id, role: "location" },
      ],
      memoryContent:
        "Accidentally called Professor Sharma 'dad' during office hours. The whole class burst out laughing. Recording as a funny memory.",
      memoryType: "episodic",
    },
    {
      title: "Worked on WebTogether project",
      description: "Refactored the auth module and added new team-collaboration feature to WebTogether.",
      type: "work",
      start: daysAgo(3, 10, 0),
      end: daysAgo(3, 12, 45),
      importance: 0.62,
      confidence: 0.9,
      source: "browser",
      provenance: inferenceProvenance,
      decision: "long_term",
      entities: [{ id: webTogether.id, role: "subject" }],
      memoryContent: "Refactored auth and added team-collaboration feature on WebTogether.",
      memoryType: "episodic",
    },
    {
      title: "Hackathon night with Rahul and Arjun",
      description:
        "Built a small AI memory prototype at the college hackathon. Rahul did the backend, Arjun the frontend, Om the AI pipeline. We did not win but learned a ton.",
      type: "social",
      start: daysAgo(2, 18, 0),
      end: daysAgo(1, 6, 0),
      importance: 0.82,
      confidence: 0.95,
      source: "voice",
      provenance: voiceProvenance,
      decision: "important",
      entities: [
        { id: rahul.id, role: "subject" },
        { id: arjun.id, role: "subject" },
        { id: college.id, role: "location" },
        { id: ai.id, role: "topic" },
      ],
      memoryContent:
        "Hackathon night with Rahul and Arjun at college. Built an AI memory prototype together. Did not win but had a great time.",
      memoryType: "relationship",
    },
    {
      title: "Morning standup and project planning",
      description: "Reviewed progress on MemoryOS and planned the next sprint: chrome extension + voice memory.",
      type: "work",
      start: daysAgo(1, 9, 30),
      end: daysAgo(1, 10, 15),
      importance: 0.45,
      confidence: 0.9,
      source: "user",
      provenance: userProvenance,
      decision: "short_term",
      entities: [{ id: memoryOs.id, role: "subject" }],
      memoryContent: "Planned next sprint for MemoryOS: chrome extension and voice memory.",
      memoryType: "episodic",
    },
  ];

  for (const s of specs) {
    // Skip if an event with the same title & user already exists (idempotent).
    const existing = await db.event.findFirst({
      where: { userId, title: s.title, startTime: s.start },
    });
    if (existing) continue;

    const event = await db.event.create({
      data: {
        userId,
        startTime: s.start,
        endTime: s.end ?? null,
        title: s.title,
        description: s.description ?? null,
        eventType: s.type,
        importanceScore: s.importance,
        confidenceScore: s.confidence,
        sourceType: s.source,
        provenance: JSON.stringify(s.provenance),
        memoryDecision: s.decision,
      },
    });

    for (const e of s.entities) {
      await linkEntityToEvent(e.id, event.id, e.role);
    }

    if (s.decision === "important" || s.decision === "long_term") {
      await upsertMemory({
        userId,
        memoryType: s.memoryType,
        content: s.memoryContent,
        importance: s.importance,
        confidence: s.confidence,
        source: s.source,
        provenance: s.provenance,
        eventId: event.id,
        entityIds: s.entities.map((e) => e.id),
      });
    }
  }

  // Mark some entity relations explicitly.
  await db.entityRelation.upsert({
    where: { id: "rahul_knows_om" },
    update: {},
    create: { id: "rahul_knows_om", fromEntityId: rahul.id, toEntityId: rahul.id, relationType: "KNOWS", confidence: 1.0 },
  }).catch(() => null);
}
