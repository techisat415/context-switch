
import { MAX_RESOURCE } from "../shared/constants";
import type { EventCategory, GameEvent, GameState } from "../shared/types";
import { BALANCE } from "./balance";
import { clamp } from "./resources";

function incrementCategory(
  counts: Record<EventCategory, number>,
  category: EventCategory,
): Record<EventCategory, number> {
  return {
    ...counts,
    [category]: counts[category] + 1,
  };
}

export function receiveEvent(state: GameState, event: GameEvent): GameState {
  if (
    state.notifications.some((notification) => notification.id === event.id) ||
    (state.dndEnabled && !event.isImportant)
  ) {
    return state;
  }

  return {
    ...state,
    notifications: [...state.notifications, event],
    stats: {
      ...state.stats,
      shownEvents: incrementCategory(state.stats.shownEvents, event.category),
    },
  };
}

export function respondEvent(
  state: GameState,
  eventId: string,
  response: "open" | "dismiss" | "defer",
): GameState {
  const index = state.notifications.findIndex(
    (notification) => notification.id === eventId,
  );

  if (index === -1) {
    return state;
  }

  const event = state.notifications[index];

  if (response === "defer") {
    if (index === state.notifications.length - 1) {
      return state;
    }

    return {
      ...state,
      notifications: [
        ...state.notifications.slice(0, index),
        ...state.notifications.slice(index + 1),
        event,
      ],
    };
  }

  const notifications = state.notifications.filter(
    (notification) => notification.id !== eventId,
  );

  if (response === "open") {
    const important = event.isImportant;
    const distractionDuration = Math.min(
      BALANCE.distractionMaxMs,
      BALANCE.distractionMs[event.urgency] +
        BALANCE.distractionPerDifficultyMs * (state.difficulty - 1),
    );

    return {
      ...state,
      notifications,
      distractionRemainingMs: important
        ? state.distractionRemainingMs
        : Math.max(state.distractionRemainingMs, distractionDuration),
      resources: {
        ...state.resources,
        focus: clamp(
          state.resources.focus + (important ? 5 : -15),
          0,
          MAX_RESOURCE,
        ),
      },
      score: Math.max(0, state.score + (important ? 50 : -20)),
      stats: {
        ...state.stats,
        openedEvents: incrementCategory(
          state.stats.openedEvents,
          event.category,
        ),
      },
    };
  }

  return {
    ...state,
    notifications,
    resources: event.isImportant
      ? {
          ...state.resources,
          focus: clamp(
            state.resources.focus - 10,
            0,
            MAX_RESOURCE,
          ),
        }
      : state.resources,
    score: event.isImportant ? Math.max(0, state.score - 30) : state.score,
    stats: {
      ...state.stats,
      ignoredEvents: incrementCategory(
        state.stats.ignoredEvents,
        event.category,
      ),
    },
  };
}

export function toggleDnd(state: GameState): GameState {
  return {
    ...state,
    dndEnabled: !state.dndEnabled,
  };
}

export function takeBreak(state: GameState): GameState {
  if (state.breakRemainingMs > 0) {
    return state;
  }

  return {
    ...state,
    breakRemainingMs: BALANCE.breakMs,
  };
}

