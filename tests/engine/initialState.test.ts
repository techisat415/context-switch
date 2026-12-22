import { describe, expect, it } from "vitest";
import { createInitialState } from "../../src/engine/initialState";
import { GameStateSchema } from "../../src/shared/schemas";

describe("createInitialState", () => {
  it("returns a state that passes GameStateSchema", () => {
    expect(() => GameStateSchema.parse(createInitialState())).not.toThrow();
  });

  it("creates tasks with unique ids", () => {
    const { tasks } = createInitialState();

    expect(tasks).toHaveLength(6);
    expect(new Set(tasks.map((task) => task.id)).size).toBe(tasks.length);
  });

  it("does not share references between calls", () => {
    const first = createInitialState();
    const second = createInitialState();

    expect(first).not.toBe(second);
    expect(first.resources).not.toBe(second.resources);
    expect(first.tasks).not.toBe(second.tasks);
    expect(first.notifications).not.toBe(second.notifications);
    expect(first.stats).not.toBe(second.stats);
    expect(first.stats.shownEvents).not.toBe(second.stats.shownEvents);
    expect(first.stats.openedEvents).not.toBe(second.stats.openedEvents);
    expect(first.stats.ignoredEvents).not.toBe(second.stats.ignoredEvents);

    first.tasks.forEach((task, index) => {
      expect(task).not.toBe(second.tasks[index]);
    });
  });
});
