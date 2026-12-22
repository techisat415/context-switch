import { MAX_RESOURCE } from "../shared/constants";
import type { Resources, Task } from "../shared/types";
import { BALANCE } from "./balance";

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function memoryMultiplier(ram: number): number {
  if (ram <= BALANCE.ramThreshold) {
    return 1;
  }

  return Math.max(0.2, 1 - (0.8 * (ram - BALANCE.ramThreshold)) / 30);
}

export function efficiency(resources: Resources): number {
  return (
    (resources.energy / MAX_RESOURCE) *
    (resources.focus / MAX_RESOURCE) *
    memoryMultiplier(resources.ramUsed)
  );
}

export function ramUsedFor(tasks: readonly Task[]): number {
  const ramUsed = tasks.reduce(
    (total, task) =>
      task.status === "active" || task.status === "suspended"
        ? total + task.ramCost
        : total,
    0,
  );

  return Math.min(MAX_RESOURCE, ramUsed);
}
