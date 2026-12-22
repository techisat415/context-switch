import { MAX_RESOURCE, SWITCH_COOLDOWN_MS } from "../shared/constants";
import type { GameState } from "../shared/types";
import { BALANCE } from "./balance";
import { clamp, ramUsedFor } from "./resources";

function withRecomputedRam(state: GameState): GameState {
  const ramUsed = ramUsedFor(state.tasks);

  return {
    ...state,
    resources: {
      ...state.resources,
      ramUsed,
    },
    stats: {
      ...state.stats,
      peakRamUsage: Math.max(state.stats.peakRamUsage, ramUsed),
    },
  };
}

export function selectTask(state: GameState, taskId: string): GameState {
  const target = state.tasks.find((task) => task.id === taskId);

  if (
    !target ||
    target.status === "completed" ||
    target.status === "failed" ||
    target.status === "active" ||
    state.breakRemainingMs > 0
  ) {
    return state;
  }

  const anotherActiveTask = state.tasks.some(
    (task) => task.id !== target.id && task.status === "active",
  );

  const anotherSuspendedTask = state.tasks.some(
    (task) => task.id !== target.id && task.status === "suspended",
  );

  const resumedTask = target.status === "pending" && target.progress > 0;

  const applyPenalty =
    anotherActiveTask || anotherSuspendedTask || resumedTask;

  const tasks = state.tasks.map((task) => {
    if (task.id === target.id) {
      return { ...task, status: "active" as const };
    }

    if (task.status === "active") {
      return { ...task, status: "suspended" as const };
    }

    return task;
  });

  const nextState: GameState = {
    ...state,
    tasks,
    activeTaskId: target.id,
    switchCooldownMs: applyPenalty
      ? SWITCH_COOLDOWN_MS
      : state.switchCooldownMs,
    resources: {
      ...state.resources,
      focus: applyPenalty
        ? clamp(
            state.resources.focus - BALANCE.switchFocusCost,
            0,
            MAX_RESOURCE,
          )
        : state.resources.focus,
    },
    stats: {
      ...state.stats,
      contextSwitches: state.stats.contextSwitches + (applyPenalty ? 1 : 0),
    },
  };

  return withRecomputedRam(nextState);
}

export function suspendTask(
  state: GameState,
  taskId: string,
): GameState {
  if (state.activeTaskId !== taskId) {
    return state;
  }

  const target = state.tasks.find(
    (task) => task.id === taskId && task.status === "active",
  );

  if (!target) {
    return state;
  }

  const nextState: GameState = {
    ...state,
    tasks: state.tasks.map((task) =>
      task.id === taskId
        ? { ...task, status: "suspended" as const }
        : task,
    ),
    activeTaskId: null,
  };

  return withRecomputedRam(nextState);
}

export function closeTask(state: GameState, taskId: string): GameState {
  const target = state.tasks.find(
    (task) =>
      task.id === taskId &&
      (task.status === "active" || task.status === "suspended"),
  );

  if (!target) {
    return state;
  }

  const nextState: GameState = {
    ...state,
    tasks: state.tasks.map((task) =>
      task.id === taskId
        ? { ...task, status: "pending" as const }
        : task,
    ),
    activeTaskId:
      state.activeTaskId === taskId ? null : state.activeTaskId,
  };

  return withRecomputedRam(nextState);
}

export function clearMemory(state: GameState): GameState {
  const hasSuspendedTasks = state.tasks.some(
    (task) => task.status === "suspended",
  );

  if (!hasSuspendedTasks) {
    return state;
  }

  const nextState: GameState = {
    ...state,
    tasks: state.tasks.map((task) =>
      task.status === "suspended"
        ? { ...task, status: "pending" as const }
        : task,
    ),
    resources: {
      ...state.resources,
      focus: clamp(
        state.resources.focus - BALANCE.clearMemoryFocusCost,
        0,
        MAX_RESOURCE,
      ),
    },
  };

  return withRecomputedRam(nextState);
}
