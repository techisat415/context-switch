import { it, expect } from "vitest";
import { generateEvents } from "../../src/ai/aiClient";
import { EventResponseSchema } from "../../src/shared/schemas";
import { createInitialState } from "../../src/engine/initialState";
it("provides a valid local notification without credentials", async () => {
  const state = createInitialState();
  const events = await generateEvents({
    context: {
      ...state.resources,
      activeTask: null,
      difficulty: 1,
      remainingTimeMs: state.durationMs,
    },
    susceptibility: state.stats.shownEvents,
    count: 1,
    recentEvents: [],
    targetCategories: ["social"],
  });
  expect(EventResponseSchema.parse({ events }).events).toHaveLength(1);
});
