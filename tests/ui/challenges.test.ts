import { it, expect, vi, afterEach } from "vitest";
import {
  Bag,
  puzzle,
  signal,
  pattern,
} from "../../src/components/minigames/challenges";
import { sentences } from "../../src/components/minigames/sentences";
import { store, send } from "../../src/components/session";
import { applications } from "../../src/engine/taskPool";
import { GAME_DURATION_MS } from "../../src/shared/constants";
import { difficultyFor } from "../../src/engine/difficulty";
afterEach(() => vi.restoreAllMocks());
it("deals complete, level-appropriate sentences without replacement", () => {
  for (const kind of ["essay", "message"] as const) {
    expect(new Set(sentences[kind].flat()).size).toBeGreaterThanOrEqual(30);
    sentences[kind].forEach((pool, i) => {
      const drawn = new Set<string>();
      for (const _ of pool) {
        const { answer, choices } = puzzle(kind, i + 1);
        expect([i + 4, i + 5]).toContain(answer.length);
        expect(answer.join(" ")).toMatch(/[.?]$/);
        expect(new Set(choices.map((v) => v.id)).size).toBe(answer.length);
        expect(choices.map((v) => v.word)).not.toEqual(answer);
        drawn.add(answer.join(" "));
      }
      expect(drawn).toEqual(new Set(pool));
    });
  }
  const bag = new Bag([1, 2]);
  for (let i = 0; i < 10; i++) {
    bag.draw();
    const last = bag.draw();
    expect(bag.draw()).not.toBe(last);
    bag.draw();
  }
});
it("keeps draws across switches, resets on replay and separates identical words", () => {
  vi.spyOn(Math, "random").mockReturnValue(0);
  function start() {
    send({ type: "RESET_GAME" });
    send({ type: "START_GAME" });
  }
  start();
  const [a, b] = store.getState().game.tasks;
  send({ type: "SELECT_TASK", taskId: a.id });
  const first = puzzle("essay", 5).answer;
  send({ type: "SELECT_TASK", taskId: b.id });
  send({ type: "SELECT_TASK", taskId: a.id });
  send({ type: "TICK", deltaMs: 1500 });
  expect(puzzle("essay", 5).answer).not.toEqual(first);
  start();
  expect(puzzle("essay", 5).answer).toEqual(first);
  const repeated = Array.from({ length: 6 }, () => puzzle("message", 5)).find(
    (p) => p.answer.filter((w) => w === "the").length === 2,
  )!;
  const ids = repeated.choices.filter((t) => t.word === "the").map((t) => t.id);
  expect(new Set(ids).size).toBe(2);
});
it("generates unique targets, changing recall patterns and reachable timing zones", () => {
  for (let l = 1; l <= 5; l++) {
    for (let i = 0; i < 25; i++) {
      for (const kind of ["shopping", "numbers"] as const) {
        const { answer, choices } = puzzle(kind, l);
        expect(new Set(choices.map((c) => c.word)).size).toBe(l + 4);
        expect(choices.filter((c) => c.word === answer[0])).toHaveLength(1);
      }
      const a = pattern(l);
      expect(a).toHaveLength(l + 2);
      expect(a).not.toEqual(pattern(l));
      const { center, width, ms } = signal(l);
      expect(center - width / 2).toBeGreaterThan(0);
      expect(center + width / 2).toBeLessThan(100);
      expect((ms * width) / 100).toBeGreaterThan(180);
    }
  }
});
it("scales difficulty and deadlines to four minutes", () => {
  expect(GAME_DURATION_MS).toBe(240000);
  for (let i = 1; i < 5; i++) {
    expect(difficultyFor(i * 48000 - 1)).toBe(i);
    expect(difficultyFor(i * 48000)).toBe(i + 1);
  }
  const bands = [
    [120, 150],
    [180, 215],
    [145, 175],
    [220, 240],
    [80, 100],
    [165, 200],
  ];
  applications.forEach(({ templates }, i) =>
    templates.forEach((t) => {
      if (i === 2 || i === 1) expect([4, 5]).toContain(t.workRequired);
      expect(t.deadlineMs / 1000).toBeGreaterThanOrEqual(bands[i][0]);
      expect(t.deadlineMs / 1000).toBeLessThanOrEqual(bands[i][1]);
    }),
  );
});
