// MemoryOS — DataSource interface (§10)
// Each integration (Browser, Manual, Voice, Image, Gmail, Calendar, GitHub, YouTube)
// implements this interface. Sources are modular and registered in a registry.

import type { SourceType, Provenance } from "@/lib/types";

export interface CollectResult {
  rawEvents: RawInput[];
  // Optional metadata about the collection.
  meta?: Record<string, unknown>;
}

export interface RawInput {
  sourceType: SourceType;
  payload: Record<string, unknown>;
  occurredAt: Date;
  provenance: Provenance;
}

export interface DataSource {
  readonly type: SourceType;
  readonly displayName: string;
  readonly description: string;

  connect(userId: string, config: Record<string, unknown>): Promise<void>;
  disconnect(userId: string): Promise<void>;
  collect(userId: string, since: Date): Promise<CollectResult>;
  normalize(raw: RawInput): NormalizedInput;
}

export interface NormalizedInput {
  sourceType: SourceType;
  // Free-form text fed to the LLM extraction step.
  text: string;
  occurredAt: Date;
  // Optional: pre-known entities the extractor should consider.
  hintEntities?: { name: string; type: string }[];
  // Optional: pre-attached media.
  media?: { type: "image" | "audio" | "video" | "document"; storageKey: string; mimeType: string }[];
  provenance: Provenance;
  // Original payload for audit/inspection.
  rawPayload: Record<string, unknown>;
}

// ─── Registry ──────────────────────────────────────────────────────────────────

const _registry = new Map<string, DataSource>();

export function registerDataSource(ds: DataSource) {
  _registry.set(ds.type, ds);
}

export function getDataSource(type: string): DataSource | undefined {
  return _registry.get(type);
}

export function listDataSources(): DataSource[] {
  return Array.from(_registry.values());
}
