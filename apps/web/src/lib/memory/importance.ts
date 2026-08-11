// MemoryOS — Importance scoring & memory decision (§14, §15)
// Heuristic scoring based on weighted factors. Configurable. Designed to be
// replaced later by a learned ranking model.

import {
  DEFAULT_IMPORTANCE_WEIGHTS,
  type ImportanceInputs,
  type ImportanceWeights,
  type MemoryDecision,
} from "@/lib/types";

export function computeImportance(
  inputs: ImportanceInputs,
  weights: ImportanceWeights = DEFAULT_IMPORTANCE_WEIGHTS,
): number {
  const score =
    weights.novelty * inputs.novelty +
    weights.explicitUserSignal * inputs.explicitUserSignal +
    weights.achievement * inputs.achievement +
    weights.social * inputs.social +
    weights.emotionalSignal * inputs.emotionalSignal +
    weights.projectRelevance * inputs.projectRelevance +
    weights.duration * inputs.duration +
    weights.recency * inputs.recency;

  return clamp01(score);
}

export function decideMemoryTier(importance: number, isExplicit: boolean): MemoryDecision {
  // Explicit user-created memories should always be at least LONG_TERM.
  if (isExplicit) return importance >= 0.7 ? "important" : "long_term";
  if (importance < 0.15) return "ignore";
  if (importance < 0.4) return "short_term";
  if (importance < 0.7) return "long_term";
  return "important";
}

// ─── Inputs heuristics ──────────────────────────────────────────────────────
// Given a candidate event (extracted by the LLM), derive the ImportanceInputs
// from structural signals. This is intentionally simple & transparent.

export function deriveImportanceInputs(params: {
  title: string;
  description?: string;
  type: string;
  shouldRemember: boolean;
  importance: number; // LLM-importance suggestion (0..1)
  durationSec: number;
  entityCount: number;
  hasAchievement: boolean;
  hasSocial: boolean;
  isExplicit: boolean;
}): ImportanceInputs {
  const text = `${params.title} ${params.description ?? ""}`.toLowerCase();

  const achievementWords = ["offer", "passed", "won", "completed", "achieved", "graduated", "promoted", "shipped", "launched", "accepted"];
  const socialWords = ["met", "dinner", "lunch", "friend", "called", "talked", "hangout", "party", "coffee"];
  const emotionalWords = ["happy", "sad", "angry", "excited", "proud", "anxious", "love", "hate", "funny", "embarrassed", "frustrat"];
  const projectWords = ["project", "build", "code", "feature", "deploy", "refactor", "debug", "commit"];

  return {
    novelty: clamp01(params.entityCount / 5),            // more entities ≈ more novel context
    duration: clamp01(params.durationSec / (4 * 3600)),   // normalize to ~4h max
    userInteraction: params.isExplicit ? 1.0 : 0.2,
    explicitUserSignal: params.isExplicit ? 1.0 : params.shouldRemember ? 0.6 : 0.1,
    achievement: params.hasAchievement || achievementWords.some((w) => text.includes(w)) ? 0.9 : 0.1,
    social: params.hasSocial || socialWords.some((w) => text.includes(w)) ? 0.85 : 0.05,
    emotionalSignal: emotionalWords.some((w) => text.includes(w)) ? 0.8 : 0.1,
    projectRelevance: projectWords.some((w) => text.includes(w)) ? 0.85 : 0.1,
    frequency: 0.5, // unknown at extraction time; consolidation can refine
    recency: 0.7,   // newly extracted → high recency
  };
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}
