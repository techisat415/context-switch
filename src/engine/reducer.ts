import { MAX_RESOURCE } from "../shared/constants";
import type { GameAction } from "../shared/actions";
import type { GameState } from "../shared/types";
import { createInitialState } from "./initialState";
import { difficultyFor } from "./difficulty";
import { clamp, ramUsedFor } from "./resources";
import { BALANCE } from "./balance";

export function gameReducer(state: GameState, action: GameAction): GameState {
  // Lifecycle actions.
  switch (action.type) {
    case "RESET_GAME":
      return createInitialState();

    case "START_GAME":
      return state.phase === "idle" ? { ...state, phase: "running" } : state;

    case "PAUSE_GAME":
      return state.phase === "running" ? { ...state, phase: "paused" } : state;

    case "RESUME_GAME":
      return state.phase === "paused" ? { ...state, phase: "running" } : state;

    default:
      break;
  }

  // Gameplay actions are ignored outside the running phase.
  if (state.phase !== "running") {
    return state;
  }

  switch (action.type) {
    case "RECEIVE_EVENT":
      return {
        ...state,
        notifications: [...state.notifications, action.event],
      };

    case "TICK": {
      if (!Number.isFinite(action.deltaMs)) {
        return state;
      }

      const dt = Math.min(
        Math.floor(action.deltaMs),
        state.durationMs - state.elapsedMs,
      );

      if (dt <= 0) {
        return state;
      }

      const elapsedMs = state.elapsedMs + dt;

      // Attribute this tick using timer values before decrementing them.
      let stats = state.stats;

      if (state.breakRemainingMs > 0) {
        stats = {
          ...stats,
          breakTimeMs: stats.breakTimeMs + dt,
        };
      } else if (state.distractionRemainingMs > 0) {
        stats = {
          ...stats,
          distractedTimeMs: stats.distractedTimeMs + dt,
        };
      } else if (state.switchCooldownMs > 0) {
        stats = {
          ...stats,
          switchingTimeMs: stats.switchingTimeMs + dt,
        };
      } else if (state.activeTaskId !== null) {
        stats = {
          ...stats,
          focusedTimeMs: stats.focusedTimeMs + dt,
        };
      }

      // Recover resources according to the state at the start of the tick.
      let energy = state.resources.energy;
      let focus = state.resources.focus;

      if (state.breakRemainingMs > 0) {
        energy = clamp(
          energy + (BALANCE.breakEnergyPerSec * dt) / 1000,
          0,
          MAX_RESOURCE,
        );
        focus = clamp(
          focus + (BALANCE.breakFocusPerSec * dt) / 1000,
          0,
          MAX_RESOURCE,
        );
      } else if (
        state.distractionRemainingMs <= 0 &&
        state.switchCooldownMs <= 0
      ) {
        focus = clamp(
          focus + (BALANCE.passiveFocusPerSec * dt) / 1000,
          0,
          MAX_RESOURCE,
        );
      }

      // Decrease all timers, regardless of which timer received the stat time.
      const breakRemainingMs = Math.max(0, state.breakRemainingMs - dt);
      const distractionRemainingMs = Math.max(
        0,
        state.distractionRemainingMs - dt,
      );
      const switchCooldownMs = Math.max(0, state.switchCooldownMs - dt);

      // Fail every overdue task that has not already reached a terminal status.
      let score = state.score;
      let failedTasks = stats.failedTasks;
      let activeTaskId = state.activeTaskId;

      const tasks = state.tasks.map((task) => {
        if (
          task.status === "completed" ||
          task.status === "failed" ||
          elapsedMs < task.deadlineMs
        ) {
          return task;
        }

        failedTasks += 1;
        score = Math.max(0, score - task.reward / 2);

        if (activeTaskId === task.id) {
          activeTaskId = null;
        }

        return { ...task, status: "failed" as const };
      });

      stats = {
        ...stats,
        failedTasks,
      };

      // Recompute RAM after deadline failures have changed task statuses.
      const ramUsed = ramUsedFor(tasks);

      const nextState: GameState = {
        ...state,
        elapsedMs,
        resources: {
          ...state.resources,
          energy,
          focus,
          ramUsed,
        },
        tasks,
        activeTaskId,
        switchCooldownMs,
        breakRemainingMs,
        distractionRemainingMs,
        difficulty: difficultyFor(elapsedMs),
        score,
        stats: {
          ...stats,
          peakRamUsage: Math.max(stats.peakRamUsage, ramUsed),
        },
      };

      // TODO STEP 5: Evaluate terminal game conditions here.

      return nextState;
    }

    default:
      return state;
  }
}
