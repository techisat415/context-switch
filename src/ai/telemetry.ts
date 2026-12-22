import type { GameState, Telemetry } from "../shared/types";
import { MAX_RESOURCE } from "../shared/constants";
import { calculateSusceptibility } from "./profiler";

const percent = (value: number) =>
  Math.round(Math.min(MAX_RESOURCE, Math.max(0, value)));

/** Compact, fictional-only snapshot. This is all the provider ever sees. */
export function extractTelemetry(state: GameState): Telemetry {
  const active = state.tasks.find((task) => task.id === state.activeTaskId);
  return {
    context: {
      activeTask: active?.title ?? null,
      energy: percent(state.resources.energy),
      ramUsed: percent(state.resources.ramUsed),
      focus: percent(state.resources.focus),
      difficulty: state.difficulty,
      remainingTimeMs: Math.max(
        0,
        Math.round(state.durationMs - state.elapsedMs),
      ),
    },
    susceptibility: calculateSusceptibility(state.stats),
  };
}
