/** Clamps a number into [min, max] (inclusive). Used by overlay positioning and tests. */
export function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}
