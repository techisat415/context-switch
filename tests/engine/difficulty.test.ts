import { describe, expect, it } from "vitest";
import { difficultyFor } from "../../src/engine/difficulty";

describe("difficultyFor", () => {
  it("increases difficulty every 36,000 ms and caps at 5", () => {
    expect(difficultyFor(0)).toBe(1);
    expect(difficultyFor(36000)).toBe(2);
    expect(difficultyFor(180000)).toBe(5);
  });
});
