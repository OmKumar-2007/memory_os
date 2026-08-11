// MemoryOS — Core type definitions
// These mirror the data model in prisma/schema.prisma and the spec section §5/§6/§7/§8/§9.

export const EVENT_TYPES = [
  "work",
  "learning",
  "achievement",
  "social",
  "entertainment",
  "travel",
  "purchase",
  "communication",
  "health",
  "personal",
  "milestone",
  "embarrassing",
  "funny",
  "career",
  "other",
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const MEMORY_TYPES = [
  "episodic",
  "semantic",
  "relationship",
  "preference",
  "milestone",
  "fact",
] as const;
export type MemoryType = (typeof MEMORY_TYPES)[number];

export const SOURCE_TYPES = [
  "browser",
  "user",
  "voice",
  "image",
  "video",
  "calendar",
  "github",
  "email",
  "youtube",
  "inference",
  "manual",
] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];

export const MEMORY_DECISIONS = [
  "ignore",
  "short_term",
  "long_term",
  "important",
] as const;
export type MemoryDecision = (typeof MEMORY_DECISIONS)[number];

export const ENTITY_TYPES = [
  "person",
  "project",
  "place",
  "topic",
  "organization",
  "object",
] as const;
export type EntityType = (typeof ENTITY_TYPES)[number];

export const RELATION_TYPES = [
  "KNOWS",
  "ATTENDED",
  "WORKED_ON",
  "OCCURRED_AT",
  "LEARNED",
  "MET",
  "VISITED",
  "USED",
  "PART_OF",
  "RELATED_TO",
] as const;
export type RelationType = (typeof RELATION_TYPES)[number];

export const STORY_TYPES = ["daily", "weekly", "monthly", "yearly"] as const;
export type StoryType = (typeof STORY_TYPES)[number];

export const STORY_STYLES = [
  "concise",
  "narrative",
  "funny",
  "reflective",
  "raw_timeline",
] as const;
export type StoryStyle = (typeof STORY_STYLES)[number];

export const MEDIA_TYPES = [
  "image",
  "audio",
  "video",
  "document",
] as const;
export type MediaType = (typeof MEDIA_TYPES)[number];

// ─── Provenance ─────────────────────────────────────────────────────────────

export interface Provenance {
  sourceType: SourceType;
  sourceIds?: string[];
  confidence: number; // 0..1
  generatedBy?: string; // gemini | openai | anthropic | user | system
  generatedAt?: string;
  model?: string;
  note?: string;
}

// ─── Event Extraction Schema (LLM structured output) ────────────────────────

export interface ExtractedEntity {
  name: string;
  type: EntityType;
  role?: string;
}

export interface ExtractedEvent {
  event: {
    title: string;
    description?: string;
    type: EventType;
    start_time: string; // ISO
    end_time?: string; // ISO
  };
  entities: {
    people?: ExtractedEntity[];
    projects?: ExtractedEntity[];
    places?: ExtractedEntity[];
    topics?: ExtractedEntity[];
    organizations?: ExtractedEntity[];
  };
  importance: number; // 0..1
  confidence: number; // 0..1
  should_remember: boolean;
  reason: string;
}

// ─── Browser Sessionization ─────────────────────────────────────────────────

export interface BrowserEventInput {
  url: string;
  domain: string;
  title: string;
  visitedAt: string; // ISO
  durationSec: number;
}

export interface BrowserSession {
  id: string;
  domain: string;
  startTime: Date;
  endTime: Date;
  totalDurationSec: number;
  events: BrowserEventInput[];
  title: string; // last or most representative
  url: string;
}

// ─── Importance scoring inputs ──────────────────────────────────────────────

export interface ImportanceInputs {
  novelty: number;            // 0..1
  duration: number;           // 0..1
  userInteraction: number;    // 0..1
  explicitUserSignal: number; // 0..1
  achievement: number;        // 0..1
  social: number;             // 0..1
  emotionalSignal: number;    // 0..1
  projectRelevance: number;   // 0..1
  frequency: number;          // 0..1 — lower for rare events
  recency: number;            // 0..1
}

export interface ImportanceWeights {
  novelty: number;
  explicitUserSignal: number;
  achievement: number;
  social: number;
  emotionalSignal: number;
  projectRelevance: number;
  duration: number;
  recency: number;
}

export const DEFAULT_IMPORTANCE_WEIGHTS: ImportanceWeights = {
  novelty: 0.20,
  explicitUserSignal: 0.20,
  achievement: 0.15,
  social: 0.15,
  emotionalSignal: 0.10,
  projectRelevance: 0.10,
  duration: 0.05,
  recency: 0.05,
};

// ─── Retrieval ───────────────────────────────────────────────────────────────

export interface RetrievalResult {
  type: "memory" | "event" | "entity";
  id: string;
  content: string;
  score: number;
  startTime?: Date;
  provenance?: Provenance;
  metadata?: Record<string, unknown>;
}

export interface ChatCitation {
  type: "memory" | "event";
  id: string;
  title: string;
  snippet: string;
  startTime?: string;
  sourceType?: string;
  confidence?: number;
}

// ─── Chat ───────────────────────────────────────────────────────────────────

export interface ChatMessageDTO {
  id: string;
  role: "user" | "assistant";
  content: string;
  citedMemoryIds?: string[];
  citedEventIds?: string[];
  uncertainty?: string;
  createdAt: string;
}

// ─── API helpers ────────────────────────────────────────────────────────────

export interface ApiResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
  code?: string;
}
