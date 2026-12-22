import { startGameLoop } from "../engine/gameLoop";
import { startEventManager } from "../ai/eventManager";
import { store, send } from "./session";
import type { GameAction } from "../shared/actions";

// One effect owns the clock and manager. Late callbacks cannot reach a later run.
export function startRuntime() {
  const read = () => store.getState().game;
  let disposed = false;
  const dispatch = (action: GameAction) => {
    if (!disposed && read().phase === "running") send(action);
  };
  const stop = startGameLoop(dispatch);
  const cancel = startEventManager(read, dispatch);
  return () => {
    disposed = true;
    stop();
    cancel();
  };
}
