import { GAME_DURATION_MS, MAX_RESOURCE } from "../shared/constants";
import { mockTask } from "../shared/fixtures";
import type { GameState } from "../shared/types";

const counts = () => ({
  social: 0,
  entertainment: 0,
  career: 0,
  academic: 0,
  system: 0,
});

export function createInitialState(): GameState {
  return {
    phase: "idle",
    elapsedMs: 0,
    durationMs: GAME_DURATION_MS,
    resources: { energy: MAX_RESOURCE, ramUsed: 0, focus: MAX_RESOURCE },
    tasks: [{ ...mockTask }],
    activeTaskId: null,
    notifications: [],
    switchCooldownMs: 0,
    breakRemainingMs: 0,
    distractionRemainingMs: 0,
    dndEnabled: false,
    difficulty: 1,
    score: 0,
    stats: {
      completedTasks: 0,
      failedTasks: 0,
      contextSwitches: 0,
      focusedTimeMs: 0,
      distractedTimeMs: 0,
      switchingTimeMs: 0,
      breakTimeMs: 0,
      peakRamUsage: 0,
      shownEvents: counts(),
      openedEvents: counts(),
      ignoredEvents: counts(),
    },
  };
}
