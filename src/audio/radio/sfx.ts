/** Every sound on the radio that is not music or talk, made from arithmetic: nothing to download and nothing to credit. Mono samples, roughly -1 to 1. */
import { createRng, type Rng } from '../../sim/rng';
import type { SoundName } from './format';

type Buf = Float32Array<ArrayBuffer>;
const TAU = Math.PI * 2;
const make = (seconds: number, sr: number): Buf => new Float32Array(Math.round(seconds * sr));

/** Second-order filter over a whole buffer, in place. */
export function filter(x: Buf, sr: number, type: 'low' | 'high' | 'band', hz: number, q = 0.707): Buf {
  const w = (TAU * Math.min(hz, sr * 0.45)) / sr, a = Math.sin(w) / (2 * q), c = Math.cos(w), n = 1 + a;
  const b0 = (type === 'band' ? a : type === 'low' ? (1 - c) / 2 : (1 + c) / 2) / n, b1 = (type === 'band' ? 0 : type === 'low' ? 1 - c : -(1 + c)) / n, b2 = type === 'band' ? -b0 : b0, a1 = (-2 * c) / n, a2 = (1 - a) / n;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; }
  return x;
}
const noise = (x: Buf, r: Rng, gain = 1): Buf => { for (let i = 0; i < x.length; i++) x[i] = (r() * 2 - 1) * gain; return x; };
const add = (to: Buf, from: Buf, at: number, gain = 1): void => { for (let i = 0, j = Math.round(at); i < from.length && j < to.length; i++, j++) if (j >= 0) to[j] += from[i] * gain; };
/** Folds the last `fade` seconds back over the start, so the buffer loops without a join. */
export function loopable(x: Buf, sr: number, fade: number): Buf {
  const f = Math.round(fade * sr), n = x.length - f, out = x.slice(0, n) as Buf;
  for (let i = 0; i < f; i++) { const t = (i / f) * (Math.PI / 2); out[i] = x[i] * Math.sin(t) + x[n + i] * Math.cos(t); }
  return out;
}
const level = (x: Buf, peak: number): Buf => { let m = 1e-9; for (const v of x) m = Math.max(m, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] *= peak / m; return x; };
/** A struck thing: a few decaying partials. */
function strike(sr: number, partials: readonly [hz: number, gain: number, decay: number][], seconds: number): Buf {
  const x = make(seconds, sr);
  for (const [hz, g, d] of partials) for (let i = 0; i < x.length; i++) { const t = i / sr; x[i] += g * Math.sin(TAU * hz * t) * Math.exp(-t / d); }
  for (let i = 0, a = Math.min(x.length, Math.round(sr * 0.0015)); i < a; i++) x[i] *= i / a;
  return x;
}
/** A tone with soft edges. */
function tone(sr: number, hz: number, seconds: number, gain: number): Buf {
  const x = make(seconds, sr), e = sr * 0.006;
  for (let i = 0; i < x.length; i++) x[i] = gain * Math.sin((TAU * hz * i) / sr) * Math.min(1, i / e, (x.length - i) / e);
  return x;
}

/** What is between the stations: FM hiss, which is brighter than plain noise, with spits in it. Loops. */
export function hiss(sr: number, seed = 1): Buf {
  const r = createRng(seed), x = noise(make(3.4, sr), r, 0.5), low = filter(x.slice() as Buf, sr, 'low', 1800, 0.5);
  for (let i = 0; i < x.length; i++) x[i] = x[i] - low[i] * 0.62;
  for (let k = 0; k < 26; k++) { const s = noise(make(r.range(0.002, 0.016), sr), r, r.range(0.5, 1.2)); for (let i = 0; i < s.length; i++) s[i] *= 1 - i / s.length; add(x, s, r() * x.length); }
  return level(loopable(filter(x, sr, 'low', 11000), sr, 0.4), 0.7);
}
/** Turning the dial: a whistle swooping through nothing as each carrier goes by, and a bark of something you will never hear the rest of. */
export function sweep(sr: number, seed: number): Buf {
  const r = createRng(seed), n = 0.62, x = make(n, sr);
  for (let k = 0; k < 2 + r.int(0, 1); k++) {
    const at = r.range(0.08, n - 0.16), rate = r.range(16000, 34000) * (r.chance(0.5) ? 1 : -1), width = r.range(0.05, 0.1); let ph = 0;
    for (let i = 0; i < x.length; i++) { const t = i / sr - at, hz = Math.min(5200, Math.abs(t * rate) + 40); ph += (TAU * hz) / sr; x[i] += 0.3 * Math.sin(ph) * Math.exp(-((t / width) ** 2)); }
    // A syllable or two of somebody, squeezed through the edge of the filter.
    const v = make(0.09, sr), f0 = r.range(95, 210), f1 = r.range(500, 900), f2 = r.range(1200, 2300);
    for (let i = 0; i < v.length; i++) { const t = i / sr, p = (t * f0 * (1 + 0.6 * t)) % 1; v[i] = (p < 0.25 ? 1 - p * 4 : 0) * Math.sin((Math.PI * i) / v.length); }
    const a = filter(v.slice() as Buf, sr, 'band', f1, 5), b = filter(v, sr, 'band', f2, 7); add(x, a, (at + 0.03) * sr, 1.6); add(x, b, (at + 0.03) * sr, 1.2);
  }
  return level(x, 0.5);
}
/** Lightning, which a radio hears at the flash, before the thunder gets here. `near` 0 to 1. */
export function crackle(sr: number, near: number, seed: number): Buf {
  const r = createRng(seed), x = make(0.25 + 0.55 * near, sr), n = 5 + Math.round(26 * near);
  for (let k = 0; k < n; k++) { const s = noise(make(r.range(0.001, 0.02), sr), r, r.range(0.3, 1)); for (let i = 0; i < s.length; i++) s[i] *= (1 - i / s.length) ** 2; add(x, s, r() ** 1.7 * x.length * 0.9); }
  return level(filter(x, sr, 'high', 250), 0.25 + 0.6 * near);
}
/** Under Trig Lane stairs: the city a long way off, water patting at stones, and a gull with an opinion. Two seeds make it stereo. Loops. */
export function river(sr: number, seed: number): Buf {
  const r = createRng(seed), seconds = 17, x = noise(make(seconds, sr), r, 1);
  filter(x, sr, 'low', 170, 0.6); filter(x, sr, 'low', 260, 0.6); for (let i = 0; i < x.length; i++) x[i] *= 0.9;
  const water = noise(make(seconds, sr), r, 1), body = filter(water.slice() as Buf, sr, 'band', 620, 0.8), wash = filter(water, sr, 'band', 2100, 0.6), swell = make(seconds, sr);
  for (let t = r.range(0, 1); t < seconds; t += r.range(1.5, 3.4)) { const rise = r.range(0.25, 0.6), fall = r.range(0.7, 1.5), g = r.range(0.45, 1); for (let i = Math.max(0, Math.round((t - rise) * sr)), end = Math.min(x.length, (t + fall * 3) * sr); i < end; i++) { const d = i / sr - t; swell[i] += g * (d < 0 ? (1 + d / rise) ** 2 : Math.exp(-d / fall)); } }
  for (let i = 0; i < x.length; i++) x[i] += body[i] * (0.03 + 0.3 * swell[i]) + wash[i] * (0.012 + 0.11 * swell[i] ** 1.4);
  for (let k = 0; k < 90; k++) { const hz = r.range(420, 1500), b = make(r.range(0.02, 0.07), sr), at = Math.floor(r() * (x.length - b.length)); let ph = 0; for (let i = 0; i < b.length; i++) { const u = i / b.length; ph += (TAU * hz * (1 + 0.8 * u)) / sr; b[i] = Math.sin(ph) * Math.sin(Math.PI * u) ** 2; } add(x, b, at, 0.05 * (0.15 + swell[at])); }
  if (seed % 2) for (const at of [4.1, 4.75, 5.3, 12.6]) {
    const g = make(0.42, sr); let ph = 0;
    for (let i = 0; i < g.length; i++) { const u = i / g.length; ph += (TAU * (980 + 900 * Math.sin(Math.PI * Math.min(1, u * 1.5)) - 260 * u)) / sr; g[i] = (Math.sin(ph) + 0.6 * Math.sin(2 * ph) + 0.35 * Math.sin(3 * ph)) * Math.sin(Math.PI * u) ** 0.7; }
    add(x, filter(g, sr, 'low', 2600), at * sr, 0.016); add(x, g, (at + 0.13) * sr, 0.005);
  }
  return level(loopable(x, sr, 2), 0.5);
}

const MAKERS: Record<Exclude<SoundName, 'rewind' | 'brownout'>, (sr: number, r: Rng) => Buf> = {
  beep: (sr) => tone(sr, 1000, 0.42, 0.4),
  // The receiver going down, then the engaged tone everyone in Britain knows: 400 Hz, three eighths on, three eighths off.
  'line-drop': (sr, r) => { const x = make(1.7, sr); add(x, noise(make(0.012, sr), r, 0.7), 0); add(x, strike(sr, [[210, 0.5, 0.02], [900, 0.2, 0.01]], 0.1), 0.02 * sr); for (const at of [0.3, 1.05]) add(x, tone(sr, 400, 0.375, 0.2), at * sr); return x; },
  splash: (sr, r) => {
    const x = noise(make(1.5, sr), r, 1), low = filter(x.slice() as Buf, sr, 'band', 700, 0.7);
    for (let i = 0; i < x.length; i++) { const t = i / sr, e = Math.min(1, t / 0.02) * Math.exp(-t / 0.16) + 0.5 * Math.min(1, Math.max(0, t - 0.55) / 0.03) * Math.exp(-Math.max(0, t - 0.55) / 0.2); x[i] = (x[i] * 0.35 + low[i]) * e; }
    for (let k = 0; k < 34; k++) { const b = make(0.05, sr), hz = r.range(350, 1300); let ph = 0; for (let i = 0; i < b.length; i++) { const u = i / b.length; ph += (TAU * hz * (1 + u)) / sr; b[i] = Math.sin(ph) * Math.sin(Math.PI * u); } add(x, b, (0.1 + r() ** 0.8 * 1.2) * sr, 0.13); }
    return level(x, 0.55);
  },
  door: (sr, r) => { const x = make(1.1, sr); add(x, strike(sr, [[1900, 0.25, 0.012], [3100, 0.15, 0.008]], 0.08), 0); add(x, strike(sr, [[82, 0.9, 0.09], [131, 0.5, 0.07], [260, 0.25, 0.04]], 0.6), 0.42 * sr); const n = filter(noise(make(0.12, sr), r, 0.5), sr, 'low', 900); for (let i = 0; i < n.length; i++) n[i] *= Math.exp(-i / sr / 0.03); add(x, n, 0.42 * sr); add(x, strike(sr, [[2300, 0.2, 0.01]], 0.05), 0.5 * sr); return level(x, 0.6); },
  // An official knock: three, evenly spaced.
  knock: (sr, r) => { const x = make(1.5, sr); for (const at of [0.05, 0.4, 0.75]) { const g = r.range(0.85, 1); add(x, strike(sr, [[165, 0.9 * g, 0.035], [310, 0.5 * g, 0.025], [620, 0.22 * g, 0.014], [1400, 0.1 * g, 0.006]], 0.3), at * sr); } return level(x, 0.65); },
  // Three trumpets on one can of gas, slightly out with each other. Bap bap baaaaap.
  airhorn: (sr, r) => {
    const x = make(1.7, sr), notes: [number, number][] = [[0, 0.1], [0.16, 0.1], [0.32, 1.15]];
    for (const [at, len] of notes) for (const hz of [466, 587, 698, 703]) {
      const n = make(len + 0.05, sr); let ph = r();
      for (let i = 0; i < n.length; i++) { const t = i / sr, f = hz * (1 - 0.07 * Math.exp(-t / 0.018)) * (t > len ? 1 - (t - len) * 3 : 1); ph += f / sr; const e = Math.min(1, t / 0.006) * (t > len ? Math.max(0, 1 - (t - len) / 0.05) : 1); n[i] = Math.tanh(2.6 * (2 * (ph % 1) - 1 + 0.4 * Math.sin(TAU * ph))) * e; }
      add(x, n, at * sr, 0.25);
    }
    filter(x, sr, 'high', 380); filter(x, sr, 'low', 6500);
    const wet = x.slice() as Buf; for (const [d, g] of [[0.11, 0.24], [0.23, 0.15], [0.37, 0.09]]) add(wet, x, d * sr, g);
    return level(wet, 0.6);
  },
  // Broken plates and clay pipes, turned over by a small wave: hundreds of tiny bright clicks that come and go together.
  shingle: (sr, r) => {
    const x = make(4.6, sr), waves = [0.7, 2.7];
    for (let k = 0; k < 720; k++) { const w = waves[k % 2], t = w + Math.abs(r.normal()) * 0.55 - 0.12, hz = r.range(1500, 6200), g = r() ** 2; if (t < 0 || t > 4.4) continue; add(x, strike(sr, [[hz, 0.5 * g, r.range(0.002, 0.012)], [hz * r.range(1.4, 1.9), 0.25 * g, 0.004]], 0.05), t * sr, Math.exp(-Math.max(0, t - w) / 0.7)); }
    const wash = filter(noise(make(4.6, sr), r, 1), sr, 'band', 1300, 0.5); for (let i = 0; i < wash.length; i++) { const t = i / sr; wash[i] *= waves.reduce((s, w) => s + (t < w ? Math.exp(-(((t - w) / 0.35) ** 2)) : Math.exp(-(t - w) / 0.6)), 0) * 0.22; } add(x, wash, 0);
    for (let i = 0; i < x.length; i++) x[i] *= Math.min(1, (x.length - i) / (sr * 0.5), i / (sr * 0.1));
    return level(x, 0.5);
  },
};
export type MadeSound = keyof typeof MAKERS;
export const isMade = (s: SoundName): s is MadeSound => s in MAKERS;
export const makeSound = (s: MadeSound, sr: number): Buf => MAKERS[s](sr, createRng(s.length * 7919));
/** Seconds each sound holds the floor before anybody speaks again. */
export const HOLD: Record<SoundName, number> = { beep: 0.7, 'line-drop': 1.5, splash: 0.9, door: 0.9, knock: 1.3, airhorn: 1.3, rewind: 1.5, brownout: 1.2, shingle: 2.4 };
