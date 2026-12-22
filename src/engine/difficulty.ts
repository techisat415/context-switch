import { GAME_DURATION_MS } from "../shared/constants";
export function difficultyFor(elapsedMs: number): number {
  return Math.min(5, 1 + Math.floor(elapsedMs / (GAME_DURATION_MS / 5)));
}
