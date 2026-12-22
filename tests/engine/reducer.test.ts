import { it, expect } from "vitest";
import { createInitialState } from "../../src/engine/initialState";
import { gameReducer } from "../../src/engine/reducer";
import { GameActionSchema, GameStateSchema } from "../../src/shared/schemas";
it("starts without mutating initial state", () => {
  const state = createInitialState();
  const next = gameReducer(
    state,
    GameActionSchema.parse({ type: "START_GAME" }),
  );
  expect(GameStateSchema.parse(next).phase).toBe("running");
  expect(state.phase).toBe("idle");
  expect(next.durationMs).toBe(240000);
});
it("rejects accuracy above one", () =>
  expect(
    GameActionSchema.safeParse({
      type: "WORK_RESULT",
      taskId: "essay",
      accuracy: 1.1,
    }).success,
  ).toBe(false));
