import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { useGameStore } from "../../src/store/gameStore";
import { ResultsScreen } from "../../src/screens/ResultsScreen";
import type { GameState } from "../../src/shared/types";
import { formatScore } from "../../src/components/format";
import {
  getAdaptationHistory,
  recordAdaptation,
  resetAdaptationHistory,
} from "../../src/ai/adaptationLog";
import { startRuntime } from "../../src/components/runtime";
import { lossReason } from "../../src/components/outcome";
import { generateDebrief } from "../../src/ai/aiClient";
import { canWork } from "../../src/components/metrics";
import { afterEach } from "vitest";

// Server rendering normally reads Zustand's pre-run snapshot. Read the real
// terminal snapshot instead, with no injected task progress or score.
vi.mock("../../src/components/session", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../src/components/session")>()),
  useGame: (select: (g: GameState) => unknown) =>
    select(useGameStore.getState().game),
}));

it.each([false, true])("renders a real terminal report (win = %s)", (win) => {
  const read = () => useGameStore.getState().game;
  const { dispatch } = useGameStore.getState();
  dispatch({ type: "RESET_GAME" });
  dispatch({ type: "START_GAME" });
  if (win)
    for (const task of read().tasks.slice(0, 4)) {
      dispatch({ type: "SELECT_TASK", taskId: task.id });
      for (let n = 0; n < 20 && read().activeTaskId; n++)
        dispatch({ type: "WORK_RESULT", taskId: task.id, accuracy: 1 });
      dispatch({ type: "TAKE_BREAK" });
      dispatch({ type: "TICK", deltaMs: 5000 });
    }
  dispatch({ type: "TICK", deltaMs: read().durationMs });
  expect(read().phase).toBe(win ? "won" : "lost");
  const report = renderToStaticMarkup(<ResultsScreen />);
  if (!win) expect(report).toContain("of the 4 tasks required");
  expect(report).toContain(win ? "Session cleared" : "Session failed");
  expect(report).toContain(
    "<strong>" + formatScore(read().score) + "</strong>Final score",
  );
  expect(report).toContain(
    "<strong>" + read().stats.completedTasks + " / 6</strong>Completed",
  );
  expect(report).toContain(
    "<strong>" + read().stats.failedTasks + "</strong>Failed",
  );
});

const read = () => useGameStore.getState().game;
const { dispatch } = useGameStore.getState();
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
it("shows a short crash, distinguishes exhaustion after four and respects precedence", () => {
  dispatch({ type: "RESET_GAME" });
  dispatch({ type: "START_GAME" });
  dispatch({ type: "TICK", deltaMs: 300 });
  for (const t of read().tasks) dispatch({ type: "SELECT_TASK", taskId: t.id });
  const html = renderToStaticMarkup(<ResultsScreen />);
  expect(html).toContain("RAM overload");
  expect(html).toContain("0.3s");
  expect(html).toContain("Not enough interaction data");
  for (const t of read().tasks) expect(html).toContain(t.title);
  const g = read();
  const exhausted = {
    ...g,
    stats: { ...g.stats, completedTasks: 4 },
    resources: { ...g.resources, energy: 0 },
  };
  expect(lossReason(exhausted)).toContain("RAM overload");
  expect(
    lossReason({
      ...exhausted,
      resources: { ...exhausted.resources, ramUsed: 10 },
    }),
  ).toContain("met the task goal, but energy");
});
it.each([true, false])(
  "plays a complete local session, focused = %s",
  async (focused) => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 503 })),
    );
    vi.stubGlobal("requestAnimationFrame", () => 1);
    vi.stubGlobal("cancelAnimationFrame", () => {});
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    dispatch({ type: "RESET_GAME" });
    dispatch({ type: "START_GAME" });
    let stop = startRuntime();
    try {
      const queue = [...read().tasks].sort(
        (a, b) => a.deadlineMs - b.deadlineMs,
      );
      const ids = new Set<string>();
      let rounds = 0;
      for (let i = 1; i <= 2400 && read().phase === "running"; i++) {
        dispatch({ type: "TICK", deltaMs: 100 });
        await vi.advanceTimersByTimeAsync(100);
        if (i === 60) {
          expect(getAdaptationHistory()).toHaveLength(1);
          dispatch({ type: "PAUSE_GAME" });
          const history = getAdaptationHistory();
          await vi.advanceTimersByTimeAsync(20000);
          expect(getAdaptationHistory()).toBe(history);
          dispatch({ type: "RESUME_GAME" });
          expect(getAdaptationHistory()).toBe(history);
        }
        if (i === 900) dispatch({ type: "TOGGLE_DND" });
        for (const event of read().notifications) {
          expect(ids.has(event.id)).toBe(false);
          ids.add(event.id);
          dispatch({
            type: "RESPOND_EVENT",
            eventId: event.id,
            response:
              focused && event.category === "career" ? "open" : "dismiss",
          });
        }
        if (!focused || i % 50 !== 0) continue;
        const g = read();
        if (g.resources.energy < 67 && !g.distractionRemainingMs) {
          dispatch({ type: "TAKE_BREAK" });
          continue;
        }
        const task = queue.find((t) =>
          g.tasks.some((x) => x.id === t.id && x.status === "pending"),
        );
        if (!g.activeTaskId && task)
          dispatch({ type: "SELECT_TASK", taskId: task.id });
        else if (g.activeTaskId && canWork(g, g.activeTaskId))
          dispatch({
            type: "WORK_RESULT",
            taskId: g.activeTaskId,
            accuracy: ++rounds % 4 ? 1 : 0.6,
          });
      }
      const g = read();
      expect(g.elapsedMs).toBe(240000);
      expect(g.phase).toBe(focused ? "won" : "lost");
      const log = getAdaptationHistory();
      expect(log.some((r) => !r.delivered)).toBe(true);
      expect(log.filter((r) => r.delivered)).toHaveLength(ids.size);
      expect(log.every((r) => r.source === "local")).toBe(true);
      const html = renderToStaticMarkup(<ResultsScreen />);
      expect(html).toContain(ids.size + " local");
      expect(html).toContain("Estimated open rates");
      expect(html).toContain(formatScore(g.score));
      expect(Object.values(g.stats.ignoredEvents).some(Boolean)).toBe(true);
      if (focused) {
        expect(g.stats.breakTimeMs).toBeGreaterThan(0);
        expect(g.stats.openedEvents.career).toBeGreaterThan(1);
        expect(
          log.filter((r) => r.reason === "exploit" && r.category === "career")
            .length,
        ).toBeGreaterThan(1);
        expect(html).toContain("Most opened · career");
      }
      expect((await generateDebrief(g.stats)).summary).toContain(
        "completed " + g.stats.completedTasks,
      );
      stop();
      dispatch({ type: "RESET_GAME" });
      dispatch({ type: "START_GAME" });
      stop = startRuntime();
      expect(getAdaptationHistory()).toEqual([]);
      expect(read().notifications).toEqual([]);
      expect(read().score).toBe(0);
    } finally {
      stop();
    }
  },
);

it("counts only delivered wording and shows real changes in favored categories", () => {
  resetAdaptationHistory();
  dispatch({ type: "RESET_GAME" });
  dispatch({ type: "START_GAME" });
  const categories = ["career", "academic", "career"] as const;
  categories.forEach((category, i) => {
    const id = "test-" + i;
    if (i < 2)
      dispatch({
        type: "RECEIVE_EVENT",
        event: {
          id,
          category,
          title: "Reminder",
          message: "Meeting",
          isImportant: false,
          urgency: "low",
        },
      });
    recordAdaptation({
      category,
      atMs: 1000 * (i + 1),
      reason: "exploit",
      previousCategory: categories[i - 1] ?? null,
      source: i ? "generated" : "local",
      delivered: i < 2,
      susceptibility: {
        academic: 0.6,
        entertainment: 0.5,
        system: 0.5,
        career: 0.7,
        social: 0.5,
      },
    });
  });
  dispatch({ type: "TICK", deltaMs: read().durationMs });
  const html = renderToStaticMarkup(<ResultsScreen />);
  expect(html).toContain("1 local · 1 LLM-generated");
  expect(html).toContain("00:01 career");
  expect(html).toContain("00:02 academic");
  expect(html).toContain("00:03 career (filtered)");
  resetAdaptationHistory();
});
