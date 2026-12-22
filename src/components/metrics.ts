import type { GameState, Task, GameStats } from "../shared/types";
export const loaded = (t: Task) =>
  t.status === "active" || t.status === "suspended";
export const pressure = (ram: number) =>
  ram > 85 ? "critical" : ram >= 70 ? "warning" : "normal";
export function projection(t: Task, ram: number) {
  const extra = t.status === "pending" ? t.ramCost : 0;
  return { extra, total: ram + extra, confirm: extra > 0 && ram + extra > 85 };
}
export function canWork(g: GameState, id: string) {
  return (
    g.phase === "running" &&
    g.activeTaskId === id &&
    g.tasks.some((t) => t.id === id && t.status === "active") &&
    !g.breakRemainingMs &&
    !g.switchCooldownMs &&
    !g.distractionRemainingMs
  );
}
export function distribution(s: GameStats, elapsed: number) {
  const parts: [string, number, string][] = [
    ["Focused", s.focusedTimeMs, "var(--sage)"],
    ["Distracted", s.distractedTimeMs, "var(--warning)"],
    ["Restoring", s.switchingTimeMs, "var(--blue)"],
    ["Break", s.breakTimeMs, "var(--lav-text)"],
  ];
  const idle = elapsed - parts.reduce((sum, [, n]) => sum + n, 0);
  if (idle < 0) return [];
  if (idle) parts.push(["Idle", idle, "var(--text-secondary)"]);
  return parts.map(([label, ms, color]) => ({
    label,
    ms,
    color,
    percent: elapsed ? (100 * ms) / elapsed : 0,
  }));
}
