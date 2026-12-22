import { z } from "zod";
import {
  EventCategorySchema,
  SusceptibilityProfileSchema,
} from "../shared/schemas";

/**
 * Evidence of what the director actually decided during the current run.
 * It is recorded at decision time, never reconstructed from open counts.
 */
export const AdaptationRecordSchema = z.object({
  /** Game time of the decision. */
  atMs: z.number().int().nonnegative(),
  category: EventCategorySchema,
  previousCategory: EventCategorySchema.nullable(),
  /** "policy" marks scheduled notices that the antagonist did not choose. */
  reason: z.enum(["cold-start", "exploit", "explore", "policy"]),
  /** Whether the wording came from the language model or the local catalogue. */
  source: z.enum(["generated", "local"]),
  /** False when the engine declined the proposal, for example under DND. */
  delivered: z.boolean(),
  /** Open-rate estimates the decision was based on. */
  susceptibility: SusceptibilityProfileSchema,
});
export type AdaptationRecord = z.infer<typeof AdaptationRecordSchema>;

let history: AdaptationRecord[] = [];

export const resetAdaptationHistory = () => {
  history = [];
};
export const recordAdaptation = (record: AdaptationRecord) => {
  history = [...history, record];
};
/** Decisions from the latest run. Still readable on the results screen. */
export const getAdaptationHistory = (): readonly AdaptationRecord[] => history;
