export type GamePhase = "idle" | "running" | "paused" | "won" | "lost";

export type TaskStatus =
  "pending" | "active" | "suspended" | "completed" | "failed";

export type TaskCategory = "academic" | "career" | "personal" | "social";

export type EventCategory =
  "social" | "entertainment" | "career" | "academic" | "system";

export interface Task {
  id: string;
  title: string;
  category: TaskCategory;
  progress: number;
  deadlineMs: number;
  ramCost: number;
  energyCost: number;
  workRequired: number;
  reward: number;
  status: TaskStatus;
}

export interface Resources {
  energy: number;
  ramUsed: number;
  focus: number;
}

export interface GameEvent {
  id: string;
  category: EventCategory;
  title: string;
  message: string;
  urgency: "low" | "medium" | "high";
  isImportant: boolean;
}

export interface GameStats {
  completedTasks: number;
  failedTasks: number;
  contextSwitches: number;
  focusedTimeMs: number;
  distractedTimeMs: number;
  switchingTimeMs: number;
  breakTimeMs: number;
  peakRamUsage: number;
  shownEvents: Record<EventCategory, number>;
  openedEvents: Record<EventCategory, number>;
  ignoredEvents: Record<EventCategory, number>;
}

export interface GameState {
  phase: GamePhase;
  elapsedMs: number;
  durationMs: number;
  resources: Resources;
  tasks: Task[];
  activeTaskId: string | null;
  notifications: GameEvent[];
  switchCooldownMs: number;
  breakRemainingMs: number;
  distractionRemainingMs: number;
  dndEnabled: boolean;
  difficulty: number;
  score: number;
  stats: GameStats;
}

export interface MiniGameProps {
  taskId: string;
  difficulty: number;
  disabled: boolean;
  onResult: (result: { accuracy: number }) => void;
}

export type SusceptibilityProfile = Record<EventCategory, number>;

export interface EventContext {
  activeTask: string | null;
  energy: number;
  ramUsed: number;
  focus: number;
  difficulty: number;
  remainingTimeMs: number;
}

export interface Telemetry {
  context: EventContext;
  susceptibility: SusceptibilityProfile;
}

export interface EventRequest extends Telemetry {
  count: number;
  recentEvents: string[];
  targetCategories: EventCategory[];
}

export interface EventResponse {
  events: GameEvent[];
}

export interface DebriefRequest {
  stats: GameStats;
}

export interface Debrief {
  summary: string;
  observations: string[];
  strategies: string[];
}
