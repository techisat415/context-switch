import type {
  EventCategory,
  GameStats,
  SusceptibilityProfile,
} from "../shared/types";
import { EVENT_CATEGORIES } from "../shared/constants";

/** Share of picks that try a category other than the current favourite. */
export const EXPLORATION_RATE = 0.2;

/** System notices are scheduled by policy, never chosen by the antagonist. */
export const ADVERSARIAL_CATEGORIES = EVENT_CATEGORIES.filter(
  (category) => category !== "system",
);

export type SelectionReason = "cold-start" | "exploit" | "explore";
export interface CategorySelection {
  category: EventCategory;
  reason: SelectionReason;
}

/** Smoothed in-game open rate per category: (opened + 1) / (shown + 2). */
export function calculateSusceptibility(
  stats: GameStats,
): SusceptibilityProfile {
  return Object.fromEntries(
    EVENT_CATEGORIES.map((category) => {
      const shown = stats.shownEvents[category];
      const opened = Math.min(stats.openedEvents[category], shown);
      return [category, (opened + 1) / (shown + 2)];
    }),
  ) as SusceptibilityProfile;
}

/** Highest-scoring adversarial categories, including ties. */
export function leadingCategories(
  profile: SusceptibilityProfile,
): EventCategory[] {
  const best = Math.max(...ADVERSARIAL_CATEGORIES.map((c) => profile[c]));
  return ADVERSARIAL_CATEGORIES.filter((c) => profile[c] === best);
}

const pick = <T>(items: readonly T[], random: () => number): T =>
  items[Math.min(items.length - 1, Math.floor(random() * items.length))];

/** Epsilon-greedy choice, after every category has been observed once. */
export function selectCategory(
  stats: GameStats,
  random: () => number = Math.random,
  alreadyPlanned: readonly EventCategory[] = [],
): CategorySelection {
  const unseen = ADVERSARIAL_CATEGORIES.filter(
    (c) => stats.shownEvents[c] === 0 && !alreadyPlanned.includes(c),
  );
  if (unseen.length)
    return { category: pick(unseen, random), reason: "cold-start" };

  const favourite = pick(
    leadingCategories(calculateSusceptibility(stats)),
    random,
  );
  if (random() < EXPLORATION_RATE) {
    const others = ADVERSARIAL_CATEGORIES.filter((c) => c !== favourite);
    return { category: pick(others, random), reason: "explore" };
  }
  return { category: favourite, reason: "exploit" };
}

/** Plans the categories of one generation batch. */
export function selectTargetCategories(
  stats: GameStats,
  count: number,
  random: () => number = Math.random,
): EventCategory[] {
  const targets: EventCategory[] = [];
  while (targets.length < count)
    targets.push(selectCategory(stats, random, targets).category);
  return targets;
}
