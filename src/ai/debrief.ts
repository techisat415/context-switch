// Shared by the browser client and api/debrief.ts, hence the .js extensions.
import { z } from "zod";
import type { Debrief, EventCategory, GameStats } from "../shared/types";
import { EVENT_CATEGORIES } from "../shared/constants.js";
import { cleanText, isSafeText } from "./validation.js";

const seconds = (ms: number) => Math.round(ms / 1000);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const total = (counts: Record<EventCategory, number>) =>
  EVENT_CATEGORIES.reduce((sum, category) => sum + counts[category], 0);
const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1);

/** Categories tied for most opened. Empty when nothing was opened. */
export function mostOpened(stats: GameStats): EventCategory[] {
  const top = Math.max(...EVENT_CATEGORIES.map((c) => stats.openedEvents[c]));
  return top
    ? EVENT_CATEGORIES.filter((c) => stats.openedEvents[c] === top)
    : [];
}

/** Statements that follow directly from the counters, with no inference. */
export function buildObservations(stats: GameStats): string[] {
  const shown = total(stats.shownEvents);
  const opened = total(stats.openedEvents);
  const leaders = mostOpened(stats);
  const observations: string[] = [];
  if (!shown) observations.push("No notifications reached you this session.");
  else if (!opened)
    observations.push(
      `You opened none of the ${plural(shown, "notification")} shown.`,
    );
  else {
    const top = stats.openedEvents[leaders[0]];
    observations.push(
      leaders.length === 1
        ? `${capitalize(leaders[0])} was your most opened notification category: ${top} opened of ${stats.shownEvents[leaders[0]]} shown.`
        : `${capitalize(leaders.join(", "))} tied as your most opened notification categories, with ${top} opened each.`,
      `You opened ${opened} of ${plural(shown, "notification")} and dismissed ${total(stats.ignoredEvents)}.`,
    );
  }
  observations.push(
    `You switched tasks ${plural(stats.contextSwitches, "time")} and spent ${plural(seconds(stats.switchingTimeMs), "second")} restoring context.`,
    `You spent ${plural(seconds(stats.focusedTimeMs), "second")} focused and ${plural(seconds(stats.distractedTimeMs), "second")} distracted.`,
  );
  return observations;
}

function buildStrategies(stats: GameStats): string[] {
  const leaders = mostOpened(stats);
  const strategies: string[] = [];
  if (stats.distractedTimeMs > 0)
    strategies.push(
      leaders.length === 1 && leaders[0] !== "system"
        ? `Turn on DND before a long task, then review ${leaders[0]} alerts together.`
        : "Turn on DND before a long task, then review alerts together.",
    );
  if (stats.contextSwitches > 3)
    strategies.push(
      "Finish the task with the nearest deadline before switching.",
    );
  if (stats.peakRamUsage > 70)
    strategies.push("Close suspended tasks before opening another one.");
  if (stats.failedTasks > 0)
    strategies.push("Start with the task whose deadline comes first.");
  if (!strategies.length)
    strategies.push("Keep working in single-task blocks with short breaks.");
  return strategies.slice(0, 3);
}

/** Complete debrief without a model. */
export function buildLocalDebrief(stats: GameStats): Debrief {
  return {
    summary: `You completed ${plural(stats.completedTasks, "task")} and missed ${stats.failedTasks}. Memory use peaked at ${Math.round(stats.peakRamUsage)}%.`,
    observations: buildObservations(stats),
    strategies: buildStrategies(stats),
  };
}

export const DebriefProposalSchema = z.object({
  summary: z.string().min(1).max(400),
  strategies: z.string().min(1).max(220).array().min(1).max(3),
});

const CLINICAL =
  /\b(?:adhd|addict\w*|disorder\w*|diagnos\w*|anxi\w*|depress\w*|compulsi\w*|patholog\w*|burn-?out|therap\w*)\b/i;
const numbersIn = (text: string): string[] =>
  (text.match(/\d+(?:\.\d+)?/g) ?? []).map((n) => String(Number(n)));

/**
 * Combines model-written advice with computed observations. Returns null if the
 * model used a number absent from the facts, named a category the player did
 * not favour, or drifted into a diagnosis.
 */
export function mergeDebrief(raw: unknown, stats: GameStats): Debrief | null {
  const parsed = DebriefProposalSchema.safeParse(raw);
  if (!parsed.success) return null;
  const local = buildLocalDebrief(stats);
  const allowed = new Set(
    [local.summary, ...local.observations].flatMap(numbersIn),
  );
  const texts = [parsed.data.summary, ...parsed.data.strategies];
  const leaders = mostOpened(stats);
  const unsupported = EVENT_CATEGORIES.filter((c) => !leaders.includes(c));
  const summary = parsed.data.summary.toLowerCase();
  if (
    texts.some((t) => CLINICAL.test(t) || !isSafeText(t)) ||
    texts.flatMap(numbersIn).some((n) => !allowed.has(n)) ||
    unsupported.some((c) => summary.includes(c))
  )
    return null;
  return {
    summary: cleanText(parsed.data.summary, 400),
    observations: local.observations,
    strategies: parsed.data.strategies.map((s) => cleanText(s, 220)),
  };
}
