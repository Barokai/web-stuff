export type Gesture = "swipe-left" | "swipe-right" | "tap" | null;

export interface Point {
  x: number;
  y: number;
  t: number;
}

const MIN_SWIPE_DISTANCE = 50;
const MAX_SWIPE_DURATION = 600;
const MAX_TAP_DISTANCE = 10;

/** Classifies a touch from start to end as a horizontal swipe, a tap, or nothing. */
export function classifyGesture(start: Point, end: Point): Gesture {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const duration = end.t - start.t;
  if (Math.hypot(dx, dy) <= MAX_TAP_DISTANCE) return "tap";
  if (duration > MAX_SWIPE_DURATION) return null;
  if (Math.abs(dx) < MIN_SWIPE_DISTANCE || Math.abs(dx) < Math.abs(dy) * 1.5) return null;
  return dx < 0 ? "swipe-left" : "swipe-right";
}

/** Whether two taps (timestamps in ms) count as a double tap. */
export function isDoubleTap(previous: number | null, now: number, maxGap = 350): boolean {
  return previous !== null && now - previous <= maxGap;
}

/** Returns the item next to `current` in `items`, wrapping around. */
export function cycle<T>(items: readonly T[], current: T, direction: 1 | -1): T {
  const index = items.indexOf(current);
  const start = index === -1 ? 0 : index;
  return items[(start + direction + items.length) % items.length];
}
