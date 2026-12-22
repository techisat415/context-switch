import type { GameAction } from "../../src/shared/actions";
import type {
  EventCategory,
  GameEvent,
  GameState,
  GameStats,
} from "../../src/shared/types";
import { createInitialState } from "../../src/engine/initialState";

/** Deterministic mulberry32 generator, so simulations are reproducible. */
export function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function statsWith(overrides: Partial<GameStats> = {}): GameStats {
  return { ...createInitialState().stats, ...overrides };
}
export const counts = (some: Partial<Record<EventCategory, number>>) => ({
  ...createInitialState().stats.shownEvents,
  ...some,
});

/**
 * Independent stand-in for the engine. It implements only the documented
 * notification counting, so these tests do not depend on Mate 1's internals.
 */
export function createHarness(
  respond: (event: GameEvent) => "open" | "dismiss" | null = () => null,
) {
  let state: GameState = { ...createInitialState(), phase: "running" };
  const received: { event: GameEvent; atMs: number }[] = [];
  const actions: GameAction[] = [];
  const bump = (
    key: "shownEvents" | "openedEvents" | "ignoredEvents",
    category: EventCategory,
  ) => {
    const stats = state.stats;
    state = {
      ...state,
      stats: {
        ...stats,
        [key]: { ...stats[key], [category]: stats[key][category] + 1 },
      },
    };
  };
  return {
    received,
    actions,
    getState: () => state,
    set: (patch: Partial<GameState>) => {
      state = { ...state, ...patch };
    },
    dispatch: (action: GameAction) => {
      actions.push(action);
      if (action.type !== "RECEIVE_EVENT") return;
      const { event } = action;
      if (state.dndEnabled && !event.isImportant) return;
      received.push({ event, atMs: state.elapsedMs });
      bump("shownEvents", event.category);
      state = { ...state, notifications: [...state.notifications, event] };
      const response = respond(event);
      if (response === "open") bump("openedEvents", event.category);
      if (response === "dismiss") bump("ignoredEvents", event.category);
    },
  };
}
