import { expect, it } from "vitest";
import {
  elapsedTime,
  formatScore,
  percent,
  time,
} from "../../src/components/format";

it("formats displayed scores as rounded, grouped integers", () => {
  expect(formatScore(1234.6)).toBe("1,235");
  expect(formatScore(999.4)).toBe("999");
});

it("uses consistent whole-number precision for percentages and durations", () => {
  expect(percent(42.6)).toBe("43%");
  expect(time(12_001)).toBe("00:13");
  expect(elapsedTime(12_001)).toBe("00:12");
});
