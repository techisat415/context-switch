import type {
  Debrief,
  EventRequest,
  GameEvent,
  GameStats,
} from "../shared/types";
import { DebriefSchema } from "../shared/schemas";
import { buildLocalDebrief } from "./debrief";
import { pickFallback } from "./fallbackEvents";
import {
  acceptProposals,
  cleanText,
  MAX_BATCH,
  MAX_RECENT,
  MAX_TITLE,
  toGameEvent,
  type EventProposal,
} from "./validation";

export const EVENTS_TIMEOUT_MS = 9_000;
/** Below the 8 s limit after which the results screen shows its own text. */
export const DEBRIEF_TIMEOUT_MS = 7_000;

/** The deployment has no AI backend, so asking again this run is pointless. */
export class AiUnavailableError extends Error {}

const idPrefix = Math.random().toString(36).slice(2, 10);
let idCounter = 0;
/** Unique within the page. Also works where crypto.randomUUID is missing. */
export const nextEventId = () => `event-${idPrefix}-${++idCounter}`;

async function postJson(
  path: string,
  body: unknown,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<unknown> {
  signal?.throwIfAborted();
  const controller = new AbortController();
  const abort = () => controller.abort(signal?.reason);
  signal?.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(
    () => controller.abort(new Error("AI request timed out")),
    timeoutMs,
  );
  try {
    const response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    // 404/405: no functions here (plain Vite). 503: no provider configured.
    if ([404, 405, 503].includes(response.status))
      throw new AiUnavailableError(`AI backend unavailable`);
    if (!response.ok) throw new Error(`AI request failed: ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}

/** Provider-written proposals only. Rejects instead of falling back. */
export async function requestProposals(
  request: EventRequest,
  signal?: AbortSignal,
): Promise<EventProposal[]> {
  const targetCategories = request.targetCategories.slice(0, MAX_BATCH);
  const body: EventRequest = {
    ...request,
    count: targetCategories.length,
    targetCategories,
    recentEvents: request.recentEvents
      .slice(-MAX_RECENT)
      .map((title) => cleanText(title, MAX_TITLE)),
  };
  const raw = await postJson("/api/events", body, EVENTS_TIMEOUT_MS, signal);
  return acceptProposals(raw, targetCategories, request.recentEvents);
}

/** One event per target category. Gaps are filled from the local catalogue. */
export async function generateEvents(
  request: EventRequest,
  signal?: AbortSignal,
): Promise<GameEvent[]> {
  signal?.throwIfAborted();
  const generated = await requestProposals(request, signal).catch(() => []);
  signal?.throwIfAborted();
  const used = [...request.recentEvents, ...generated.map((e) => e.title)];
  return request.targetCategories.slice(0, request.count).map((category) => {
    const index = generated.findIndex((e) => e.category === category);
    if (index >= 0)
      return toGameEvent(generated.splice(index, 1)[0], nextEventId());
    const event = pickFallback(category, false, used);
    used.push(event.title);
    return { ...event, id: nextEventId() };
  });
}

/** Always resolves. Observations are computed from stats, never generated. */
export async function generateDebrief(stats: GameStats): Promise<Debrief> {
  try {
    return DebriefSchema.parse(
      await postJson("/api/debrief", { stats }, DEBRIEF_TIMEOUT_MS),
    );
  } catch {
    return buildLocalDebrief(stats);
  }
}
