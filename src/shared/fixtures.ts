import type { Task, GameEvent } from "./types";

export const mockTask: Task = {
  id: "essay",
  title: "Outline an essay",
  category: "academic",
  progress: 0,
  deadlineMs: 90000,
  ramCost: 20,
  energyCost: 10,
  workRequired: 5,
  reward: 100,
  status: "pending",
};
export const fallbackEvent: GameEvent = {
  id: "chat",
  category: "social",
  title: "Group chat",
  message: "Anyone up for lunch?",
  urgency: "low",
  isImportant: false,
};
