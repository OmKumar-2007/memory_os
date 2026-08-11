// Unit test: importance scoring
// Run with: bun test tests/unit/importance.test.ts

import { describe, expect, it } from "bun:test";
import { computeImportance, decideMemoryTier, deriveImportanceInputs } from "../../apps/web/src/lib/memory/importance";

describe("computeImportance", () => {
  it("returns 0 for all-zero inputs", () => {
    const inputs = {
      novelty: 0, duration: 0, userInteraction: 0, explicitUserSignal: 0,
      achievement: 0, social: 0, emotionalSignal: 0, projectRelevance: 0,
      frequency: 0, recency: 0,
    };
    expect(computeImportance(inputs)).toBe(0);
  });

  it("returns 1 for all-max inputs (clamped)", () => {
    const inputs = {
      novelty: 1, duration: 1, userInteraction: 1, explicitUserSignal: 1,
      achievement: 1, social: 1, emotionalSignal: 1, projectRelevance: 1,
      frequency: 1, recency: 1,
    };
    // Sum of weights = 1.0 (novelty + explicitUser + achievement + social + emotional + project + duration + recency)
    expect(computeImportance(inputs)).toBeCloseTo(1.0, 5);
  });

  it("weights explicitUserSignal higher than novelty alone", () => {
    const onlyNovelty = {
      novelty: 1, duration: 0, userInteraction: 0, explicitUserSignal: 0,
      achievement: 0, social: 0, emotionalSignal: 0, projectRelevance: 0,
      frequency: 0, recency: 0,
    };
    const onlyExplicit = {
      novelty: 0, duration: 0, userInteraction: 0, explicitUserSignal: 1,
      achievement: 0, social: 0, emotionalSignal: 0, projectRelevance: 0,
      frequency: 0, recency: 0,
    };
    expect(computeImportance(onlyExplicit)).toBeGreaterThan(computeImportance(onlyNovelty));
  });
});

describe("decideMemoryTier", () => {
  it("returns 'important' for explicit memories with high importance", () => {
    expect(decideMemoryTier(0.8, true)).toBe("important");
  });

  it("returns 'long_term' for explicit memories with low importance", () => {
    expect(decideMemoryTier(0.3, true)).toBe("long_term");
  });

  it("returns 'ignore' for inferred memories with very low importance", () => {
    expect(decideMemoryTier(0.05, false)).toBe("ignore");
  });

  it("returns 'short_term' for inferred memories with low importance", () => {
    expect(decideMemoryTier(0.2, false)).toBe("short_term");
  });

  it("returns 'important' for inferred memories with high importance", () => {
    expect(decideMemoryTier(0.85, false)).toBe("important");
  });
});

describe("deriveImportanceInputs", () => {
  it("detects achievement keywords", () => {
    const inputs = deriveImportanceInputs({
      title: "Received internship offer",
      type: "achievement",
      shouldRemember: true,
      importance: 0.9,
      durationSec: 0,
      entityCount: 0,
      hasAchievement: true,
      hasSocial: false,
      isExplicit: true,
    });
    expect(inputs.achievement).toBeGreaterThan(0.5);
    expect(inputs.explicitUserSignal).toBe(1.0);
  });

  it("detects social keywords", () => {
    const inputs = deriveImportanceInputs({
      title: "Met Rahul for dinner",
      type: "social",
      shouldRemember: true,
      importance: 0.6,
      durationSec: 0,
      entityCount: 1,
      hasAchievement: false,
      hasSocial: true,
      isExplicit: false,
    });
    expect(inputs.social).toBeGreaterThan(0.5);
  });
});
