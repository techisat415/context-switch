import type { GameState } from "../shared/types";
import type { GameAction } from "../shared/actions";
import { createInitialState } from "./initialState";

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case "RESET_GAME":
      return createInitialState();
    case "START_GAME":
      return state.phase === "idle" ? { ...state, phase: "running" } : state;
    case "PAUSE_GAME":
      return state.phase === "running" ? { ...state, phase: "paused" } : state;
    case "RESUME_GAME":
      return state.phase === "paused" ? { ...state, phase: "running" } : state;
    case "RECEIVE_EVENT":
      return {
        ...state,
        notifications: [...state.notifications, action.event],
      };
    default:
      return state; // TODO Mate 1: ticks and gameplay rules.
  }
}
