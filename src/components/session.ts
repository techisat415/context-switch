import { useGameStore } from "../store/gameStore";
import type { GameState } from "../shared/types";
export const store = useGameStore;
export const send = store.getState().dispatch;
export function useGame<T>(select: (g: GameState) => T) {
  return store((s) => select(s.game));
}
export function time(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return [Math.floor(s / 60), s % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
