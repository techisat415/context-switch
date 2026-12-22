import { difficultyFor } from "../../src/engine/difficulty";
import { afterAll, afterEach, beforeEach, expect, it, vi } from "vitest";
import { startEventManager } from "../../src/ai/eventManager";
import type { EventCategory } from "../../src/shared/types";
import { counts, createHarness, seeded } from "./helpers";

// Demo evidence: two synthetic players, the same seeds, no language model.
const RUNS = 40;
const table: Record<string, Record<string, string>> = {};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", async () => new Response("", { status: 503 }));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
afterAll(() => console.table(table));

/** Share of antagonist picks per category. Policy notices are excluded. */
async function simulate(name: string, favourite: EventCategory) {
  const totals = counts({});
  for (let seed = 0; seed < RUNS; seed++) {
    const h = createHarness((e) =>
      e.category === favourite ? "open" : "dismiss",
    );
    const stop = startEventManager(h.getState, h.dispatch, seeded(seed));
    for (let t = 250; t <= 240_000; t += 250) {
      h.set({
        elapsedMs: t,
        difficulty: difficultyFor(t),
      });
      vi.advanceTimersByTime(250);
    }
    stop();
    h.received.forEach(({ event }, i) => {
      if ((i + 1) % 4) totals[event.category]++;
    });
  }
  const sum = Object.values(totals).reduce((a, b) => a + b, 0);
  const share = (c: EventCategory) => totals[c] / sum;
  table[name] = Object.fromEntries(
    Object.keys(totals).map((c) => [
      c,
      `${Math.round(100 * share(c as EventCategory))}%`,
    ]),
  );
  return share;
}

it("targets different players differently within one 240-second run", async () => {
  const a = await simulate("A opens career", "career");
  const b = await simulate("B opens entertainment", "entertainment");
  expect(a("career")).toBeGreaterThan(0.5);
  expect(a("entertainment")).toBeLessThan(0.25);
  expect(b("entertainment")).toBeGreaterThan(0.5);
  expect(b("career")).toBeLessThan(0.25);
});
