import type {
  EventRequest,
  GameEvent,
  GameStats,
  Debrief,
} from "../shared/types";
import { fallbackEvent } from "../shared/fixtures";

// Local stubs. Mate 3 will add validated Vercel API calls with this fallback.
export async function generateEvents(
  request: EventRequest,
  signal?: AbortSignal,
): Promise<GameEvent[]> {
  signal?.throwIfAborted();
  return Array.from({ length: request.count }, () => ({
    ...fallbackEvent,
    id: crypto.randomUUID(),
  }));
}
export async function generateDebrief(stats: GameStats): Promise<Debrief> {
  return {
    summary: `Tasks completed: ${stats.completedTasks}`,
    observations: [],
    strategies: [],
  };
}
