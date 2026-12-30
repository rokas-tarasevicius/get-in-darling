import type { Geo } from '../kit/geo';
import type { RGB } from '../kit/mats';
import type { PropLib } from '../kit/prop';
import { hash } from '../kit/rng';
import { eros } from './furniture-b-heroes';
import { lerp, PI, spline, type Lod, type V3 } from './furniture-b-kit';

/** One-offs round Piccadilly Circus and Regent Street. */

/** The memorial as it is at night: lamps on the steps wash the bronze and pick out the archer. */
function litEros(g: Geo, lod: Lod): void {
  const i0 = g.nv; eros(g, lod); for (let i = i0; i < g.nv; i++) { const y = g.pos[i * 3 + 1], ny = g.nrm[i * 4 + 1] / 127, up = y > 7.98, k = up ? 1 : y > .52 ? 1 - .03 * (y - .5) : 0; g.ext[i * 4] = Math.round(255 * k * (ny > .6 ? .5 : ny < -.3 ? 1 : .88)); const q = up ? 1.36 : y > .52 ? 1.25 : 1; for (let c = 0; c < 3; c++) g.col[i * 4 + c] = Math.min(255, g.col[i * 4 + c] * q); }
  if (lod < 2) for (let k = 0; k < 8; k++) { g.push().rotY((k + .5) / 8 * PI * 2).move(0, .51, 3.35); g.mat('iron-black').box(-.16, 0, -.1, .16, .14, .1); g.emit([1, .82, .58], 10, 'night').push().rotY(PI).move(0, .13, -.02).rotX(-.7); g.rect(-.13, -.05, .13, .05, .06); g.pop().pop(); }
}

/** The date, on the main thread only: workers build the mesh and never ask, so they do not pull in three.js. */
let month = (): number => 6; if (typeof document !== 'undefined') void import('../../core/shared').then(({ U }) => { month = () => U.uMonth.value; });
/** Draw distances that are nought except from November to Twelfth Night, so nothing hangs over Regent Street in June. */
const xmasFar = (a: number, b: number, c: number): readonly [number, number, number] => Object.defineProperty([a, b, c] as [number, number, number], 2, { get: () => (month() >= 11 || month() < 1.17 ? c : 0), enumerable: true });
const lights = (g: Geo, c: RGB, power: number): Geo => g.emit(c, power, 'night');
/** Regent Street's Christmas spirit: an angel drawn in strung lights, wings 15 m across, hung on wires between the fronts. Origin on the road under its middle, seen from both sides. */
function angel(g: Geo, lod: Lod): void {
  const white: RGB = [1, .92, .78], gold: RGB = [1, .8, .5], step = lod === 0 ? .2 : lod === 1 ? .9 : 1.7;
  // a string of bulbs close by, a thin ribbon of light farther off
  const string = (pts: readonly V3[], c: RGB, p: number, seed: number): void => {
    const q = spline(pts, lod === 0 ? 8 : lod === 1 ? 3 : 2) as unknown as V3[], L = [0]; for (let i = 1; i < q.length; i++) L.push(L[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1], q[i][2] - q[i - 1][2])); const T = L[L.length - 1], n = Math.max(2, Math.round(T / step));
    const at = (s: number): V3 => { let i = 0; while (i < q.length - 2 && s > L[i + 1]) i++; const t = (s - L[i]) / ((L[i + 1] - L[i]) || 1); return [lerp(q[i][0], q[i + 1][0], t), lerp(q[i][1], q[i + 1][1], t), lerp(q[i][2], q[i + 1][2], t)]; };
    if (lod === 0) { for (let i = 0; i <= n; i++) { const [x, y, z] = at((T * i) / n), r = .03 + .015 * hash(i, seed); lights(g, c, p * (1.4 + 1.6 * hash(seed, i))); const id = [[r, 0, 0], [0, 0, -r], [-r, 0, 0], [0, 0, r]].map(([a, , e]) => g.v(x + a, y, z + e, a, 0, e, 0, 0)), t = g.v(x, y + r * 1.4, z, 0, 1, 0, 0, 0), d = g.v(x, y - r * 1.4, z, 0, -1, 0, 0, 0); for (let k = 0; k < 4; k++) { g.tri(id[k], id[(k + 1) % 4], t); g.tri(id[(k + 1) % 4], id[k], d); } } return; }
    const w = lod === 1 ? .032 : .07; lights(g, c, p * (lod === 1 ? .55 : .45)); for (const s of [1, -1]) { let a = -1, b = -1; for (let i = 0; i <= n; i++) { const v = at((T * i) / n), u = at(Math.min(T, (T * i) / n + .1)), o = at(Math.max(0, (T * i) / n - .1)), dx = u[0] - o[0], dy = u[1] - o[1], l = Math.hypot(dx, dy) || 1, P = g.v(v[0] - dy / l * w, v[1] + dx / l * w, v[2], 0, 0, s, 0, 0), Q = g.v(v[0] + dy / l * w, v[1] - dx / l * w, v[2], 0, 0, s, 0, 0); if (i) { if (s > 0) { g.tri(a, b, Q); g.tri(a, Q, P); } else { g.tri(a, Q, b); g.tri(a, P, Q); } } a = P; b = Q; } }
  };
  // each wing hangs from its leading edge like a bird's: short feathers near the shoulder, long ones out at the tip, two rows of coverts across them
  const Y = 12.3, F = lod === 2 ? 8 : 17, edge = spline([[.3, .25, 0], [1.5, 1.75, .1], [3.5, 2.65, .15], [5.6, 2.45, 0], [7.2, 1.35, -.25]], 6), on = (u: number): number[] => edge[Math.round(u * (edge.length - 1))];
  const feather = (u: number, t: number): V3 => { const p = on(u), a = lerp(-1.5, -.42, u ** 1.15), len = 2 + 1.55 * Math.sin(PI * (.12 + .6 * u)), bow = .5 * (1 - t) * t * len; return [p[0] + Math.cos(a) * len * t + bow * .8, p[1] + Math.sin(a) * len * t + bow * .35, p[2] - .3 * t]; };
  for (const s of [-1, 1]) {
    const put = (p: V3): V3 => [s * p[0], Y + p[1], p[2]]; string(edge.filter((_, i) => i % 3 === 0).map((p) => put(p as unknown as V3)), white, 12, 60);
    for (let i = 0; i < F; i++) string([.04, .35, .7, 1].map((t) => put(feather(i / (F - 1), t))), white, 8, i + (s > 0 ? 40 : 0));
    if (lod < 2) for (const t of [.3, .62]) string(Array.from({ length: 9 }, (_, i) => put(feather(i / 8, t + (i % 2) * .05))), white, 7, 80);
    string([[s * .28, Y + .35, .05], [s * .75, Y - .25, .35], [s * .5, Y - .55, .75], [s * .12, Y - .35, .95]], white, 8, 90);
  }
  const R = lod === 2 ? 4 : 9; for (let i = 0; i < R; i++) { const u = (i / (R - 1)) * 2 - 1; string([[u * .26, Y + .45, .1], [u * .34, Y - .7, .15], [u * .85, Y - 2.2, .1], [u * 1.55 + .12 * Math.sin(i * 2.1), Y - 3.9 - .25 * Math.cos(u * 3), -.15]], white, 8, 100 + i); }
  const ring = (r: number, y: number, tilt: number, c: RGB, p: number): void => string(Array.from({ length: 13 }, (_, i): V3 => [Math.sin(i / 12 * PI * 2) * r, y + Math.cos(i / 12 * PI * 2) * r * (tilt ? .32 : 1), Math.cos(i / 12 * PI * 2) * r * tilt]), c, p, 130); ring(.3, Y + 1.05, 0, white, 10); ring(.52, Y + 1.62, .9, gold, 12);
  if (lod < 2) { g.mat('iron-black', { tint: [.05, .05, .055] }); for (const [y, d] of [[Y + 3.4, .5], [Y - .9, .35]]) g.tube(Array.from({ length: 9 }, (_, i): V3 => { const u = i / 4 - 1; return [u * 13, y - d * (1 - u * u), -.3]; }), .011, 3); }
}

export const PROPS: PropLib = {
  'eros-lit': { variants: 1, far: [45, 150, 1200], build: litEros },
  'xmas-angel': { variants: 1, far: xmasFar(46, 130, 700), build: angel, noShadow: true },
};
