import { describe, expect, it } from "vitest";
import { gameReducer } from "../../src/engine/reducer";
import { createInitialState } from "../../src/engine/initialState";
import { GameStateSchema } from "../../src/shared/schemas";
import type { GameAction } from "../../src/shared/actions";
import type { GameState } from "../../src/shared/types";

type TraceEntry = {
  elapsedMs: number;
  energy: number;
  focus: number;
  completedTasks: number;
  progress: string;
};

function runActions(
  actions: readonly GameAction[],
  initialState: GameState,
): GameState {
  let state = initialState;

  for (const action of actions) {
    state = gameReducer(state, action);
    expect(GameStateSchema.safeParse(state).success).toBe(true);
  }

  return state;
}

function makeGoodPlayerActions(initialState: GameState): {
  actions: GameAction[];
  trace: TraceEntry[];
} {
  const actions: GameAction[] = [];
  const trace: TraceEntry[] = [];
  let state = initialState;

  const apply = (action: GameAction): void => {
    actions.push(action);
    state = gameReducer(state, action);

    expect(GameStateSchema.safeParse(state).success).toBe(true);

    trace.push({
      elapsedMs: state.elapsedMs,
      energy: state.resources.energy,
      focus: state.resources.focus,
      completedTasks: state.stats.completedTasks,
      progress: state.tasks
        .map((task) => `${task.id}:${task.progress.toFixed(1)}`)
        .join(", "),
    });
  };

  // Important: apply START_GAME to the simulated state as well.
  apply({ type: "START_GAME" });

  let guard = 0;

  while (
    state.phase === "running" &&
    state.stats.completedTasks < 4 &&
    state.elapsedMs < state.durationMs &&
    guard < 500
  ) {
    guard += 1;

    if (state.resources.energy < 40 && state.breakRemainingMs === 0) {
      apply({ type: "TAKE_BREAK" });
    }

    if (state.breakRemainingMs > 0) {
      apply({ type: "TICK", deltaMs: 2000 });
      continue;
    }

    if (state.activeTaskId === null) {
      const nextTask = state.tasks
        .filter((task) => task.status === "pending")
        .sort((a, b) => a.deadlineMs - b.deadlineMs)[0];

      if (!nextTask) {
        break;
      }

      apply({ type: "SELECT_TASK", taskId: nextTask.id });
    }

    if (state.activeTaskId === null) {
      continue;
    }

    const taskId = state.activeTaskId;

    // One work attempt every 2000 ms.
    apply({ type: "TICK", deltaMs: 2000 });

    if (
      state.phase === "running" &&
      state.activeTaskId === taskId &&
      state.switchCooldownMs === 0 &&
      state.distractionRemainingMs === 0 &&
      state.breakRemainingMs === 0
    ) {
      apply({
        type: "WORK_RESULT",
        taskId,
        accuracy: 0.9,
      });
    }
  }

  // Advance to the game deadline so the terminal condition is evaluated.
  if (state.phase === "running") {
    const remainingMs = state.durationMs - state.elapsedMs;

    if (remainingMs > 0) {
      apply({ type: "TICK", deltaMs: remainingMs });
    }
  }

  return { actions, trace };
}

describe("full game run", () => {
  it("wins with a scripted player who works by earliest deadline and takes breaks", () => {
    const initialState = createInitialState();
    const { actions, trace } = makeGoodPlayerActions(initialState);
    const finalState = runActions(actions, initialState);

    if (finalState.phase !== "won") {
      console.table(trace);
    }

    expect(finalState.phase).toBe("won");
    expect(finalState.stats.completedTasks).toBeGreaterThanOrEqual(4);
  });

  it("loses when the player stays idle", () => {
    const actions: GameAction[] = [
      { type: "START_GAME" },
      { type: "TICK", deltaMs: 240_000 },
    ];

    const finalState = runActions(actions, createInitialState());

    expect(finalState.phase).toBe("lost");
  });

  it("loses when the player opens tasks without closing them and overloads RAM", () => {
    const initialState = createInitialState();

    const actions: GameAction[] = [
      { type: "START_GAME" },
      ...initialState.tasks.map((task): GameAction => ({
        type: "SELECT_TASK",
        taskId: task.id,
      })),
    ];

    const finalState = runActions(actions, initialState);

    expect(finalState.phase).toBe("lost");
    expect(finalState.resources.ramUsed).toBe(100);
  });

  it("produces deeply equal states when the same action list is replayed", () => {
    const { actions } = makeGoodPlayerActions(createInitialState());

    const first = runActions(actions, createInitialState());
    const second = runActions(actions, createInitialState());

    expect(second).toEqual(first);
  });
});
