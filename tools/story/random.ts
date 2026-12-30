import type { RideScript } from '../../src/story/script';
import type { DriveAnswers } from '../../src/story/ink';

export const rng = (seed: number) => (): number => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Hails and hut scenes share a script between months. Sample each permitted month
 * in turn, keeping it constant from the first line to the last. */
export function monthFor(script: RideScript, run: number): number {
  const months = script.hail?.when.months ?? script.scene?.months;
  return months ? months.length ? months[run % months.length] : 1 + run % 12 : script.ride.month;
}

/** A drive where anything might be true, for reading a ride without a cab. */
export function randomAnswers(r: () => number, month: number): DriveAnswers {
  const b = (p: number) => () => r() < p, n = (max: number) => () => Math.floor(r() * max);
  return { did: b(0.5), times: n(8), took: b(0.5), called: n(12), gentle: b(0.5), day_shift: b(0.5), clock: n(1440), metres_left: n(2000), late: b(0.4), lost: b(0.3), stuck: b(0.3), stopped: b(0.3), smooth: b(0.5), rough: b(0.4), bumps: n(8), crashes: n(3), mph: n(45), raining: b(0.4), snowing: b(0.2), foggy: b(0.2), hot: b(0.2), dark: b(0.6), satnav: b(0.5), near: b(0.3), on_road: b(0.3), been_past: b(0.5), progress: n(101), time_for: b(0.6), minutes_left: n(6), beating_satnav: b(0.5), month: () => month, going_to: b(0.4), aboard: b(0.8), fare: () => 5 + Math.floor(r() * 25), winning: b(0.6) };
}
