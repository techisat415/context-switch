import { describe, expect, it } from "vitest";
import {
  buildLocalDebrief,
  mergeDebrief,
  mostOpened,
} from "../../src/ai/debrief";
import { DebriefSchema } from "../../src/shared/schemas";
import { counts, statsWith } from "./helpers";

const stats = statsWith({
  completedTasks: 4,
  failedTasks: 1,
  contextSwitches: 12,
  focusedTimeMs: 90_000,
  distractedTimeMs: 21_000,
  switchingTimeMs: 18_000,
  peakRamUsage: 85,
  shownEvents: counts({ career: 6, social: 3 }),
  openedEvents: counts({ career: 5, social: 1 }),
  ignoredEvents: counts({ career: 1, social: 2 }),
});
const strategies = ["Batch alerts with DND."];

describe("local debrief", () => {
  it("states the supplied statistics", () => {
    const debrief = DebriefSchema.parse(buildLocalDebrief(stats));
    const text = JSON.stringify(debrief);
    expect(text).toContain("Career was your most opened");
    expect(text).toContain("5 opened of 6 shown");
    expect(text).toContain("12 times and spent 18 seconds restoring");
    expect(text).toContain("opened 6 of 9 notifications and dismissed 3");
  });
  it("makes no preference claim without history or on a tie", () => {
    expect(mostOpened(statsWith())).toEqual([]);
    expect(buildLocalDebrief(statsWith()).observations[0]).toBe(
      "No notifications reached you this session.",
    );
    const tie = statsWith({
      shownEvents: counts({ career: 2, social: 2 }),
      openedEvents: counts({ career: 1, social: 1 }),
    });
    expect(buildLocalDebrief(tie).observations[0]).toContain("tied");
  });
});

describe("model debrief", () => {
  it("keeps grounded prose beside computed observations", () => {
    const merged = mergeDebrief(
      { summary: "You finished 4 tasks despite 12 switches.", strategies },
      stats,
    );
    expect(merged?.summary).toContain("4 tasks");
    expect(merged?.observations).toEqual(buildLocalDebrief(stats).observations);
  });
  it.each([
    ["an invented number", "You lost 47 seconds."],
    ["an unsupported category", "Entertainment pulled you away."],
    ["a diagnosis", "This looks like ADHD."],
    ["a link", "Read more at https://example.com"],
  ])("rejects %s", (_, summary) =>
    expect(mergeDebrief({ summary, strategies }, stats)).toBeNull(),
  );
  it("rejects a malformed shape", () =>
    expect(mergeDebrief({ summary: 3 }, stats)).toBeNull());
});
