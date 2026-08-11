// Mirror of src/lib/types.ts — see apps/web for the canonical version.

export const EVENT_TYPES = [
  "work", "learning", "achievement", "social", "entertainment",
  "travel", "purchase", "communication", "health", "personal",
  "milestone", "embarrassing", "funny", "career", "other",
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const MEMORY_TYPES = [
  "episodic", "semantic", "relationship", "preference", "milestone", "fact",
] as const;
export type MemoryType = (typeof MEMORY_TYPES)[number];

export const MEMORY_DECISIONS = ["ignore", "short_term", "long_term", "important"] as const;
export type MemoryDecision = (typeof MEMORY_DECISIONS)[number];

export const ENTITY_TYPES = [
  "person", "project", "place", "topic", "organization", "object",
] as const;
export type EntityType = (typeof ENTITY_TYPES)[number];

export const STORY_TYPES = ["daily", "weekly", "monthly", "yearly"] as const;
export type StoryType = (typeof STORY_TYPES)[number];

export const STORY_STYLES = ["concise", "narrative", "funny", "reflective", "raw_timeline"] as const;
export type StoryStyle = (typeof STORY_STYLES)[number];

export interface Provenance {
  sourceType: string;
  sourceIds?: string[];
  confidence: number;
  generatedBy?: string;
  generatedAt?: string;
  model?: string;
  note?: string;
}

export interface ExtractedEvent {
  event: { title: string; description?: string; type: EventType; start_time: string; end_time?: string };
  entities: {
    people?: Array<{ name: string; type: "person"; role?: string }>;
    projects?: Array<{ name: string; type: "project"; role?: string }>;
    places?: Array<{ name: string; type: "place"; role?: string }>;
    topics?: Array<{ name: string; type: "topic"; role?: string }>;
    organizations?: Array<{ name: string; type: "organization"; role?: string }>;
  };
  importance: number;
  confidence: number;
  should_remember: boolean;
  reason: string;
}
