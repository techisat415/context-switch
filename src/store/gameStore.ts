import { create } from "zustand";
import type { GameAction } from "../shared/actions";
import type { GameState } from "../shared/types";
import { gameReducer } from "../engine/reducer";
import { createInitialState } from "../engine/initialState";

export interface GameStore {
  game: GameState;
  dispatch: (action: GameAction) => void;
}
export const useGameStore = create<GameStore>((set) => ({
  game: createInitialState(),
  dispatch: (action) =>
    set(({ game }) => ({ game: gameReducer(game, action) })),
}));
