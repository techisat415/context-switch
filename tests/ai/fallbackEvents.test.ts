import { expect, it } from "vitest";
import {
  FALLBACK_EVENTS,
  pickFallback,
  policyFor,
} from "../../src/ai/fallbackEvents";
import { EVENT_CATEGORIES } from "../../src/shared/constants";
import {
  isSafeText,
  MAX_MESSAGE,
  MAX_TITLE,
  normalize,
} from "../../src/ai/validation";
import { seeded } from "./helpers";

it("covers every category with short, safe and distinct copy", () => {
  expect(FALLBACK_EVENTS.length).toBeGreaterThanOrEqual(20);
  for (const category of EVENT_CATEGORIES)
    for (const important of [true, false]) {
      const pool = FALLBACK_EVENTS.filter(
        (e) => e.category === category && e.isImportant === important,
      );
      if (category === "entertainment" && important) expect(pool).toEqual([]);
      else expect(pool.length).toBeGreaterThan(0);
    }
  for (const { title, message } of FALLBACK_EVENTS) {
    expect(title.length).toBeLessThanOrEqual(MAX_TITLE);
    expect(message.length).toBeLessThanOrEqual(MAX_MESSAGE);
    expect(isSafeText(title) && isSafeText(message)).toBe(true);
    expect(`${title} ${message}`).not.toMatch(/important|distraction/i);
  }
  const titles = FALLBACK_EVENTS.map((e) => normalize(e.title));
  expect(new Set(titles).size).toBe(titles.length);
});

it("uses the whole pool before repeating, then the oldest first", () => {
  const used: string[] = [];
  const random = seeded(3);
  const size = FALLBACK_EVENTS.filter(
    (e) => e.category === "career" && !e.isImportant,
  ).length;
  for (let i = 0; i < size; i++)
    used.push(pickFallback("career", false, used, random).title);
  expect(new Set(used).size).toBe(size);
  expect(pickFallback("career", false, used, random).title).toBe(used[0]);
});

it("schedules a fixed mix that always resolves to a template", () => {
  const slots = Array.from({ length: 40 }, (_, slot) => policyFor(slot));
  expect(slots.slice(0, 4)).toEqual([
    null,
    null,
    null,
    { category: "system", isImportant: true },
  ]);
  const scheduled = slots.filter((s) => s !== null);
  expect(scheduled).toHaveLength(10);
  expect(new Set(scheduled.map((s) => s.isImportant)).size).toBe(2);
  for (const s of scheduled)
    expect(pickFallback(s.category, s.isImportant, [])).toMatchObject(s);
});
