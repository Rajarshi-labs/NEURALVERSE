/**
 * Frame-rate-independent exponential damping for responsive camera motion.
 * A larger speed follows the target faster; a clamped delta prevents jumps.
 */
export function dampScalar(
  current: number,
  target: number,
  deltaSeconds: number,
  speed = 9,
): number {
  if (![current, target, deltaSeconds, speed].every(Number.isFinite) || speed < 0) {
    return current;
  }
  const delta = Math.max(0, Math.min(deltaSeconds, 0.1));
  const blend = 1 - Math.exp(-speed * delta);
  return current + (target - current) * blend;
}
