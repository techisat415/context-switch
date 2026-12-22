
import { describe, expect, it } from "vitest";
import { BALANCE } from "../../src/engine/balance";
import { createInitialState } from "../../src/engine/initialState";
import { gameReducer } from "../../src/engine/reducer";
import type { GameEvent, GameState } from "../../src/shared/types";

function runningState(): GameState {
  return {
    ...createInitialState(),
    phase: "running",
  };
}

function event(overrides: Partial<GameEvent> = {}): GameEvent {
  return {
    id: "event-1",
    category: "social",
    title: "Social notification",
    message: "A friend sent a message.",
    urgency: "medium",
    isImportant: false,
    ...overrides,
  };
}

describe("event handling", () => {
  it("counts a received event once and ignores duplicate ids", () => {
    const first = event();
    const state = gameReducer(runningState(), {
      type: "RECEIVE_EVENT",
      event: first,
    });

    const duplicate = gameReducer(state, {
      type: "RECEIVE_EVENT",
      event: { ...first, title: "Duplicate" },
    });

    expect(duplicate).toBe(state);
    expect(duplicate.notifications).toHaveLength(1);
    expect(duplicate.stats.shownEvents.social).toBe(1);
  });

  it("DND blocks unimportant events but allows important events", () => {
    let state = gameReducer(runningState(), { type: "TOGGLE_DND" });

    const blocked = gameReducer(state, {
      type: "RECEIVE_EVENT",
      event: event({ id: "unimportant" }),
    });

    expect(blocked).toBe(state);
    expect(blocked.stats.shownEvents.social).toBe(0);

    state = gameReducer(blocked, {
      type: "RECEIVE_EVENT",
      event: event({ id: "important", isImportant: true }),
    });

    expect(state.notifications.map((item) => item.id)).toEqual(["important"]);
    expect(state.stats.shownEvents.social).toBe(1);

    const toggled = gameReducer(state, { type: "TOGGLE_DND" });
    expect(toggled.notifications).toBe(state.notifications);
  });

  it("opens an unimportant event with difficulty-scaled distraction and penalties", () => {
    const received = gameReducer(runningState(), {
      type: "RECEIVE_EVENT",
      event: event({ urgency: "high" }),
    });
    const state = { ...received, difficulty: 3, score: 100 };

    const next = gameReducer(state, {
      type: "RESPOND_EVENT",
      eventId: "event-1",
      response: "open",
    });

    expect(next.notifications).toHaveLength(0);
    expect(next.distractionRemainingMs).toBe(
      BALANCE.distractionMs.high + 2 * BALANCE.distractionPerDifficultyMs,
    );
    expect(next.resources.focus).toBe(state.resources.focus - 15);
    expect(next.score).toBe(80);
    expect(next.stats.openedEvents.social).toBe(1);

    expect(
      gameReducer(next, {
        type: "RESPOND_EVENT",
        eventId: "event-1",
        response: "open",
      }),
    ).toBe(next);
  });

  it("opens and dismisses important events with their specified bonuses and penalties", () => {
    const received = gameReducer(runningState(), {
      type: "RECEIVE_EVENT",
      event: event({ isImportant: true }),
    });

    const opened = gameReducer(received, {
      type: "RESPOND_EVENT",
      eventId: "event-1",
      response: "open",
    });

    expect(opened.resources.focus).toBe(100);
    expect(opened.score).toBe(50);
    expect(opened.stats.openedEvents.social).toBe(1);

    const dismissedReceived = gameReducer(runningState(), {
      type: "RECEIVE_EVENT",
      event: event({ isImportant: true }),
    });
    const dismissed = gameReducer(
      { ...dismissedReceived, score: 10 },
      {
        type: "RESPOND_EVENT",
        eventId: "event-1",
        response: "dismiss",
      },
    );

    expect(dismissed.resources.focus).toBe(90);
    expect(dismissed.score).toBe(0);
    expect(dismissed.stats.ignoredEvents.social).toBe(1);
  });

  it("defers to the end without changing stats and no-ops when already last", () => {
    const first = event({ id: "first" });
    const second = event({ id: "second", category: "career" });
    const receivedFirst = gameReducer(runningState(), {
      type: "RECEIVE_EVENT",
      event: first,
    });
    const state = gameReducer(receivedFirst, {
      type: "RECEIVE_EVENT",
      event: second,
    });

    const deferred = gameReducer(state, {
      type: "RESPOND_EVENT",
      eventId: "first",
      response: "defer",
    });

    expect(deferred.notifications.map((item) => item.id)).toEqual([
      "second",
      "first",
    ]);
    expect(deferred.stats).toBe(state.stats);

    expect(
      gameReducer(deferred, {
        type: "RESPOND_EVENT",
        eventId: "first",
        response: "defer",
      }),
    ).toBe(deferred);
  });

  it("ignores unknown and repeated responses", () => {
    const state = gameReducer(runningState(), {
      type: "RECEIVE_EVENT",
      event: event(),
    });

    const opened = gameReducer(state, {
      type: "RESPOND_EVENT",
      eventId: "event-1",
      response: "open",
    });

    expect(
      gameReducer(opened, {
        type: "RESPOND_EVENT",
        eventId: "event-1",
        response: "dismiss",
      }),
    ).toBe(opened);
    expect(opened.stats.openedEvents.social).toBe(1);
    expect(opened.stats.ignoredEvents.social).toBe(0);
  });

  it("blocks work while distracted", () => {
    const received = gameReducer(runningState(), {
      type: "RECEIVE_EVENT",
      event: event(),
    });
    const distracted = gameReducer(received, {
      type: "RESPOND_EVENT",
      eventId: "event-1",
      response: "open",
    });
    const selected = gameReducer(distracted, {
      type: "SELECT_TASK",
      taskId: "t-email",
    });
    const result = gameReducer(selected, {
      type: "WORK_RESULT",
      taskId: "t-email",
      accuracy: 1,
    });

    expect(result).toBe(selected);
    expect(result.tasks.find((task) => task.id === "t-email")?.progress).toBe(
      0,
    );
  });

  it("starts one 5-second break, blocks work and selection, and restores 20 energy", () => {
    const base = runningState();
    const selected = gameReducer(base, {
      type: "SELECT_TASK",
      taskId: "t-email",
    });
    const lowEnergy: GameState = {
      ...selected,
      resources: { ...selected.resources, energy: 50 },
    };

    const onBreak = gameReducer(lowEnergy, { type: "TAKE_BREAK" });
    expect(onBreak.breakRemainingMs).toBe(BALANCE.breakMs);
    expect(onBreak.activeTaskId).toBe("t-email");

    expect(
      gameReducer(onBreak, {
        type: "TAKE_BREAK",
      }),
    ).toBe(onBreak);

    expect(
      gameReducer(onBreak, {
        type: "SELECT_TASK",
        taskId: "t-dsa",
      }),
    ).toBe(onBreak);

    expect(
      gameReducer(onBreak, {
        type: "WORK_RESULT",
        taskId: "t-email",
        accuracy: 1,
      }),
    ).toBe(onBreak);

    const recovered = gameReducer(onBreak, {
      type: "TICK",
      deltaMs: BALANCE.breakMs,
    });

    expect(recovered.breakRemainingMs).toBe(0);
    expect(recovered.resources.energy).toBe(70);
    expect(recovered.activeTaskId).toBe("t-email");
  });
});
