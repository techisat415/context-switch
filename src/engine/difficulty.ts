export function difficultyFor(elapsedMs: number): number {
  return Math.min(5, 1 + Math.floor(elapsedMs / 36000));
}
