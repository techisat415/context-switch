import { describe, expect, it } from "vitest";
import { difficultyFor } from "../../src/engine/difficulty";

describe("difficultyFor", () => {
  it("increases difficulty every 48,000 ms and caps at 5", () => {
    expect(difficultyFor(0)).toBe(1);
    expect(difficultyFor(48000)).toBe(2);
    expect(difficultyFor(240000)).toBe(5);
  });
});
