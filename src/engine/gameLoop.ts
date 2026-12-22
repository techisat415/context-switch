import type { GameAction } from "../shared/actions";
import { TICK_MS } from "../shared/constants";
import { BALANCE } from "./balance";

export function startGameLoop(
  dispatch: (action: GameAction) => void,
): () => void {
  let stopped = false;
  let lastTimestamp: number | null = null;
  let accumulator = 0;
  let frameId = 0;

  function onFrame(timestamp: number): void {
    if (stopped) {
      return;
    }

    if (lastTimestamp === null) {
      lastTimestamp = timestamp;
    } else {
      const delta = Math.max(0, timestamp - lastTimestamp);
      lastTimestamp = timestamp;

      accumulator = Math.min(BALANCE.maxAccumulatorMs, accumulator + delta);

      while (accumulator >= TICK_MS && !stopped) {
        dispatch({
          type: "TICK",
          deltaMs: TICK_MS,
        });

        accumulator -= TICK_MS;
      }
    }

    if (!stopped) {
      frameId = requestAnimationFrame(onFrame);
    }
  }

  frameId = requestAnimationFrame(onFrame);

  return () => {
    stopped = true;
    cancelAnimationFrame(frameId);
  };
}
