// Shared by the browser client and the Vercel Functions. Runtime imports here
// carry .js extensions because Node resolves the deployed files as plain ESM.
import { z } from "zod";
import type { EventCategory, GameEvent } from "../shared/types";
import {
  EventCategorySchema,
  EventContextSchema,
  EventRequestSchema,
  GameEventSchema,
  GameStatsSchema,
} from "../shared/schemas.js";

export const MAX_TITLE = 60;
export const MAX_MESSAGE = 160;
export const MAX_BATCH = 6;
export const MAX_RECENT = 12;

const label = z.string().max(MAX_TITLE * 2);
const ratio = z.number().min(0).max(1);

/** Shared request contract plus the limits a public endpoint needs. */
export const BoundedEventRequestSchema = EventRequestSchema.extend({
  count: z.number().int().min(1).max(MAX_BATCH),
  context: EventContextSchema.extend({
    activeTask: label.nullable(),
    difficulty: z.number().min(1).max(5),
    remainingTimeMs: z.number().int().min(0).max(3_600_000),
  }),
  susceptibility: z.record(EventCategorySchema, ratio),
  recentEvents: label.array().max(MAX_RECENT),
  targetCategories: EventCategorySchema.array().min(1).max(MAX_BATCH),
}).refine((r) => r.count === r.targetCategories.length, {
  message: "count must match targetCategories",
});

export const BoundedDebriefRequestSchema = z.object({ stats: GameStatsSchema });

/** Collapses control characters and whitespace, then clips at a word. */
export function cleanText(text: string, max: number): string {
  const flat = text.replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return (space > max / 2 ? cut.slice(0, space) : cut).trimEnd() + "…";
}

/** Links, addresses, markup and credential requests never reach the player. */
const UNSAFE =
  /https?:|www\.|\b[\w-]+\.(?:com|net|org|io|in|co|ly|app|dev)\b|\S@\S|<[^>]*>|\b(?:password|passcode|otp|cvv|pin code|credit card|bank account)\b/i;
export const isSafeText = (text: string) => !UNSAFE.test(text);

export const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

const ProposalSchema = GameEventSchema.omit({ id: true, isImportant: true });
export type EventProposal = z.infer<typeof ProposalSchema>;

/**
 * Keeps proposals that are valid, safe, new and requested. Each target is used
 * at most once, so output can never exceed or drift from targetCategories.
 */
export function acceptProposals(
  raw: unknown,
  targets: readonly EventCategory[],
  recentTitles: readonly string[] = [],
): EventProposal[] {
  const list = z.object({ events: z.unknown().array() }).safeParse(raw);
  if (!list.success) return [];
  const remaining = [...targets];
  const seen = new Set(recentTitles.map(normalize));
  const accepted: EventProposal[] = [];
  for (const candidate of list.data.events) {
    const parsed = ProposalSchema.safeParse(candidate);
    if (!parsed.success) continue;
    const title = cleanText(parsed.data.title, MAX_TITLE);
    const message = cleanText(parsed.data.message, MAX_MESSAGE);
    const slot = remaining.indexOf(parsed.data.category);
    const key = normalize(title);
    if (slot < 0 || !key || !message || seen.has(key)) continue;
    // Check the full text so that clipping cannot hide an unsafe tail.
    if (!isSafeText(parsed.data.title) || !isSafeText(parsed.data.message))
      continue;
    remaining.splice(slot, 1);
    seen.add(key);
    accepted.push({ ...parsed.data, title, message });
  }
  return accepted;
}

/** Importance is game policy. Generated events are always distractions. */
export const toGameEvent = (
  proposal: EventProposal,
  id: string,
): GameEvent => ({
  id,
  ...proposal,
  isImportant: false,
});
