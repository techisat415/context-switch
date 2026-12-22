import { useEffect, useRef, useState } from "react";
import { store } from "../session";
import { groceries } from "./Grocery";
import { sentences } from "./sentences";

function shuffle<T>(items: readonly T[]) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export class Bag<T> {
  private remaining: T[] = [];
  private last?: T;
  constructor(private readonly pool: readonly T[]) {
    if (!pool.length) throw new Error("Empty challenge pool");
  }
  draw() {
    if (!this.remaining.length) {
      const a = shuffle(this.pool);
      this.remaining = a;
      if (a.length > 1 && a[a.length - 1] === this.last) a.unshift(a.pop()!);
    }
    this.last = this.remaining.pop()!;
    return this.last;
  }
}
const bags = new Map<string, Bag<string>>();
function draw(key: string, pool: string[]) {
  let bag = bags.get(key);
  if (!bag) {
    bag = new Bag(pool);
    bags.set(key, bag);
  }
  return bag.draw();
}
store.subscribe(({ game }, { game: prior }) => {
  if (prior.phase === "idle" && game.phase === "running") bags.clear();
});

// Consume a draw only on committed mount, including in React Strict Mode.
export function useChallenge<T>(create: () => T) {
  const init = useRef(create);
  const [challenge, set] = useState<T>();
  const drawn = useRef(false);
  useEffect(() => {
    if (!drawn.current) {
      drawn.current = true;
      set(init.current());
    }
  }, []);
  return challenge;
}
export type Kind = keyof typeof sentences | "numbers" | "shopping";
export function puzzle(kind: Kind, level: number) {
  let words: string[], answer: string[];
  const match = kind === "shopping" || kind === "numbers";
  if (kind === "shopping" || kind === "numbers") {
    const pool =
      kind === "shopping"
        ? groceries
        : Array.from({ length: 20 * level }, (_, i) =>
            String(i + 1 + (level - 1) * 30),
          );
    const target = draw(kind === "shopping" ? kind : kind + level, pool);
    answer = [target];
    words = [
      target,
      ...shuffle(pool.filter((v) => v !== target)).slice(0, level + 3),
    ];
  } else {
    words = answer = draw(kind + level, sentences[kind][level - 1]).split(" ");
  }
  const choices = shuffle(words.map((word, id) => ({ word, id })));
  if (!match && choices.every(({ word }, i) => word === answer[i]))
    choices.push(choices.shift()!);
  return { choices, answer, match };
}
export function pattern(level: number) {
  const first = Number(
    draw(
      "memory",
      Array.from({ length: 9 }, (_, i) => String(i)),
    ),
  );
  return [
    first,
    ...shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8].filter((i) => i !== first)).slice(
      0,
      level + 1,
    ),
  ];
}
export function signal(level: number) {
  return {
    center: Number(draw("signal", ["26", "34", "42", "50", "58", "66", "74"])),
    width: 34 - 3 * level,
    ms: 1660 - level * 125 + Math.floor(Math.random() * 180),
  };
}
