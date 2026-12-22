import { describe, expect, it } from "vitest";
import { createInitialState } from "../../src/engine/initialState";
import { gameReducer } from "../../src/engine/reducer";
import type { GameState } from "../../src/shared/types";

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object") {
    Object.freeze(value);

    for (const child of Object.values(value)) {
      deepFreeze(child);
    }
  }

  return value;
}

function runningState(): GameState {
  return {
    ...createInitialState(),
    phase: "running",
  };
}

describe("game lifecycle", () => {
  it("transitions from idle to running", () => {
    const state = createInitialState();
    const next = gameReducer(state, { type: "START_GAME" });

    expect(next.phase).toBe("running");
    expect(state.phase).toBe("idle");
  });

  it("transitions from running to paused", () => {
    const state = runningState();
    const next = gameReducer(state, { type: "PAUSE_GAME" });

    expect(next.phase).toBe("paused");
    expect(state.phase).toBe("running");
  });

  it("transitions from paused to running", () => {
    const state = {
      ...runningState(),
      phase: "paused" as const,
    };

    const next = gameReducer(state, { type: "RESUME_GAME" });

    expect(next.phase).toBe("running");
    expect(state.phase).toBe("paused");
  });

  it("resets from any phase", () => {
    const phases = ["idle", "running", "paused", "won", "lost"] as const;

    for (const phase of phases) {
      const state = {
        ...createInitialState(),
        phase,
        elapsedMs: 5000,
        score: 100,
      };

      const next = gameReducer(state, { type: "RESET_GAME" });

      expect(next.phase).toBe("idle");
      expect(next.elapsedMs).toBe(0);
      expect(next.score).toBe(0);
    }
  });

  it("ignores gameplay actions while idle", () => {
    const state = createInitialState();

    const ticked = gameReducer(state, {
      type: "TICK",
      deltaMs: 1000,
    });

    const eventReceived = gameReducer(state, {
      type: "RECEIVE_EVENT",
      event: {
        id: "event-1",
        category: "social",
        title: "Test event",
        message: "Test message",
        urgency: "low",
        isImportant: false,
      },
    });

    const taskSelected = gameReducer(state, {
      type: "SELECT_TASK",
      taskId: "t-assignment",
    });

    expect(ticked).toBe(state);
    expect(eventReceived).toBe(state);
    expect(taskSelected).toBe(state);
  });

  it("ignores gameplay actions while paused", () => {
    const state = {
      ...runningState(),
      phase: "paused" as const,
    };

    const ticked = gameReducer(state, {
      type: "TICK",
      deltaMs: 1000,
    });

    const eventReceived = gameReducer(state, {
      type: "RECEIVE_EVENT",
      event: {
        id: "event-1",
        category: "social",
        title: "Test event",
        message: "Test message",
        urgency: "low",
        isImportant: false,
      },
    });

    expect(ticked).toBe(state);
    expect(eventReceived).toBe(state);
  });

  it("allows RECEIVE_EVENT while running", () => {
    const state = runningState();
    const event = {
      id: "event-1",
      category: "social" as const,
      title: "Test event",
      message: "Test message",
      urgency: "low" as const,
      isImportant: false,
    };

    const next = gameReducer(state, {
      type: "RECEIVE_EVENT",
      event,
    });

    expect(next.notifications).toEqual([event]);
    expect(state.notifications).toHaveLength(0);
  });
});

describe("TICK", () => {
  it("ignores non-finite and non-positive delta values", () => {
    const state = runningState();

    expect(gameReducer(state, { type: "TICK", deltaMs: 0 })).toBe(state);
    expect(gameReducer(state, { type: "TICK", deltaMs: -10 })).toBe(state);
    expect(gameReducer(state, { type: "TICK", deltaMs: NaN })).toBe(state);
    expect(gameReducer(state, { type: "TICK", deltaMs: Infinity })).toBe(
      state,
    );
  });

  it("floors deltaMs and caps it at the remaining game duration", () => {
    const state = {
      ...runningState(),
      elapsedMs: 179900,
    };

    const next = gameReducer(state, {
      type: "TICK",
      deltaMs: 500.8,
    });

    expect(next.elapsedMs).toBe(180000);
  });

  it("fails an overdue task once and applies its penalty once", () => {
    const state = {
      ...runningState(),
      score: 500,
      activeTaskId: "t-assignment",
      tasks: createInitialState().tasks.map((task) =>
        task.id === "t-assignment"
          ? { ...task, status: "active" as const, deadlineMs: 1000 }
          : { ...task, deadlineMs: 100000 },
      ),
    };

    const next = gameReducer(state, {
      type: "TICK",
      deltaMs: 1000,
    });

    expect(next.tasks.find((task) => task.id === "t-assignment")?.status).toBe(
      "failed",
    );
    expect(next.stats.failedTasks).toBe(1);
    expect(next.score).toBe(400);
    expect(next.activeTaskId).toBeNull();
    expect(next.resources.ramUsed).toBe(0);

    const afterSecondTick = gameReducer(next, {
      type: "TICK",
      deltaMs: 100,
    });

    expect(afterSecondTick.stats.failedTasks).toBe(1);
    expect(afterSecondTick.score).toBe(400);
  });

  it("attributes each tick to exactly one time statistic", () => {
    const cases = [
      {
        name: "break takes priority",
        overrides: {
          breakRemainingMs: 500,
          distractionRemainingMs: 500,
          switchCooldownMs: 500,
          activeTaskId: "t-assignment",
        },
        expected: "breakTimeMs",
      },
      {
        name: "distraction takes priority over switching and focus",
        overrides: {
          distractionRemainingMs: 500,
          switchCooldownMs: 500,
          activeTaskId: "t-assignment",
        },
        expected: "distractedTimeMs",
      },
      {
        name: "switching takes priority over focus",
        overrides: {
          switchCooldownMs: 500,
          activeTaskId: "t-assignment",
        },
        expected: "switchingTimeMs",
      },
      {
        name: "active task receives focused time",
        overrides: {
          activeTaskId: "t-assignment",
        },
        expected: "focusedTimeMs",
      },
      {
        name: "no timer or active task receives no time",
        overrides: {},
        expected: null,
      },
    ] as const;

    for (const testCase of cases) {
      const state = {
        ...runningState(),
        ...testCase.overrides,
      };

      const next = gameReducer(state, {
        type: "TICK",
        deltaMs: 100,
      });

      const timeStats = [
        "focusedTimeMs",
        "distractedTimeMs",
        "switchingTimeMs",
        "breakTimeMs",
      ] as const;

      for (const stat of timeStats) {
        expect(next.stats[stat]).toBe(
          stat === testCase.expected ? 100 : 0,
        );
      }

      expect(
        timeStats.reduce((total, stat) => total + next.stats[stat], 0),
      ).toBe(testCase.expected === null ? 0 : 100);
    }
  });

  it("recovers resources during a break and decreases all timers", () => {
    const state = {
      ...runningState(),
      resources: {
        energy: 50,
        focus: 50,
        ramUsed: 0,
      },
      breakRemainingMs: 500,
      distractionRemainingMs: 300,
      switchCooldownMs: 200,
    };

    const next = gameReducer(state, {
      type: "TICK",
      deltaMs: 100,
    });

    expect(next.resources.energy).toBeCloseTo(50.4);
    expect(next.resources.focus).toBeCloseTo(50.3);
    expect(next.breakRemainingMs).toBe(400);
    expect(next.distractionRemainingMs).toBe(200);
    expect(next.switchCooldownMs).toBe(100);
  });

  it("passively recovers focus only when not distracted or switching", () => {
    const state = {
      ...runningState(),
      resources: {
        energy: 50,
        focus: 50,
        ramUsed: 0,
      },
    };

    const next = gameReducer(state, {
      type: "TICK",
      deltaMs: 1000,
    });

    expect(next.resources.energy).toBe(50);
    expect(next.resources.focus).toBe(51);
  });

  it("does not mutate a deeply frozen input state", () => {
    const state = deepFreeze({
      ...runningState(),
      activeTaskId: "t-assignment",
      tasks: createInitialState().tasks.map((task) =>
        task.id === "t-assignment"
          ? { ...task, status: "active" as const }
          : task,
      ),
    });

    const next = gameReducer(state, {
      type: "TICK",
      deltaMs: 100,
    });

    expect(next).not.toBe(state);
    expect(state.elapsedMs).toBe(0);
    expect(state.stats.focusedTimeMs).toBe(0);
    expect(state.tasks[0].status).toBe("active");
  });
});
