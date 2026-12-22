import { useGameStore } from "../store/gameStore";
import type { GameState } from "../shared/types";
export const store = useGameStore;
export const send = store.getState().dispatch;
export function useGame<T>(select: (g: GameState) => T) {
  return store((s) => select(s.game));
}
export {time} from "./format";
