import { gameReducer } from "../../src/engine/reducer";
import { createInitialState } from "../../src/engine/initialState";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { app, applications, selectLineup } from "../../src/engine/taskPool";
import { send, store } from "../../src/components/session";
import { canWork } from "../../src/components/metrics";
import { startRuntime } from "../../src/components/runtime";
import { startEventManager } from "../../src/ai/eventManager";
import { GameStateSchema, GameActionSchema } from "../../src/shared/schemas";
import { fallbackEvent } from "../../src/shared/fixtures";
import { SWITCH_COOLDOWN_MS } from "../../src/shared/constants";

vi.mock("../../src/ai/eventManager", () => ({
  startEventManager: vi.fn(() => vi.fn()),
}));
const game = () => store.getState().game;
const start = () => {
  send({ type: "RESET_GAME" });
  send({ type: "START_GAME" });
};
const tick = (deltaMs: number) => send({ type: "TICK", deltaMs });
const select = (taskId: string) => send({ type: "SELECT_TASK", taskId });
const work = (taskId: string) =>
  send(GameActionSchema.parse({ type: "WORK_RESULT", taskId, accuracy: 1 }));
const ids = () => game().tasks.map((t) => t.id);
beforeEach(start);
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("uses six stable applications, twenty unique templates and fresh validated runs", () => {
  const all = applications.flatMap((a) => [...a.templates]);
  expect(all).toHaveLength(20);
  expect(new Set(all.map((t) => t.id)).size).toBe(20);
  for (const a of applications)
    for (const t of a.templates) {
      expect(app({ ...t, title: "unrelated", category: "social" })).toBe(
        a.name,
      );
      GameStateSchema.parse({ ...game(), tasks: [t] });
    }
  const fixed = selectLineup([], () => 0).map((t) => t.id);
  expect(selectLineup(fixed, () => 0).map((t) => t.id)).not.toEqual(fixed);
  for (let i = 0; i < 30; i++) {
    const prior = ids();
    start();
    expect(ids()).not.toEqual(prior);
    expect(game().tasks.map(app)).toEqual(applications.map((a) => a.name));
    expect(
      game().tasks.every((t) => t.progress === 0 && t.status === "pending"),
    ).toBe(true);
    GameStateSchema.parse(game());
    const current = ids();
    send({ type: "START_GAME" });
    expect(ids()).toEqual(current);
  }
});
it("routes every app, preserves suspended allocations and blocks early work", () => {
  for (const task of game().tasks) {
    select(task.id);
    expect(game().activeTaskId).toBe(task.id);
    send({ type: "CLOSE_TASK", taskId: task.id });
  }
  const [a, b] = game().tasks;
  select(a.id);
  work(a.id);
  select(b.id);
  expect(game().tasks[0].status).toBe("suspended");
  expect(game().resources.ramUsed).toBe(a.ramCost + b.ramCost);
  tick(SWITCH_COOLDOWN_MS - 1);
  expect(canWork(game(), b.id)).toBe(false);
  work(b.id);
  expect(game().tasks[1].progress).toBe(0);
  tick(1);
  work(b.id);
  expect(game().tasks[1].progress).toBeGreaterThan(0);
  send({ type: "CLOSE_TASK", taskId: a.id });
  expect(game().resources.ramUsed).toBe(b.ramCost);
  expect(game().tasks[0].progress).toBeGreaterThan(0);
  const energy = game().resources.energy;
  send({ type: "TAKE_BREAK" });
  tick(5000);
  expect(game().resources.energy).toBeGreaterThan(energy);
});
it.each([3, 4])(
  "settles the real run after %i completions and expires remaining deadlines",
  (n) => {
    const original = ids();
    for (const id of original.slice(0, n)) {
      if (game().resources.energy < 90) {
        send({ type: "TAKE_BREAK" });
        tick(5000);
      }
      select(id);
      for (let i = 0; i < 30 && canWork(game(), id); i++) work(id);
    }
    expect(game().stats.completedTasks).toBe(n);
    expect(ids()).toEqual(original);
    tick(game().durationMs);
    expect(game().stats.failedTasks).toBe(6 - n);
    expect(game().phase).toBe(n === 4 ? "won" : "lost");
    expect(game().tasks.map(app)).toEqual(applications.map((a) => a.name));
    expect(game().score).toBeGreaterThan(0);
    start();
    expect(game().elapsedMs).toBe(0);
    expect(game().score).toBe(0);
  },
);
it("stops frames and drops stale event-manager callbacks across pause and replay", () => {
  const frame = vi.fn(() => 42),
    cancel = vi.fn();
  vi.stubGlobal("requestAnimationFrame", frame);
  vi.stubGlobal("cancelAnimationFrame", cancel);
  const stop = startRuntime();
  const manager = vi.mocked(startEventManager);
  const receive = manager.mock.calls[0][1];
  const event = { type: "RECEIVE_EVENT", event: fallbackEvent } as const;
  receive(event);
  send({ type: "RESPOND_EVENT", eventId: fallbackEvent.id, response: "defer" });
  send({ type: "RESPOND_EVENT", eventId: fallbackEvent.id, response: "open" });
  expect(game().stats.shownEvents.social).toBe(1);
  expect(game().stats.openedEvents.social).toBe(1);
  expect(game().distractionRemainingMs).toBeGreaterThan(0);
  send({ type: "PAUSE_GAME" });
  receive({ ...event, event: { ...fallbackEvent, id: "paused" } });
  expect(game().notifications).toHaveLength(0);
  expect(cancel).toHaveBeenCalledWith(42);
  expect(manager.mock.results[0].value).not.toHaveBeenCalled();
  tick(1000);
  expect(game().elapsedMs).toBe(0);
  send({ type: "RESUME_GAME" });
  expect(manager).toHaveBeenCalledOnce();
  expect(frame).toHaveBeenCalledTimes(2);
  stop();
  expect(manager.mock.results[0].value).toHaveBeenCalledOnce();
  start();
  const restartStop = startRuntime();
  expect(manager).toHaveBeenCalledTimes(2);
  receive(event);
  expect(game().notifications).toHaveLength(0);
  expect(cancel).toHaveBeenCalledTimes(2);
  restartStop();
});
it("loses on overload and leaves all six processes in the final state", () => {
  for (const id of ids()) select(id);
  expect(game().resources.ramUsed).toBe(100);
  expect(game().phase).toBe("lost");
  expect(game().tasks).toHaveLength(6);
});
it("exhausts energy on repeated low-accuracy work without recovery", () => {
  const id = ids()[0];
  select(id);
  for (let i = 0; i < 100 && canWork(game(), id); i++)
    send({ type: "WORK_RESULT", taskId: id, accuracy: 0.01 });
  expect(game().resources.energy).toBe(0);
  expect(game().phase).toBe("lost");
});

it("allows a four-task win in every lineup with perfect rounds and breaks", () => {
  let count = 0;
  function simulate(tasks: ReturnType<typeof selectLineup>) {
    if (tasks.length < applications.length) {
      for (const task of applications[tasks.length].templates)
        simulate([...tasks, task]);
      return;
    }
    count++;
    let state = gameReducer(
      { ...createInitialState(), tasks },
      { type: "START_GAME" },
    );
    // Play mail, essay, home and groceries in deadline order. Allow four seconds per round.
    for (const index of [4, 0, 5, 3]) {
      const taskId = tasks[index].id;
      state = gameReducer(state, { type: "SELECT_TASK", taskId });
      for (let n = 0; n < 20 && state.activeTaskId; n++) {
        state = gameReducer(state, { type: "TICK", deltaMs: 4000 });
        state = gameReducer(state, {
          type: "WORK_RESULT",
          taskId,
          accuracy: 1,
        });
      }
      state = gameReducer(state, { type: "TAKE_BREAK" });
      state = gameReducer(state, { type: "TICK", deltaMs: 5000 });
    }
    state = gameReducer(state, { type: "TICK", deltaMs: state.durationMs });
    expect(state.phase).toBe("won");
  }
  simulate([]);
  expect(count).toBe(1152);
});

it("charges repeated switches even when revisiting loaded tasks", () => {
  const [a, b] = ids();
  select(a);
  for (let n = 0; n < 8; n++) {
    const target = n % 2 ? a : b;
    select(target);
    tick(1000);
    work(target);
  }
  expect(game().stats.contextSwitches).toBe(8);
  expect(game().stats.switchingTimeMs).toBe(8000);
  expect(game().resources.focus).toBeLessThan(70);
  expect(game().tasks.every((t) => !t.progress)).toBe(true);
});
