import { CAB, TURNING_CIRCLE, lockFor } from './spec';

export const NORMAL_LOCK = lockFor(TURNING_CIRCLE.normal), SAVOY_LOCK = lockFor(TURNING_CIRCLE.savoy);
/** Extra angle the front tyres need, beyond pure geometry, to work at their best. */
const TYRE_ANGLE = 0.075;

/**
 * Front wheel angle that `steer` = 1 asks for at this speed (m/s): full lock when crawling, and as you go faster just enough for
 * the tyres to give all the grip they have, so holding a key down is a hard corner, not a spin. `mu` is the grip of the road, 1 on dry tarmac.
 */
export const steerLock = (speed: number, mu = 1): number => {
  const v2 = Math.max(1, speed * speed);
  return Math.min(NORMAL_LOCK, Math.atan((CAB.wheelbase * 9.6 * mu) / v2) + TYRE_ANGLE * mu * Math.min(1, v2 / 60));
};
/** The `steer` input that follows a bend of this curvature (1 / radius, right positive) at this speed. */
export const steerFor = (curvature: number, speed: number, mu = 1): number => {
  const bend = Math.atan(CAB.wheelbase * curvature) + (TYRE_ANGLE * curvature * speed * speed) / 9.6;
  return Math.max(-1, Math.min(1, bend / steerLock(speed, mu)));
};
