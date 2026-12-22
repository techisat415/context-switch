
import { MAX_RESOURCE } from "../shared/constants";
import type { GameState } from "../shared/types";
import { clamp, efficiency, ramUsedFor } from "./resources";

export function applyWorkResult(
  state: GameState,
  taskId: string,
  accuracy: number,
): GameState {
  if (
    state.phase !== "running" ||
    taskId !== state.activeTaskId ||
    !Number.isFinite(accuracy) ||
    accuracy < 0 ||
    accuracy > 1 ||
    accuracy === 0 ||
    state.switchCooldownMs > 0 ||
    state.distractionRemainingMs > 0 ||
    state.breakRemainingMs > 0
  ) {
    return state;
  }

  const task = state.tasks.find(
    (candidate) => candidate.id === taskId && candidate.status === "active",
  );

  if (!task) {
    return state;
  }

  // Calculate efficiency before charging the energy cost.
  const gain =
    (100 * accuracy * efficiency(state.resources)) / task.workRequired;

  let progress = Math.min(100, task.progress + gain);

  if (progress >= 99.999) {
    progress = 100;
  }

  const completed = progress === 100;

  const tasks = state.tasks.map((candidate) =>
    candidate.id === taskId
      ? {
          ...candidate,
          progress,
          status: completed ? ("completed" as const) : candidate.status,
        }
      : candidate,
  );

  const ramUsed = ramUsedFor(tasks);

  return {
    ...state,
    tasks,
    activeTaskId: completed ? null : state.activeTaskId,
    resources: {
      ...state.resources,
      energy: Math.max(
        0,
        state.resources.energy - task.energyCost,
      ),
      ramUsed,
    },
    score:
      state.score +
      10 * accuracy +
      (completed ? task.reward : 0),
    stats: {
      ...state.stats,
      completedTasks:
        state.stats.completedTasks + (completed ? 1 : 0),
      peakRamUsage: Math.max(state.stats.peakRamUsage, ramUsed),
    },
  };
}

export function evaluateTerminal(state: GameState): GameState {
  // Terminal states are immutable until RESET_GAME.
  if (state.phase === "won" || state.phase === "lost") {
    return state;
  }

  const activeTask = state.tasks.find(
    (task) => task.id === state.activeTaskId,
  );

  const activeTaskId =
    activeTask?.status === "active" ? state.activeTaskId : null;

  // 1. RAM overload.
  if (state.resources.ramUsed >= MAX_RESOURCE) {
    return {
      ...state,
      phase: "lost",
      score: Math.max(0, state.score - 200),
      activeTaskId,
    };
  }

  // 2. All tasks completed.
  if (state.tasks.every((task) => task.status === "completed")) {
    return {
      ...state,
      phase: "won",
      activeTaskId,
    };
  }

  // 3. Energy exhaustion.
  if (state.resources.energy <= 0) {
    return {
      ...state,
      phase: "lost",
      activeTaskId,
    };
  }

  // 4. Time expired or all tasks have reached a final status.
  const timeExpired = state.elapsedMs >= state.durationMs;
  const allTasksSettled = state.tasks.every(
    (task) => task.status === "completed" || task.status === "failed",
  );

  if (timeExpired || allTasksSettled) {
    const requiredCompletions = Math.ceil(
      (2 * state.tasks.length) / 3,
    );

    return {
      ...state,
      phase:
        state.stats.completedTasks >= requiredCompletions ? "won" : "lost",
      activeTaskId,
    };
  }

  return state;
}
