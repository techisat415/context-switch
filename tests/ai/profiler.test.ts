import { describe, expect, it } from "vitest";
import {
  calculateSusceptibility,
  selectCategory,
  selectTargetCategories,
} from "../../src/ai/profiler";
import { extractTelemetry } from "../../src/ai/telemetry";
import { TelemetrySchema } from "../../src/shared/schemas";
import { createInitialState } from "../../src/engine/initialState";
import { counts, seeded, statsWith } from "./helpers";

const observed = statsWith({
  shownEvents: counts({
    career: 10,
    social: 10,
    entertainment: 10,
    academic: 10,
    system: 10,
  }),
  openedEvents: counts({ career: 8, social: 3, entertainment: 1, system: 10 }),
});

describe("susceptibility", () => {
  it("matches the documented examples", () => {
    const profile = calculateSusceptibility(observed);
    expect(profile.career).toBeCloseTo(0.75);
    expect(profile.social).toBeCloseTo(0.33, 2);
    expect(profile.entertainment).toBeCloseTo(0.17, 2);
  });
  it("starts neutral and stays within 0 and 1", () => {
    expect(calculateSusceptibility(statsWith()).career).toBe(0.5);
    const odd = statsWith({ openedEvents: counts({ career: 9 }) });
    expect(calculateSusceptibility(odd).career).toBeLessThanOrEqual(1);
  });
});

describe("category selection", () => {
  it("observes every category once before exploiting", () => {
    for (let seed = 0; seed < 20; seed++)
      expect(
        selectTargetCategories(statsWith(), 4, seeded(seed)).sort(),
      ).toEqual(["academic", "career", "entertainment", "social"]);
  });
  it("exploits about 80% of the time and never picks system", () => {
    const random = seeded(1);
    const picks = Array.from({ length: 5000 }, () =>
      selectCategory(observed, random),
    );
    const favourite = picks.filter((p) => p.category === "career").length;
    expect(favourite / picks.length).toBeGreaterThan(0.77);
    expect(favourite / picks.length).toBeLessThan(0.83);
    expect(picks.some((p) => p.category === "system")).toBe(false);
    expect(
      picks.every(
        (p) => (p.reason === "exploit") === (p.category === "career"),
      ),
    ).toBe(true);
  });
  it("handles a random source at its upper edge", () =>
    expect(selectCategory(statsWith(), () => 1).category).toBeDefined());
});

describe("telemetry", () => {
  it("is compact, valid and limited to game data", () => {
    const state = createInitialState();
    const telemetry = extractTelemetry({
      ...state,
      activeTaskId: state.tasks[0].id,
      elapsedMs: 1000,
      resources: { energy: 41.7, ramUsed: 101, focus: -1 },
    });
    expect(TelemetrySchema.strict().parse(telemetry).context).toEqual({
      activeTask: state.tasks[0].title,
      energy: 42,
      ramUsed: 100,
      focus: 0,
      difficulty: 1,
      remainingTimeMs: state.durationMs - 1000,
    });
  });
});
