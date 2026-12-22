import { expect, it } from "vitest";
import { createInitialState } from "../../src/engine/initialState";
import { mockTask } from "../../src/shared/fixtures";
import {
  pressure,
  projection,
  distribution,
  canWork,
} from "../../src/components/metrics";
it("warns only on new allocations above 85", () => {
  expect([69, 70, 85, 86].map(pressure)).toEqual([
    "normal",
    "warning",
    "warning",
    "critical",
  ]);
  const task = { ...mockTask, ramCost: 30 };
  expect(projection(task, 55).confirm).toBe(false);
  expect(projection(task, 65)).toEqual({ extra: 30, total: 95, confirm: true });
  for (const status of ["active", "suspended"] as const)
    expect(projection({ ...task, status }, 90)).toEqual({
      extra: 0,
      total: 90,
      confirm: false,
    });
});
it("rejects stale, paused, terminal and interrupted work", () => {
  const g = {
    ...createInitialState(),
    phase: "running" as const,
    activeTaskId: mockTask.id,
    tasks: [{ ...mockTask, status: "active" as const }],
  };
  expect(canWork(g, mockTask.id)).toBe(true);
  expect(canWork(g, "stale")).toBe(false);
  for (const phase of ["paused", "lost", "won", "idle"] as const)
    expect(canWork({ ...g, phase }, mockTask.id)).toBe(false);
  for (const key of [
    "switchCooldownMs",
    "breakRemainingMs",
    "distractionRemainingMs",
  ])
    expect(canWork({ ...g, [key]: 1 }, mockTask.id)).toBe(false);
});
it("uses elapsed time and reports idle without double counting", () => {
  const stats = {
    ...createInitialState().stats,
    focusedTimeMs: 6000,
    switchingTimeMs: 1500,
  };
  expect(distribution(stats, 10000).map((p) => p.percent)).toEqual([
    60, 0, 15, 0, 25,
  ]);
  expect(distribution(stats, 7000)).toEqual([]);
  expect(
    distribution(createInitialState().stats, 0).every((p) => p.percent === 0),
  ).toBe(true);
});
