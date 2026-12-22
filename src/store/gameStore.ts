import { selectLineup } from "../engine/taskPool";
import { create } from "zustand";
import type { GameAction } from "../shared/actions";
import type { GameState } from "../shared/types";
import { gameReducer } from "../engine/reducer";
import { createInitialState } from "../engine/initialState";

export interface GameStore {
  game: GameState;
  dispatch: (action: GameAction) => void;
}
export const useGameStore = create<GameStore>((set) => {
  let previous: string[] = [];
  return {
    game: createInitialState(),
    dispatch: (action) =>
      set(({ game }) => {
        if (action.type === "START_GAME" && game.phase === "idle") {
          const tasks = selectLineup(previous);
          previous = tasks.map((t) => t.id);
          return { game: gameReducer({ ...game, tasks }, action) };
        }
        return { game: gameReducer(game, action) };
      }),
  };
});
