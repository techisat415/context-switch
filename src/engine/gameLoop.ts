import type { GameAction } from "../shared/actions";
import { TICK_MS } from "../shared/constants";

export function startGameLoop(
  dispatch: (action: GameAction) => void,
): () => void {
  const timer = setInterval(
    () => dispatch({ type: "TICK", deltaMs: TICK_MS }),
    TICK_MS,
  );
  return () => clearInterval(timer);
}
