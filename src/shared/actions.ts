import type { GameEvent } from "./types";

export type GameAction =
  | { type: "START_GAME" }
  | { type: "RESET_GAME" }
  | { type: "PAUSE_GAME" }
  | { type: "RESUME_GAME" }
  | { type: "TICK"; deltaMs: number }
  | { type: "SELECT_TASK"; taskId: string }
  | { type: "SUSPEND_TASK"; taskId: string }
  | { type: "CLOSE_TASK"; taskId: string }
  | {
      type: "WORK_RESULT";
      taskId: string;
      accuracy: number;
    }
  | {
      type: "RECEIVE_EVENT";
      event: GameEvent;
    }
  | {
      type: "RESPOND_EVENT";
      eventId: string;
      response: "open" | "dismiss" | "defer";
    }
  | { type: "TOGGLE_DND" }
  | { type: "TAKE_BREAK" }
  | { type: "CLEAR_MEMORY" };
