import { describe, expect, it } from "vitest";
import { SWITCH_COOLDOWN_MS } from "../../src/shared/constants";
import { createInitialState } from "../../src/engine/initialState";
import { gameReducer } from "../../src/engine/reducer";
import type { GameState } from "../../src/shared/types";

function runningState(): GameState {
  return {
    ...createInitialState(),
    phase: "running",
  };
}

function activeTaskIds(state: GameState): string[] {
  return state.tasks
    .filter((task) => task.status === "active")
    .map((task) => task.id);
}

describe("task scheduler", () => {
  it("selects the first task without a switch penalty", () => {
    const state = runningState();

    const next = gameReducer(state, {
      type: "SELECT_TASK",
      taskId: "t-assignment",
    });

    expect(next.activeTaskId).toBe("t-assignment");
    expect(activeTaskIds(next)).toEqual(["t-assignment"]);
    expect(next.switchCooldownMs).toBe(0);
    expect(next.resources.focus).toBe(state.resources.focus);
    expect(next.stats.contextSwitches).toBe(0);
    expect(next.resources.ramUsed).toBe(25);
    expect(next.stats.peakRamUsage).toBe(25);
  });

  it("applies exactly one switch penalty when switching from A to B", () => {
    const state = gameReducer(runningState(), {
      type: "SELECT_TASK",
      taskId: "t-assignment",
    });

    const next = gameReducer(state, {
      type: "SELECT_TASK",
      taskId: "t-dsa",
    });

    expect(next.activeTaskId).toBe("t-dsa");
    expect(activeTaskIds(next)).toEqual(["t-dsa"]);
    expect(next.tasks.find((task) => task.id === "t-assignment")?.status).toBe(
      "suspended",
    );
    expect(next.switchCooldownMs).toBe(SWITCH_COOLDOWN_MS);
    expect(next.resources.focus).toBe(state.resources.focus - 5);
    expect(next.stats.contextSwitches).toBe(1);
    expect(next.resources.ramUsed).toBe(45);
  });

  it("keeps only one active task when selecting B after suspending A", () => {
    let state = gameReducer(runningState(), {
      type: "SELECT_TASK",
      taskId: "t-assignment",
    });

    state = gameReducer(state, {
      type: "SUSPEND_TASK",
      taskId: "t-assignment",
    });

    expect(state.activeTaskId).toBeNull();
    expect(state.resources.ramUsed).toBe(25);

    const next = gameReducer(state, {
      type: "SELECT_TASK",
      taskId: "t-dsa",
    });

    expect(next.activeTaskId).toBe("t-dsa");
    expect(activeTaskIds(next)).toEqual(["t-dsa"]);
    expect(next.tasks.find((task) => task.id === "t-assignment")?.status).toBe(
      "suspended",
    );
    expect(next.switchCooldownMs).toBe(SWITCH_COOLDOWN_MS);
    expect(next.stats.contextSwitches).toBe(1);
    expect(next.resources.ramUsed).toBe(45);
  });

  it("returns the same state when reselecting the active task", () => {
    const state = gameReducer(runningState(), {
      type: "SELECT_TASK",
      taskId: "t-assignment",
    });

    expect(
      gameReducer(state, {
        type: "SELECT_TASK",
        taskId: "t-assignment",
      }),
    ).toBe(state);
  });

  it("ignores unknown, completed, failed, and break-time selections", () => {
    const state = runningState();

    expect(
      gameReducer(state, {
        type: "SELECT_TASK",
        taskId: "unknown",
      }),
    ).toBe(state);

    const terminalTasks = {
      ...state,
      tasks: state.tasks.map((task) =>
        task.id === "t-assignment"
          ? { ...task, status: "completed" as const }
          : task.id === "t-dsa"
            ? { ...task, status: "failed" as const }
            : task,
      ),
    };

    expect(
      gameReducer(terminalTasks, {
        type: "SELECT_TASK",
        taskId: "t-assignment",
      }),
    ).toBe(terminalTasks);

    expect(
      gameReducer(terminalTasks, {
        type: "SELECT_TASK",
        taskId: "t-dsa",
      }),
    ).toBe(terminalTasks);

    const duringBreak = {
      ...state,
      breakRemainingMs: 1000,
    };

    expect(
      gameReducer(duringBreak, {
        type: "SELECT_TASK",
        taskId: "t-assignment",
      }),
    ).toBe(duringBreak);
  });

  it("suspends only the active task and keeps its RAM allocated", () => {
    const selected = gameReducer(runningState(), {
      type: "SELECT_TASK",
      taskId: "t-assignment",
    });

    const next = gameReducer(selected, {
      type: "SUSPEND_TASK",
      taskId: "t-assignment",
    });

    expect(next.activeTaskId).toBeNull();
    expect(next.tasks[0].status).toBe("suspended");
    expect(next.resources.ramUsed).toBe(25);
    expect(next.stats.peakRamUsage).toBe(25);

    expect(
      gameReducer(next, {
        type: "SUSPEND_TASK",
        taskId: "t-assignment",
      }),
    ).toBe(next);
  });

  it("closes an active task, releases RAM, and keeps progress", () => {
    const selected = gameReducer(runningState(), {
      type: "SELECT_TASK",
      taskId: "t-assignment",
    });

    const progressed = {
      ...selected,
      tasks: selected.tasks.map((task) =>
        task.id === "t-assignment" ? { ...task, progress: 2 } : task,
      ),
    };

    const next = gameReducer(progressed, {
      type: "CLOSE_TASK",
      taskId: "t-assignment",
    });

    const closedTask = next.tasks.find(
      (task) => task.id === "t-assignment",
    );

    expect(next.activeTaskId).toBeNull();
    expect(closedTask?.status).toBe("pending");
    expect(closedTask?.progress).toBe(2);
    expect(next.resources.ramUsed).toBe(0);
    expect(next.stats.peakRamUsage).toBe(25);
  });

  it("closes a suspended task and releases its RAM", () => {
    let state = gameReducer(runningState(), {
      type: "SELECT_TASK",
      taskId: "t-assignment",
    });

    state = gameReducer(state, {
      type: "SUSPEND_TASK",
      taskId: "t-assignment",
    });

    const next = gameReducer(state, {
      type: "CLOSE_TASK",
      taskId: "t-assignment",
    });

    expect(next.tasks[0].status).toBe("pending");
    expect(next.resources.ramUsed).toBe(0);
    expect(next.activeTaskId).toBeNull();
  });

  it("reopening a closed task with progress incurs a switch penalty", () => {
    let state = gameReducer(runningState(), {
      type: "SELECT_TASK",
      taskId: "t-assignment",
    });

    state = {
      ...state,
      tasks: state.tasks.map((task) =>
        task.id === "t-assignment" ? { ...task, progress: 2 } : task,
      ),
    };

    state = gameReducer(state, {
      type: "CLOSE_TASK",
      taskId: "t-assignment",
    });

    const next = gameReducer(state, {
      type: "SELECT_TASK",
      taskId: "t-assignment",
    });

    expect(next.tasks[0].status).toBe("active");
    expect(next.tasks[0].progress).toBe(2);
    expect(next.switchCooldownMs).toBe(SWITCH_COOLDOWN_MS);
    expect(next.resources.focus).toBe(state.resources.focus - 5);
    expect(next.stats.contextSwitches).toBe(1);
  });

  it("clears suspended tasks, preserves progress, and charges focus once", () => {
    let state = gameReducer(runningState(), {
      type: "SELECT_TASK",
      taskId: "t-assignment",
    });

    state = gameReducer(state, {
      type: "SUSPEND_TASK",
      taskId: "t-assignment",
    });

    state = {
      ...state,
      tasks: state.tasks.map((task) =>
        task.id === "t-assignment" ? { ...task, progress: 3 } : task,
      ),
    };

    const next = gameReducer(state, { type: "CLEAR_MEMORY" });

    expect(next.tasks[0].status).toBe("pending");
    expect(next.tasks[0].progress).toBe(3);
    expect(next.resources.ramUsed).toBe(0);
    expect(next.resources.focus).toBe(state.resources.focus - 10);

    expect(gameReducer(next, { type: "CLEAR_MEMORY" })).toBe(next);
  });

  it("does not allow more than one active task after a sequence of selections", () => {
    let state = runningState();

    for (const taskId of ["t-assignment", "t-dsa", "t-oa", "t-email"]) {
      state = gameReducer(state, {
        type: "SELECT_TASK",
        taskId,
      });

      expect(activeTaskIds(state)).toHaveLength(1);
      expect(activeTaskIds(state)).toEqual([taskId]);
    }
  });
});
