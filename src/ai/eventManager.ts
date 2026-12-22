import type { GameState } from "../shared/types";
import type { GameAction } from "../shared/actions";

export function startEventManager(
  _getState: () => GameState,
  _dispatch: (action: GameAction) => void,
): () => void {
  // TODO Mate 3: schedule requests, dispatch RECEIVE_EVENT and cancel on cleanup.
  return () => {};
}
