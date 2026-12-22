import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GameAction } from "../../src/shared/actions";
import { TICK_MS } from "../../src/shared/constants";
import { BALANCE } from "../../src/engine/balance";
import { startGameLoop } from "../../src/engine/gameLoop";

type FrameCallback = (timestamp: number) => void;

describe("game loop", () => {
  let callbacks: Map<number, FrameCallback>;
  let nextFrameId: number;

  function driveFrame(timestamp: number): void {
    const entry = callbacks.entries().next().value as
      [number, FrameCallback] | undefined;

    if (!entry) {
      throw new Error("No scheduled animation frame");
    }

    const [id, callback] = entry;
    callbacks.delete(id);
    callback(timestamp);
  }

  beforeEach(() => {
    callbacks = new Map();
    nextFrameId = 1;

    vi.stubGlobal(
      "requestAnimationFrame",
      vi.fn((callback: FrameCallback): number => {
        const id = nextFrameId++;
        callbacks.set(id, callback);
        return id;
      }),
    );

    vi.stubGlobal(
      "cancelAnimationFrame",
      vi.fn((id: number): void => {
        callbacks.delete(id);
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses fixed TICK_MS steps and records the first frame only", () => {
    const dispatch = vi.fn<(action: GameAction) => void>();

    startGameLoop(dispatch);

    driveFrame(100);
    expect(dispatch).not.toHaveBeenCalled();

    driveFrame(350);
    expect(dispatch).toHaveBeenCalledTimes(2);

    expect(dispatch).toHaveBeenNthCalledWith(1, {
      type: "TICK",
      deltaMs: TICK_MS,
    });

    expect(dispatch).toHaveBeenNthCalledWith(2, {
      type: "TICK",
      deltaMs: TICK_MS,
    });

    // The previous 250 ms leaves 50 ms in the accumulator.
    driveFrame(400);
    expect(dispatch).toHaveBeenCalledTimes(3);

    // Another 100 ms produces exactly one additional tick.
    driveFrame(500);
    expect(dispatch).toHaveBeenCalledTimes(4);
  });

  it("caps accumulated time after a long frame gap", () => {
    const dispatch = vi.fn<(action: GameAction) => void>();

    startGameLoop(dispatch);

    driveFrame(0);
    driveFrame(10_000);

    expect(dispatch).toHaveBeenCalledTimes(BALANCE.maxAccumulatorMs / TICK_MS);

    for (const call of dispatch.mock.calls) {
      expect(call[0]).toEqual({
        type: "TICK",
        deltaMs: TICK_MS,
      });
    }
  });

  it("cancels the scheduled frame and never dispatches after cleanup", () => {
    const dispatch = vi.fn<(action: GameAction) => void>();

    const cleanup = startGameLoop(dispatch);

    driveFrame(0);

    const scheduledEntry = callbacks.entries().next().value as
      [number, FrameCallback] | undefined;

    expect(scheduledEntry).toBeDefined();

    const [scheduledId, scheduledCallback] = scheduledEntry!;

    cleanup();

    expect(cancelAnimationFrame).toHaveBeenCalledWith(scheduledId);
    expect(callbacks.has(scheduledId)).toBe(false);

    // Even if a cancelled callback is invoked manually, it must do nothing.
    scheduledCallback(1000);

    expect(dispatch).not.toHaveBeenCalled();
    expect(requestAnimationFrame).toHaveBeenCalledTimes(2);
  });
});
