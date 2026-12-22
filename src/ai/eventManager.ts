import type { EventCategory, GameEvent, GameState } from "../shared/types";
import type { GameAction } from "../shared/actions";
import { recordAdaptation, resetAdaptationHistory } from "./adaptationLog";
import { AiUnavailableError, nextEventId, requestProposals } from "./aiClient";
import { pickFallback, policyFor } from "./fallbackEvents";
import {
  ADVERSARIAL_CATEGORIES,
  calculateSusceptibility,
  leadingCategories,
  selectCategory,
  selectTargetCategories,
} from "./profiler";
import { extractTelemetry } from "./telemetry";
import {
  MAX_BATCH,
  normalize,
  toGameEvent,
  type EventProposal,
} from "./validation";

const POLL_MS = 250;
const FIRST_EVENT_MS = 5_000;
const MIN_INTERVAL_MS = 5_000;
const MAX_INTERVAL_MS = 12_000;
const BATCH_SIZE = 4;
const LOW_BUFFER = 2;
/** Game time between refill requests, and the longer pause after a failure. */
export const REFILL_INTERVAL_MS = 12_000;
export const RETRY_INTERVAL_MS = 30_000;

/** About 10-12 s at difficulty 1, down to 5-7 s at difficulty 5. */
export function nextIntervalMs(difficulty: number, random: () => number) {
  const centre = 11_000 - (difficulty - 1) * 1_250;
  const value = centre + (random() * 2 - 1) * 1_000;
  return Math.min(MAX_INTERVAL_MS, Math.max(MIN_INTERVAL_MS, value));
}

/**
 * Runs the attention antagonist beside the game loop. Categories are chosen at
 * delivery time from current stats, so a prepared batch can never delay
 * adaptation. The model only supplies wording, and the engine decides effects.
 */
export function startEventManager(
  getState: () => GameState,
  dispatch: (action: GameAction) => void,
  random: () => number = Math.random,
): () => void {
  let stopped = false;
  let lastElapsed = 0;
  let nextEventAt = 0;
  let nextRefillAt = 0;
  let aiAvailable = true;
  let slot = 0;
  let previousCategory: EventCategory | null = null;
  let buffer: EventProposal[] = [];
  let usedTitles: string[] = [];
  let pending: AbortController | null = null;

  function cancelRequest() {
    pending?.abort();
    pending = null;
  }

  function beginRun(elapsedMs: number) {
    cancelRequest();
    buffer = [];
    usedTitles = [];
    slot = 0;
    previousCategory = null;
    aiAvailable = true;
    lastElapsed = elapsedMs;
    nextRefillAt = elapsedMs;
    nextEventAt = elapsedMs + FIRST_EVENT_MS;
    resetAdaptationHistory();
  }

  /** Elapsed time only moves backwards when a new run has replaced this one. */
  function syncRun(state: GameState) {
    if (state.elapsedMs < lastElapsed) beginRun(state.elapsedMs);
    lastElapsed = state.elapsedMs;
  }

  function store(proposals: EventProposal[]) {
    const seen = new Set(
      [...usedTitles, ...buffer.map((e) => e.title)].map(normalize),
    );
    buffer.push(...proposals.filter((e) => !seen.has(normalize(e.title))));
    // Evict what the player is now least likely to open, oldest first.
    const profile = calculateSusceptibility(getState().stats);
    while (buffer.length > MAX_BATCH) {
      const weakest = Math.min(...buffer.map((e) => profile[e.category]));
      buffer.splice(
        buffer.findIndex((e) => profile[e.category] === weakest),
        1,
      );
    }
  }

  function refill(state: GameState) {
    // DND discards distractions, so generating more would waste requests.
    if (
      pending ||
      !aiAvailable ||
      state.dndEnabled ||
      state.elapsedMs < nextRefillAt
    )
      return;
    const { stats } = state;
    const observed = ADVERSARIAL_CATEGORIES.every((c) => stats.shownEvents[c]);
    const leaders = leadingCategories(calculateSusceptibility(stats));
    const stale = observed && !buffer.some((e) => leaders.includes(e.category));
    if (buffer.length >= LOW_BUFFER && !stale) return;

    const controller = new AbortController();
    pending = controller;
    nextRefillAt = state.elapsedMs + REFILL_INTERVAL_MS;
    const targetCategories = selectTargetCategories(stats, BATCH_SIZE, random);
    requestProposals(
      {
        ...extractTelemetry(state),
        count: targetCategories.length,
        targetCategories,
        recentEvents: [...usedTitles, ...buffer.map((e) => e.title)],
      },
      controller.signal,
    )
      .then((proposals) => {
        // A restart may not have been polled yet, so check before accepting.
        if (!stopped) syncRun(getState());
        if (pending !== controller) return;
        pending = null;
        store(proposals);
      })
      .catch((error: unknown) => {
        if (pending !== controller) return;
        pending = null;
        if (error instanceof AiUnavailableError) aiAvailable = false;
        nextRefillAt = getState().elapsedMs + RETRY_INTERVAL_MS;
      });
  }

  function deliver(state: GameState) {
    const policy = policyFor(slot++);
    const selection = policy
      ? { category: policy.category, reason: "policy" as const }
      : selectCategory(state.stats, random);
    const { category, reason } = selection;
    const index = policy
      ? -1
      : buffer.findIndex((e) => e.category === category);
    const event: GameEvent =
      index >= 0
        ? toGameEvent(buffer.splice(index, 1)[0], nextEventId())
        : {
            ...pickFallback(
              category,
              policy?.isImportant ?? false,
              usedTitles,
              random,
            ),
            id: nextEventId(),
          };
    usedTitles.push(event.title);
    dispatch({ type: "RECEIVE_EVENT", event });
    recordAdaptation({
      atMs: Math.round(state.elapsedMs),
      category,
      previousCategory,
      reason,
      source: index >= 0 ? "generated" : "local",
      delivered: getState().notifications.some((n) => n.id === event.id),
      susceptibility: calculateSusceptibility(state.stats),
    });
    previousCategory = category;
  }

  function poll() {
    const state = getState();
    syncRun(state);
    if (state.phase === "won" || state.phase === "lost") {
      cancelRequest();
      buffer = [];
      return;
    }
    if (state.phase !== "running") return;
    if (state.elapsedMs >= nextEventAt) {
      nextEventAt = state.elapsedMs + nextIntervalMs(state.difficulty, random);
      deliver(state);
    }
    const current = getState();
    if (current.phase === "running") refill(current);
  }

  beginRun(getState().elapsedMs);
  const timer = setInterval(poll, POLL_MS);
  poll();

  return () => {
    stopped = true;
    clearInterval(timer);
    cancelRequest();
    buffer = [];
  };
}
