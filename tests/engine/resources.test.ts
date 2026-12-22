import { describe, expect, it } from "vitest";
import { createInitialState } from "../../src/engine/initialState";
import {
  clamp,
  efficiency,
  memoryMultiplier,
  ramUsedFor,
} from "../../src/engine/resources";

describe("clamp", () => {
  it("keeps values within the inclusive bounds", () => {
    expect(clamp(-1, 0, 100)).toBe(0);
    expect(clamp(50, 0, 100)).toBe(50);
    expect(clamp(101, 0, 100)).toBe(100);
    expect(clamp(0, 0, 100)).toBe(0);
    expect(clamp(100, 0, 100)).toBe(100);
  });
});

describe("memoryMultiplier", () => {
  it("returns the expected multiplier at RAM boundaries", () => {
    expect(memoryMultiplier(0)).toBe(1);
    expect(memoryMultiplier(70)).toBe(1);
    expect(memoryMultiplier(85)).toBeCloseTo(0.6);
    expect(memoryMultiplier(100)).toBeCloseTo(0.2);
  });

  it("does not fall below the minimum above 100 RAM", () => {
    expect(memoryMultiplier(120)).toBe(0.2);
  });
});

describe("efficiency", () => {
  it("combines energy, focus, and the memory multiplier", () => {
    expect(efficiency({ energy: 50, focus: 80, ramUsed: 85 })).toBeCloseTo(
      0.24,
    );
  });
});

describe("ramUsedFor", () => {
  it("sums only active and suspended task RAM, capped at MAX_RESOURCE", () => {
    const tasks = createInitialState().tasks.map((task) => ({
      ...task,
      ramCost: 30,
    }));

    tasks[0].status = "active";
    tasks[1].status = "suspended";
    tasks[2].status = "pending";
    tasks[3].status = "completed";
    tasks[4].status = "failed";

    expect(ramUsedFor(tasks)).toBe(60);

    expect(
      ramUsedFor([
        { ...tasks[0], ramCost: 80 },
        { ...tasks[1], ramCost: 80 },
      ]),
    ).toBe(100);
  });
});
