import { loaded } from "./metrics";
import { create } from "zustand";
import type { GameStore } from "../store/gameStore";
import { createInitialState } from "../engine/initialState";
import { gameReducer } from "../engine/reducer";
import { mockTask, fallbackEvent } from "../shared/fixtures";
import type { Task } from "../shared/types";

// UI storyboard only. No work, resource, score or outcome calculations.
function scene() {
  const g = createInitialState();
  const tasks: Task[] = [
    "Outline an essay",
    "Practice binary search",
    "Internship assessment",
    "Buy groceries",
    "Reply to mentor",
    "Call home",
  ].map((title, i) => ({
    ...mockTask,
    title,
    id: String(i),
    category: (
      [
        "academic",
        "academic",
        "career",
        "personal",
        "career",
        "social",
      ] as const
    )[i],
    ramCost: [25, 20, 45, 15, 20, 10][i],
    reward: [130, 150, 220, 70, 100, 60][i],
    deadlineMs: 60000 + i * 22000,
    progress: i === 1 ? 40 : 0,
    status: i === 1 ? "suspended" : "pending",
  }));
  return { ...g, tasks, resources: { energy: 82, ramUsed: 20, focus: 95 } };
}
export const previewStore = create<GameStore>((set) => ({
  game: scene(),
  dispatch: (a) =>
    set(({ game: g }) => {
      const next = transition(g, a);
      if (!next.game || next.game.tasks === g.tasks) return next;
      const game = next.game;
      return {
        game: {
          ...game,
          resources: {
            ...game.resources,
            ramUsed: Math.min(
              100,
              game.tasks.filter(loaded).reduce((sum, t) => sum + t.ramCost, 0),
            ),
          },
        },
      };
    }),
}));
function transition(
  g: GameStore["game"],
  a: Parameters<GameStore["dispatch"]>[0],
): Partial<GameStore> {
  switch (a.type) {
    case "RESET_GAME":
      return { game: scene() };
    case "TICK": {
      if (g.phase !== "running") return {};
      const elapsedMs = g.elapsedMs + a.deltaMs;
      const down = (n: number) => Math.max(0, n - a.deltaMs);
      return {
        game: {
          ...g,
          elapsedMs,
          switchCooldownMs: down(g.switchCooldownMs),
          breakRemainingMs: down(g.breakRemainingMs),
          distractionRemainingMs: down(g.distractionRemainingMs),
          notifications:
            g.elapsedMs < 7000 && elapsedMs >= 7000 && !g.dndEnabled
              ? [fallbackEvent]
              : g.notifications,
        },
      };
    }
    case "SELECT_TASK":
      return {
        game: {
          ...g,
          activeTaskId: a.taskId,
          switchCooldownMs: 1500,
          tasks: g.tasks.map((t) => ({
            ...t,
            status:
              t.id === a.taskId
                ? "active"
                : t.status === "active"
                  ? "suspended"
                  : t.status,
          })),
        },
      };
    case "CLOSE_TASK":
    case "SUSPEND_TASK":
    case "CLEAR_MEMORY":
      return {
        game: {
          ...g,
          activeTaskId:
            a.type !== "CLEAR_MEMORY" && g.activeTaskId === a.taskId
              ? null
              : g.activeTaskId,
          tasks: g.tasks.map((t) =>
            (
              a.type === "CLEAR_MEMORY"
                ? t.status === "suspended"
                : t.id === a.taskId
            )
              ? {
                  ...t,
                  status: a.type === "SUSPEND_TASK" ? "suspended" : "pending",
                }
              : t,
          ),
        },
      };
    case "TOGGLE_DND":
      return { game: { ...g, dndEnabled: !g.dndEnabled } };
    case "TAKE_BREAK":
      return { game: { ...g, breakRemainingMs: 5000 } };
    case "RESPOND_EVENT":
      return {
        game: {
          ...g,
          notifications: g.notifications.filter((n) => n.id !== a.eventId),
          distractionRemainingMs:
            a.response === "open" ? 3000 : g.distractionRemainingMs,
        },
      };
    default:
      return { game: gameReducer(g, a) };
  }
}
export function sampleResults() {
  const { game } = previewStore.getState();
  previewStore.setState({
    game: {
      ...game,
      phase: "won",
      score: 560,
      elapsedMs: 180000,
      stats: {
        ...game.stats,
        completedTasks: 5,
        failedTasks: 1,
        peakRamUsage: 88,
        contextSwitches: 7,
        focusedTimeMs: 127000,
        distractedTimeMs: 22000,
        switchingTimeMs: 11000,
        breakTimeMs: 20000,
        shownEvents: { ...game.stats.shownEvents, social: 4 },
        openedEvents: { ...game.stats.openedEvents, social: 2 },
        ignoredEvents: { ...game.stats.ignoredEvents, social: 2 },
      },
    },
  });
}
