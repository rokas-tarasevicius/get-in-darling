import type { WeatherState } from '../../contracts';
import { gripAt, type Grip } from '../vehicle/grip';
import { CAB } from '../vehicle/spec';
import { NORMAL_LOCK } from '../vehicle/steering';
import { STEP, type Path } from './path';
import { bendOf, shiftAt, type Shift } from './control';

const MPH = 0.44704, G = 9.81;
/** Value at `h` on a line through three points at hurry 0, 0.5 and 1. */
const at = (h: number, a: number, b: number, c: number): number => (h < 0.5 ? a + (b - a) * h * 2 : b + (c - b) * (h - 0.5) * 2);

/** Everything about a driver that depends on how much of a hurry they are in. Speeds in m/s, accelerations in m/s2. */
export interface Style {
  hurry: number; /** Bends, in g, and the share of the road's grip that may be used. */ lat: number; share: number; brake: number; accel: number; jerk: number; /** Seconds and metres to the vehicle in front. */ headway: number; gap: number;
  /** Speed for a posted limit. */ limit(mph: number): number; /** Speed over traffic calming. */ hump: Record<'hump' | 'table' | 'cushion', number>; /** Seconds of clear road wanted before pulling out in front of someone. */ margin: number; /** Seconds before the last moments of a stop get gentle. */ soft: number;
}
export const styleOf = (hurry: number): Style => {
  const h = Math.max(0, Math.min(1, hurry));
  return {
    hurry: h, lat: at(h, 0.22, 0.45, 0.85), share: at(h, 0.5, 0.65, 0.85), brake: at(h, 1.6, 2.8, 7), accel: at(h, 1.1, 2.4, 7), jerk: at(h, 1.3, 5, 45), headway: at(h, 2, 1.3, 0.8), gap: at(h, 2.6, 2, 1.6),
    limit: (mph) => (h <= 0.5 ? mph * MPH * (0.96 + 0.24 * h) : mph * MPH * 1.08 + (h - 0.5) ** 2 * 120), hump: { hump: at(h, 4, 6.5, 12), table: at(h, 4.5, 7, 13), cushion: at(h, 4.5, 7, 13) },
    margin: at(h, 1.6, 1, 0.6), soft: at(h, 0.8, 0.5, 0.25),
  };
};

/** Sideways acceleration to allow in a bend: less where the wheels are near full lock, because the front tyres need angle to spare. */
const sideways = (bend: number, limit: number, mu: number): number => { const a = Math.atan(CAB.wheelbase * bend); return Math.max(0.6, Math.min(limit * Math.cos(a), (0.96 * NORMAL_LOCK - a) * 85 * mu)); };

/**
 * How hard to plan on braking, m/s2. Lifting off already brakes the back wheels, so on a slippery road they lock with little on the pedal; and
 * standing water floats the tyres at speed.
 */
export const braking = (style: Style, mu: number, puddles: number): number => Math.max(0.9, Math.min(style.brake * mu, (0.76 * mu - 0.1) * G)) * (1 - 0.3 * puddles * style.hurry);

/** Hardest we would brake for a light that has just changed, m/s2. */
export const firmly = (style: Style, mu: number): number => Math.max(1, Math.min(2 + 0.5 * style.brake, 0.9 * (0.8 * mu - 0.1) * G));

const under: Grip = { mu: 1, drag: 0, rough: 0, water: 0 };
const SPAN = 400;
/** The fastest sensible speed at each point of the road ahead: braking for a bend starts before the bend. */
export class SpeedPlan {
  private readonly v = new Float64Array(SPAN); private from = 0; private n = 0;
  /**
   * Looks `metres` ahead of `s`. `cap` is the speed allowed at each point before bends are considered and `ground` what the road is made of
   * there: wet paint and cobbles are far worse than wet tarmac. `mu` is the grip of ordinary road, `tyres` how much better than stock ours are, and `brake` how hard we like to slow down.
   */
  update(path: Path, cap: Float64Array, ground: Uint8Array, weather: WeatherState, s: number, metres: number, style: Style, mu: number, tyres: number, brake: number, shift: Shift): void {
    const { v } = this, i0 = Math.max(0, Math.floor(s / STEP) - 1), n = (this.n = Math.min(SPAN, path.n - i0, Math.ceil(metres / STEP) + 2)), most = 0.9 * mu * G; this.from = i0; let grip = mu;
    for (let j = n - 1; j >= 0; j--) {
      const i = i0 + j, bend = Math.abs(path.k[i] / Math.max(0.5, 1 - path.k[i] * shiftAt(shift, i * STEP)) + bendOf(shift, i * STEP)); let u = cap[i];
      if (bend > 0.004) { grip = Math.min(grip + 0.02, mu, bend > 0.012 ? gripAt(ground[i], weather, path.x[i], path.z[i], under).mu * tyres : mu); u = Math.min(u, Math.sqrt(sideways(bend, Math.min(style.lat, style.share * grip * (0.72 + 0.28 * grip)) * G, grip) / bend)); } else grip = Math.min(mu, grip + 0.02);
      if (j < n - 1) { const next = v[j + 1], used = (next * next * bend) / most; u = Math.min(u, Math.sqrt(next * next + 2 * brake * Math.sqrt(Math.max(0.1, 1 - used * used)) * STEP)); }
      v[j] = u;
    }
  }
  /** Planned speed at `s`. */
  at(s: number): number { const f = Math.max(0, Math.min(this.n - 1.001, s / STEP - this.from)), j = f | 0; return this.n < 2 ? 0 : this.v[j] + (this.v[j + 1] - this.v[j]) * (f - j); }
  /** Seconds to get from `s` to `to` at the planned speeds, without going faster than now. */
  seconds(s: number, to: number, v: number): number { let t = 0; for (let q = s; q < to; q += 1) t += Math.min(1, to - q) / Math.max(1, Math.min(v, this.at(q))); return t; }
  /** How fast the plan slows or quickens per metre at `s`. */
  slope(s: number): number { const j = Math.max(0, Math.min(this.n - 2, Math.floor(s / STEP - this.from))); return this.n < 2 ? 0 : (this.v[j + 1] - this.v[j]) / STEP; }
}
