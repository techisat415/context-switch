import type { GameAction } from "../shared/actions";
import { MAX_RESOURCE } from "../shared/constants";
import type { GameState } from "../shared/types";
import { BALANCE } from "./balance";
import { createInitialState } from "./initialState";
import { difficultyFor } from "./difficulty";
import { clamp, ramUsedFor } from "./resources";
import { clearMemory, closeTask, selectTask, suspendTask } from "./scheduler";
import { applyWorkResult, evaluateTerminal } from "./scoring";
import { receiveEvent, respondEvent, takeBreak, toggleDnd } from "./events";

export function gameReducer(state: GameState, action: GameAction): GameState {
  if (action.type === "RESET_GAME") {
    return createInitialState();
  }

  // A terminal game accepts no actions except RESET_GAME.
  if (state.phase === "won" || state.phase === "lost") {
    return state;
  }

  if (action.type === "START_GAME") {
    const nextState =
      state.phase === "idle" ? { ...state, phase: "running" as const } : state;

    return state.phase === "running" ? evaluateTerminal(nextState) : nextState;
  }

  if (action.type === "RESUME_GAME") {
    const nextState =
      state.phase === "paused"
        ? { ...state, phase: "running" as const }
        : state;

    return state.phase === "running" ? evaluateTerminal(nextState) : nextState;
  }

  if (action.type === "PAUSE_GAME") {
    if (state.phase !== "running") {
      return state;
    }

    return evaluateTerminal({
      ...state,
      phase: "paused",
    });
  }

  if (state.phase !== "running") {
    return state;
  }

  let nextState: GameState;

  switch (action.type) {
    case "RECEIVE_EVENT":
      nextState = receiveEvent(state, action.event);
      break;

    case "RESPOND_EVENT":
      nextState = respondEvent(state, action.eventId, action.response);
      break;

    case "TOGGLE_DND":
      nextState = toggleDnd(state);
      break;

    case "TAKE_BREAK":
      nextState = takeBreak(state);
      break;

    case "SELECT_TASK":
      nextState = selectTask(state, action.taskId);
      break;

    case "SUSPEND_TASK":
      nextState = suspendTask(state, action.taskId);
      break;

    case "CLOSE_TASK":
      nextState = closeTask(state, action.taskId);
      break;

    case "CLEAR_MEMORY":
      nextState = clearMemory(state);
      break;

    case "WORK_RESULT":
      nextState = applyWorkResult(state, action.taskId, action.accuracy);
      break;

    case "TICK": {
      if (!Number.isFinite(action.deltaMs)) {
        nextState = state;
        break;
      }

      const dt = Math.min(
        Math.floor(action.deltaMs),
        state.durationMs - state.elapsedMs,
      );

      if (dt <= 0) {
        nextState = state;
        break;
      }

      const elapsedMs = state.elapsedMs + dt;

      // Attribute time using timer values before decrementing them.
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

      const breakRemainingMs = Math.max(0, state.breakRemainingMs - dt);

      const distractionRemainingMs = Math.max(
        0,
        state.distractionRemainingMs - dt,
      );

      const switchCooldownMs = Math.max(0, state.switchCooldownMs - dt);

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

        return {
          ...task,
          status: "failed" as const,
        };
      });

      stats = {
        ...stats,
        failedTasks,
      };

      const ramUsed = ramUsedFor(tasks);

      nextState = {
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

      break;
    }

    default:
      nextState = state;
      break;
  }

  // Evaluate even if a running-phase action was otherwise a no-op.
  return evaluateTerminal(nextState);
}
