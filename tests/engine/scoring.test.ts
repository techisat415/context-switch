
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

function selectEmail(): GameState {
  return gameReducer(runningState(), {
    type: "SELECT_TASK",
    taskId: "t-email",
  });
}

describe("WORK_RESULT", () => {
  it("rejects invalid accuracy values", () => {
    const state = selectEmail();

    for (const accuracy of [0, -0.1, 1.1, NaN, Infinity, -Infinity]) {
      expect(
        gameReducer(state, {
          type: "WORK_RESULT",
          taskId: "t-email",
          accuracy,
        }),
      ).toBe(state);
    }
  });

  it("rejects results when the task is not active", () => {
    const state = runningState();

    expect(
      gameReducer(state, {
        type: "WORK_RESULT",
        taskId: "t-email",
        accuracy: 1,
      }),
    ).toBe(state);
  });

  it("rejects results when not running", () => {
    const idle = createInitialState();

    expect(
      gameReducer(idle, {
        type: "WORK_RESULT",
        taskId: "t-email",
        accuracy: 1,
      }),
    ).toBe(idle);

    const paused = {
      ...selectEmail(),
      phase: "paused" as const,
    };

    expect(
      gameReducer(paused, {
        type: "WORK_RESULT",
        taskId: "t-email",
        accuracy: 1,
      }),
    ).toBe(paused);
  });

  it("rejects results while switching, distracted, or on break", () => {
    const base = selectEmail();

    for (const timer of [
      "switchCooldownMs",
      "distractionRemainingMs",
      "breakRemainingMs",
    ] as const) {
      const state = {
        ...base,
        [timer]: 100,
      };

      expect(
        gameReducer(state, {
          type: "WORK_RESULT",
          taskId: "t-email",
          accuracy: 1,
        }),
      ).toBe(state);
    }
  });

  it("collects the task reward exactly once", () => {
    let state = selectEmail();
    let attempts = 0;

    while (state.activeTaskId !== null && attempts < 20) {
      state = gameReducer(state, {
        type: "WORK_RESULT",
        taskId: "t-email",
        accuracy: 1,
      });
      attempts += 1;
    }

    expect(attempts).toBeGreaterThan(0);
    expect(state.tasks.find((task) => task.id === "t-email")?.status).toBe(
      "completed",
    );
    expect(state.tasks.find((task) => task.id === "t-email")?.progress).toBe(
      100,
    );
    expect(state.activeTaskId).toBeNull();
    expect(state.stats.completedTasks).toBe(1);

    // Every successful attempt adds 10 points; the reward is added once.
    expect(state.score).toBe(attempts * 10 + 100);

    const afterCompletion = gameReducer(state, {
      type: "WORK_RESULT",
      taskId: "t-email",
      accuracy: 1,
    });

    expect(afterCompletion).toBe(state);
    expect(afterCompletion.score).toBe(state.score);
    expect(afterCompletion.stats.completedTasks).toBe(1);
  });

  it("creates new resources, stats, and task objects on a successful result", () => {
    const state = selectEmail();

    const next = gameReducer(state, {
      type: "WORK_RESULT",
      taskId: "t-email",
      accuracy: 0.5,
    });

    expect(next).not.toBe(state);
    expect(next.resources).not.toBe(state.resources);
    expect(next.stats).not.toBe(state.stats);
    expect(next.tasks).not.toBe(state.tasks);
    expect(next.tasks.find((task) => task.id === "t-email")).not.toBe(
      state.tasks.find((task) => task.id === "t-email"),
    );

    expect(state.resources.energy).toBe(100);
    expect(state.tasks.find((task) => task.id === "t-email")?.progress).toBe(
      0,
    );
  });
});

describe("terminal conditions", () => {
  it("loses on RAM overload and applies the penalty once", () => {
    let state: GameState = {
      ...runningState(),
      score: 1000,
    };

    for (const taskId of [
      "t-assignment",
      "t-dsa",
      "t-oa",
      "t-email",
      "t-home",
    ]) {
      state = gameReducer(state, {
        type: "SELECT_TASK",
        taskId,
      });
    }

    expect(state.resources.ramUsed).toBe(100);
    expect(state.phase).toBe("lost");
    expect(state.score).toBe(800);

    expect(
      gameReducer(state, {
        type: "TICK",
        deltaMs: 100,
      }),
    ).toBe(state);
  });

  it("loses when energy reaches zero", () => {
    const selected = selectEmail();

    const state = {
      ...selected,
      resources: {
        ...selected.resources,
        energy: 1,
      },
    };

    const next = gameReducer(state, {
      type: "WORK_RESULT",
      taskId: "t-email",
      accuracy: 1,
    });

    expect(next.resources.energy).toBe(0);
    expect(next.phase).toBe("lost");
  });

  it("wins at timeout with four of six tasks completed", () => {
    const base = runningState();

    const state: GameState = {
      ...base,
      elapsedMs: base.durationMs - 100,
      tasks: base.tasks.map((task, index) =>
        index < 4 ? { ...task, status: "completed" as const } : task,
      ),
      stats: {
        ...base.stats,
        completedTasks: 4,
      },
    };

    const next = gameReducer(state, {
      type: "TICK",
      deltaMs: 100,
    });

    expect(next.phase).toBe("won");
    expect(next.stats.completedTasks).toBe(4);
    expect(next.stats.failedTasks).toBe(2);
  });

  it("loses at timeout with three of six tasks completed", () => {
    const base = runningState();

    const state: GameState = {
      ...base,
      elapsedMs: base.durationMs - 100,
      tasks: base.tasks.map((task, index) =>
        index < 3 ? { ...task, status: "completed" as const } : task,
      ),
      stats: {
        ...base.stats,
        completedTasks: 3,
      },
    };

    const next = gameReducer(state, {
      type: "TICK",
      deltaMs: 100,
    });

    expect(next.phase).toBe("lost");
    expect(next.stats.completedTasks).toBe(3);
    expect(next.stats.failedTasks).toBe(3);
  });

  it("ignores every action after the game ends except RESET_GAME", () => {
    const base = runningState();

    const lost: GameState = {
      ...base,
      resources: {
        ...base.resources,
        energy: 0,
      },
    };

    const terminal = gameReducer(lost, {
      type: "RECEIVE_EVENT",
      event: {
        id: "event-1",
        category: "system",
        title: "Test event",
        message: "Test",
        urgency: "low",
        isImportant: false,
      },
    });

    expect(terminal.phase).toBe("lost");

    const ignoredActions = [
      { type: "START_GAME" },
      { type: "PAUSE_GAME" },
      { type: "RESUME_GAME" },
      { type: "TICK", deltaMs: 100 },
      { type: "SELECT_TASK", taskId: "t-email" },
      { type: "SUSPEND_TASK", taskId: "t-email" },
      { type: "CLOSE_TASK", taskId: "t-email" },
      { type: "WORK_RESULT", taskId: "t-email", accuracy: 1 },
      { type: "TOGGLE_DND" },
      { type: "TAKE_BREAK" },
      { type: "CLEAR_MEMORY" },
    ] as const;

    for (const action of ignoredActions) {
      expect(gameReducer(terminal, action)).toBe(terminal);
    }

    const reset = gameReducer(terminal, { type: "RESET_GAME" });

    expect(reset).not.toBe(terminal);
    expect(reset.phase).toBe("idle");
    expect(reset.elapsedMs).toBe(0);
  });
});
