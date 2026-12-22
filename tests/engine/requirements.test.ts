
import { describe, expect, it } from "vitest";
import { createInitialState } from "../../src/engine/initialState";
import { gameReducer } from "../../src/engine/reducer";
import type { GameState } from "../../src/shared/types";

function runningState(): GameState {
  return {
    ...createInitialState(),
    phase: "running",
  };
}

function expectRamInvariant(state: GameState): void {
  const expected = Math.min(
    100,
    state.tasks.reduce(
      (sum, task) =>
        task.status === "active" || task.status === "suspended"
          ? sum + task.ramCost
          : sum,
      0,
    ),
  );

  expect(state.resources.ramUsed).toBe(expected);
}

describe("Steps 1–4 requirements", () => {
  it("has varied task parameters", () => {
    const { tasks } = createInitialState();

    for (const field of [
      "ramCost",
      "energyCost",
      "reward",
      "deadlineMs",
      "workRequired",
    ] as const) {
      expect(new Set(tasks.map((task) => task[field])).size).toBeGreaterThan(1);
    }
  });

  it("preserves the RAM invariant across actions", () => {
    let state = runningState();
    expectRamInvariant(state);

    const actions = [
      { type: "SELECT_TASK", taskId: "t-assignment" },
      { type: "SUSPEND_TASK", taskId: "t-assignment" },
      { type: "SELECT_TASK", taskId: "t-dsa" },
      { type: "CLOSE_TASK", taskId: "t-assignment" },
      { type: "TICK", deltaMs: 100 },
      {
        type: "RECEIVE_EVENT",
        event: {
          id: "event-1",
          category: "system",
          title: "Test event",
          message: "Test",
          urgency: "low",
          isImportant: false,
        },
      },
      { type: "PAUSE_GAME" },
      { type: "RESUME_GAME" },
      { type: "RESET_GAME" },
    ] as const;

    for (const action of actions) {
      state = gameReducer(state, action);
      expectRamInvariant(state);
    }
  });

  it("does not double-count RAM when selecting active or suspended tasks", () => {
    let state = gameReducer(runningState(), {
      type: "SELECT_TASK",
      taskId: "t-assignment",
    });

    expectRamInvariant(state);

    const reselectedActive = gameReducer(state, {
      type: "SELECT_TASK",
      taskId: "t-assignment",
    });

    expect(reselectedActive).toBe(state);

    state = gameReducer(state, {
      type: "SUSPEND_TASK",
      taskId: "t-assignment",
    });

    state = gameReducer(state, {
      type: "SELECT_TASK",
      taskId: "t-dsa",
    });

    const ramBeforeReselect = state.resources.ramUsed;

    state = gameReducer(state, {
      type: "SELECT_TASK",
      taskId: "t-assignment",
    });

    expectRamInvariant(state);
    expect(state.resources.ramUsed).toBe(ramBeforeReselect);
    expect(state.activeTaskId).toBe("t-assignment");
  });

  it("keeps progress when closing active and suspended tasks", () => {
    let state = gameReducer(runningState(), {
      type: "SELECT_TASK",
      taskId: "t-assignment",
    });

    state = {
      ...state,
      tasks: state.tasks.map((task) =>
        task.id === "t-assignment" ? { ...task, progress: 3 } : task,
      ),
    };

    state = gameReducer(state, {
      type: "CLOSE_TASK",
      taskId: "t-assignment",
    });

    expect(
      state.tasks.find((task) => task.id === "t-assignment")?.progress,
    ).toBe(3);
    expectRamInvariant(state);

    state = gameReducer(state, {
      type: "SELECT_TASK",
      taskId: "t-assignment",
    });

    state = gameReducer(state, {
      type: "SUSPEND_TASK",
      taskId: "t-assignment",
    });

    state = gameReducer(state, {
      type: "CLOSE_TASK",
      taskId: "t-assignment",
    });

    expect(
      state.tasks.find((task) => task.id === "t-assignment")?.progress,
    ).toBe(3);
    expectRamInvariant(state);
  });

  it("counts down switch cooldown without going below zero", () => {
    let state = gameReducer(runningState(), {
      type: "SELECT_TASK",
      taskId: "t-assignment",
    });

    state = gameReducer(state, {
      type: "SELECT_TASK",
      taskId: "t-dsa",
    });

    expect(state.switchCooldownMs).toBe(1500);

    state = gameReducer(state, { type: "TICK", deltaMs: 1000 });
    expect(state.switchCooldownMs).toBe(500);

    state = gameReducer(state, { type: "TICK", deltaMs: 1000 });
    expect(state.switchCooldownMs).toBe(0);

    state = gameReducer(state, { type: "TICK", deltaMs: 5000 });
    expect(state.switchCooldownMs).toBe(0);
  });

  it("attributes each TICK to at most one time statistic", () => {
    const state: GameState = {
      ...runningState(),
      activeTaskId: "t-assignment",
      breakRemainingMs: 1000,
      distractionRemainingMs: 1000,
      switchCooldownMs: 1000,
    };

    const next = gameReducer(state, {
      type: "TICK",
      deltaMs: 100,
    });

    expect(next.stats.breakTimeMs - state.stats.breakTimeMs).toBe(100);
    expect(next.stats.distractedTimeMs).toBe(state.stats.distractedTimeMs);
    expect(next.stats.switchingTimeMs).toBe(state.stats.switchingTimeMs);
    expect(next.stats.focusedTimeMs).toBe(state.stats.focusedTimeMs);
  });

  it("recomputes RAM and creates new changed objects after deadline failure", () => {
    let state = gameReducer(runningState(), {
      type: "SELECT_TASK",
      taskId: "t-email",
    });

    state = {
      ...state,
      elapsedMs: state.tasks.find((t) => t.id === "t-email")!.deadlineMs - 100,
    };

    const next = gameReducer(state, {
      type: "TICK",
      deltaMs: 100,
    });

    expect(next.tasks.find((task) => task.id === "t-email")?.status).toBe(
      "failed",
    );
    expect(next.activeTaskId).toBeNull();
    expect(next.stats.failedTasks).toBe(state.stats.failedTasks + 1);
    expectRamInvariant(next);

    expect(next.resources).not.toBe(state.resources);
    expect(next.stats).not.toBe(state.stats);
    expect(next.tasks).not.toBe(state.tasks);
    expect(
      next.tasks.find((task) => task.id === "t-email"),
    ).not.toBe(state.tasks.find((task) => task.id === "t-email"));

    // The input state and its task objects were not mutated.
    expect(state.tasks.find((task) => task.id === "t-email")?.status).toBe(
      "active",
    );
    expect(state.resources.ramUsed).toBe(10);
  });
});
