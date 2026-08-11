// Unit test: browser sessionization
// Run with: bun test tests/unit/sessionization.test.ts

import { describe, expect, it } from "bun:test";
import { sessionizeBrowserEvents } from "../../apps/web/src/lib/sources";

describe("sessionizeBrowserEvents", () => {
  it("returns empty array for empty input", () => {
    expect(sessionizeBrowserEvents([])).toEqual([]);
  });

  it("groups same-domain events within gap threshold", () => {
    const base = Date.now();
    const events = [
      { url: "https://github.com/repo1", domain: "github.com", title: "Repo 1", visitedAt: new Date(base).toISOString(), durationSec: 60 },
      { url: "https://github.com/repo2", domain: "github.com", title: "Repo 2", visitedAt: new Date(base + 60000).toISOString(), durationSec: 90 },
    ];
    const sessions = sessionizeBrowserEvents(events);
    expect(sessions.length).toBe(1);
    expect(sessions[0].events.length).toBe(2);
    expect(sessions[0].totalDurationSec).toBe(150);
  });

  it("splits sessions on large gap", () => {
    const base = Date.now();
    const events = [
      { url: "https://github.com/repo1", domain: "github.com", title: "Repo 1", visitedAt: new Date(base).toISOString(), durationSec: 60 },
      // 30-minute gap → new session
      { url: "https://github.com/repo2", domain: "github.com", title: "Repo 2", visitedAt: new Date(base + 30 * 60 * 1000).toISOString(), durationSec: 90 },
    ];
    const sessions = sessionizeBrowserEvents(events);
    expect(sessions.length).toBe(2);
  });

  it("drops sessions shorter than min duration", () => {
    const events = [
      { url: "https://example.com", domain: "example.com", title: "Quick", visitedAt: new Date().toISOString(), durationSec: 5 },
    ];
    const sessions = sessionizeBrowserEvents(events);
    expect(sessions.length).toBe(0);
  });

  it("splits sessions on different domain", () => {
    const base = Date.now();
    const events = [
      { url: "https://github.com/repo1", domain: "github.com", title: "Repo", visitedAt: new Date(base).toISOString(), durationSec: 60 },
      { url: "https://arxiv.org/paper", domain: "arxiv.org", title: "Paper", visitedAt: new Date(base + 10000).toISOString(), durationSec: 90 },
    ];
    const sessions = sessionizeBrowserEvents(events);
    expect(sessions.length).toBe(2);
  });
});
