import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  nextIntervalMs,
  REFILL_INTERVAL_MS,
  startEventManager,
} from "../../src/ai/eventManager";
import {
  AdaptationRecordSchema,
  getAdaptationHistory,
} from "../../src/ai/adaptationLog";
import { BoundedEventRequestSchema } from "../../src/ai/validation";
import type { EventRequest } from "../../src/shared/types";
import { counts, createHarness, seeded, statsWith } from "./helpers";

const fetchMock = vi.fn<typeof fetch>();
let stop = () => {};
let serial = 0;

/** Backend that answers with one valid event per requested category. */
const answer = (init?: RequestInit) => {
  const body = BoundedEventRequestSchema.parse(JSON.parse(String(init!.body)));
  return Response.json({
    events: body.targetCategories.map((category) => ({
      category,
      title: `AI ${++serial}`,
      message: "Generated.",
      urgency: "low",
    })),
  });
};
const online = () => fetchMock.mockImplementation(async (_, i) => answer(i));
const sent = () =>
  fetchMock.mock.calls.map(
    ([, init]) => JSON.parse(String(init!.body)) as EventRequest,
  );
const titles = (h: ReturnType<typeof createHarness>) =>
  h.received.map((r) => r.event.title);

/** Advances the clock and game time together, as the engine loop does. */
async function play(h: ReturnType<typeof createHarness>, ms: number) {
  for (let t = 0; t < ms; t += 250) {
    if (h.getState().phase === "running")
      h.set({ elapsedMs: h.getState().elapsedMs + 250 });
    await vi.advanceTimersByTimeAsync(250);
  }
}
const start = (h: ReturnType<typeof createHarness>, seed = 1) => {
  stop = startEventManager(h.getState, h.dispatch, seeded(seed));
};

beforeEach(() => {
  vi.useFakeTimers();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  online();
});
afterEach(() => {
  stop();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("scheduling", () => {
  it("keeps every interval within 5-12 seconds and shortens it with difficulty", () => {
    for (const d of [1, 2, 3, 4, 5])
      for (const r of [0, 0.5, 0.999]) {
        expect(nextIntervalMs(d, () => r)).toBeGreaterThanOrEqual(5_000);
        expect(nextIntervalMs(d, () => r)).toBeLessThanOrEqual(12_000);
      }
    expect(nextIntervalMs(5, () => 0.5)).toBeLessThan(
      nextIntervalMs(1, () => 0.5),
    );
  });
  it("dispatches only RECEIVE_EVENT with unique IDs across a full run", async () => {
    const h = createHarness();
    start(h);
    await play(h, 180_000);
    expect(h.received.length).toBeGreaterThanOrEqual(14);
    expect(h.actions.every((a) => a.type === "RECEIVE_EVENT")).toBe(true);
    const ids = h.received.map((r) => r.event.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(titles(h)).size).toBe(ids.length);
    const gaps = h.received.slice(1).map((r, i) => r.atMs - h.received[i].atMs);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(5_000);
    expect(Math.max(...gaps)).toBeLessThanOrEqual(12_250);
  });
  it("stays silent while paused or finished", async () => {
    const h = createHarness();
    start(h);
    h.set({ phase: "paused" });
    await play(h, 60_000);
    expect(h.received).toHaveLength(0);
    h.set({ phase: "running" });
    await play(h, 6_000);
    expect(h.received).toHaveLength(1);
    h.set({ phase: "lost" });
    await play(h, 60_000);
    expect(h.received).toHaveLength(1);
  });
  it("only schedules important events through policy", async () => {
    const h = createHarness();
    start(h);
    await play(h, 180_000);
    const important = h.received.map((r) => r.event.isImportant);
    expect(important.slice(0, 4)).toEqual([false, false, false, true]);
    expect(
      h.received.every(
        (r, i) => (i + 1) % 4 === 0 || r.event.category !== "system",
      ),
    ).toBe(true);
  });
});

describe("requests", () => {
  it("sends one valid request at a time and spaces them out", async () => {
    const h = createHarness((e) => (e.category === "career" ? "open" : null));
    start(h);
    const startedAt: number[] = [];
    let active = 0;
    fetchMock.mockImplementation(async (_, init) => {
      startedAt.push(h.getState().elapsedMs);
      expect(++active).toBe(1);
      await new Promise((r) => setTimeout(r, 2_000));
      active--;
      return answer(init);
    });
    await play(h, 180_000);
    expect(startedAt.length).toBeGreaterThan(2);
    const gaps = startedAt.slice(1).map((t, i) => t - startedAt[i]);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(REFILL_INTERVAL_MS);
  });
  it("keeps playing without blocking when the provider hangs", async () => {
    fetchMock.mockImplementation(
      (_, init) =>
        new Promise((_resolve, reject) =>
          init!.signal!.addEventListener("abort", () => reject(new Error())),
        ),
    );
    const h = createHarness();
    start(h);
    await play(h, 60_000);
    expect(h.received.length).toBeGreaterThanOrEqual(5);
    expect(getAdaptationHistory().every((r) => r.source === "local")).toBe(
      true,
    );
  });
  it("asks once per run when no backend is configured", async () => {
    fetchMock.mockImplementation(async () => new Response("", { status: 503 }));
    const h = createHarness();
    start(h);
    await play(h, 180_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(h.received.length).toBeGreaterThanOrEqual(14);
  });
  it("builds no backlog and sends no refills under DND", async () => {
    const h = createHarness();
    h.set({ dndEnabled: true });
    start(h);
    await play(h, 60_000);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(h.received.every((r) => r.event.isImportant)).toBe(true);
    expect(getAdaptationHistory().some((r) => !r.delivered)).toBe(true);
    const before = h.actions.length;
    h.set({ dndEnabled: false });
    await play(h, 5_000);
    expect(h.actions.length - before).toBeLessThanOrEqual(1);
  });
});

describe("run boundaries", () => {
  it("stops, aborts and ignores late data after cleanup", async () => {
    let signal: AbortSignal | undefined;
    let release = () => {};
    fetchMock.mockImplementation((_, init) => {
      signal = init!.signal!;
      return new Promise((r) => (release = () => r(answer(init))));
    });
    const h = createHarness();
    start(h);
    await play(h, 1_000);
    stop();
    expect(signal?.aborted).toBe(true);
    release();
    await play(h, 30_000);
    expect(h.actions).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
  });
  it("rejects a response from the previous run", async () => {
    const release: (() => void)[] = [];
    fetchMock.mockImplementation(
      (_, init) => new Promise((r) => release.push(() => r(answer(init)))),
    );
    const h = createHarness();
    start(h);
    await play(h, 10_000);
    expect(h.received).toHaveLength(1);
    const staleTitles = `AI ${serial + 1}`;
    // Restart and release the old response before the manager polls again.
    h.set({ elapsedMs: 0, notifications: [], stats: statsWith() });
    release[0]();
    await vi.advanceTimersByTimeAsync(0);
    expect(getAdaptationHistory()).toHaveLength(0);
    await play(h, 40_000);
    expect(titles(h)).not.toContain(staleTitles);
    expect(getAdaptationHistory().every((r) => r.source === "local")).toBe(
      true,
    );
  });
});

describe("adaptation", () => {
  it("switches category at the next delivery despite a stale buffer", async () => {
    const h = createHarness();
    const seen = counts({
      social: 4,
      entertainment: 4,
      career: 4,
      academic: 4,
    });
    h.set({
      stats: statsWith({
        shownEvents: seen,
        openedEvents: counts({ social: 4 }),
      }),
    });
    stop = startEventManager(h.getState, h.dispatch, () => 0.5);
    await play(h, 1_000);
    expect(sent()[0].targetCategories).toEqual(Array(4).fill("social"));
    h.set({
      stats: statsWith({
        shownEvents: seen,
        openedEvents: counts({ career: 4 }),
      }),
    });
    await play(h, 5_000);
    expect(h.received[0].event.category).toBe("career");
    await play(h, REFILL_INTERVAL_MS);
    expect(sent()[1].targetCategories).toEqual(Array(4).fill("career"));
  });
  it("records valid evidence and uses generated wording", async () => {
    const h = createHarness();
    start(h);
    await play(h, 60_000);
    const history = getAdaptationHistory();
    expect(history).toHaveLength(h.received.length);
    history.forEach((r) => AdaptationRecordSchema.parse(r));
    expect(history.some((r) => r.source === "generated")).toBe(true);
    expect(history[0].previousCategory).toBeNull();
    expect(history[1].previousCategory).toBe(history[0].category);
  });
});
