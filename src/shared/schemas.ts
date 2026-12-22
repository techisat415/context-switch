import { z } from "zod";
import type * as T from "./types";
import type { GameAction } from "./actions";
import { EVENT_CATEGORIES, MAX_RESOURCE } from "./constants.js";

const n = z.number().nonnegative(),
  ms = n.int(),
  pct = n.max(MAX_RESOURCE),
  id = z.string(),
  accuracy = n.max(1);
export const GamePhaseSchema = z.enum([
  "idle",
  "running",
  "paused",
  "won",
  "lost",
]);
export const TaskStatusSchema = z.enum([
  "pending",
  "active",
  "suspended",
  "completed",
  "failed",
]);
export const TaskCategorySchema = z.enum([
  "academic",
  "career",
  "personal",
  "social",
]);
export const EventCategorySchema = z.enum(EVENT_CATEGORIES);
export const TaskSchema = z.object({
  id,
  title: id,
  category: TaskCategorySchema,
  progress: pct,
  deadlineMs: ms,
  ramCost: pct,
  energyCost: pct,
  workRequired: n,
  reward: n,
  status: TaskStatusSchema,
}) satisfies z.ZodType<T.Task>;
export const ResourcesSchema = z.object({
  energy: pct,
  ramUsed: pct,
  focus: pct,
});
export const GameEventSchema = z.object({
  id,
  category: EventCategorySchema,
  title: id,
  message: id,
  urgency: z.enum(["low", "medium", "high"]),
  isImportant: z.boolean(),
});
export const SusceptibilityProfileSchema = z.record(EventCategorySchema, n);
const counts = z.record(EventCategorySchema, n.int());
export const GameStatsSchema = z.object({
  completedTasks: ms,
  failedTasks: ms,
  contextSwitches: ms,
  focusedTimeMs: ms,
  distractedTimeMs: ms,
  switchingTimeMs: ms,
  breakTimeMs: ms,
  peakRamUsage: pct,
  shownEvents: counts,
  openedEvents: counts,
  ignoredEvents: counts,
});
export const GameStateSchema = z.object({
  phase: GamePhaseSchema,
  elapsedMs: ms,
  durationMs: ms,
  resources: ResourcesSchema,
  tasks: TaskSchema.array(),
  activeTaskId: id.nullable(),
  notifications: GameEventSchema.array(),
  switchCooldownMs: ms,
  breakRemainingMs: ms,
  distractionRemainingMs: ms,
  dndEnabled: z.boolean(),
  difficulty: n,
  score: z.number(),
  stats: GameStatsSchema,
}) satisfies z.ZodType<T.GameState>;
export const MiniGameResultSchema = z.object({ accuracy });
export const MiniGamePropsSchema = z.object({
  taskId: id,
  difficulty: n,
  disabled: z.boolean(),
  onResult: z.function({ input: [MiniGameResultSchema], output: z.void() }),
});
export const EventContextSchema = ResourcesSchema.extend({
  activeTask: id.nullable(),
  difficulty: n,
  remainingTimeMs: ms,
});
export const TelemetrySchema = z.object({
  context: EventContextSchema,
  susceptibility: SusceptibilityProfileSchema,
});
export const EventRequestSchema = TelemetrySchema.extend({
  count: n.int(),
  recentEvents: id.array(),
  targetCategories: EventCategorySchema.array(),
}) satisfies z.ZodType<T.EventRequest>;
export const EventResponseSchema = z.object({
  events: GameEventSchema.array(),
});
export const DebriefRequestSchema = z.object({ stats: GameStatsSchema });
export const DebriefSchema = z.object({
  summary: id,
  observations: id.array(),
  strategies: id.array(),
});
export const GameActionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal([
      "START_GAME",
      "RESET_GAME",
      "PAUSE_GAME",
      "RESUME_GAME",
      "TOGGLE_DND",
      "TAKE_BREAK",
      "CLEAR_MEMORY",
    ]),
  }),
  z.object({ type: z.literal("TICK"), deltaMs: ms }),
  z.object({
    type: z.literal(["SELECT_TASK", "SUSPEND_TASK", "CLOSE_TASK"]),
    taskId: id,
  }),
  MiniGameResultSchema.extend({ type: z.literal("WORK_RESULT"), taskId: id }),
  z.object({ type: z.literal("RECEIVE_EVENT"), event: GameEventSchema }),
  z.object({
    type: z.literal("RESPOND_EVENT"),
    eventId: id,
    response: z.enum(["open", "dismiss", "defer"]),
  }),
]) satisfies z.ZodType<GameAction>;
