import type { Entrance } from '../../../contracts/stations';
import type { Geo } from '../kit/geo';

/** The hole a stair needs: a rectangle in world metres, `t` along the mouth and `n` out of it. */
export interface Well { x: number; z: number; tx: number; tz: number; wide: number; deep: number; /** How far it leans along the mouth for each metre in. */ lean: number; y: number }
export function wellOf(e: Entrance, y: number): Well { const dx = e.b[0] - e.a[0], dz = e.b[1] - e.a[1], wide = Math.hypot(dx, dz) || 1; return { x: e.a[0], z: e.a[1], tx: dx / wide, tz: dz / wide, wide, deep: e.deep, lean: (e.skew ?? 0) / Math.max(.5, e.deep), y }; }

type Corner = { u: number; v: number; i: number };
/**
 * Cuts the wells out of the ground, so that one looks down a real flight of steps. Every triangle that reaches into one is split along its four sides and only
 * what lies outside stays. Ground more than two metres above or below, such as a bridge overhead, is left alone.
 */
export function carve(g: Geo, wells: readonly Well[], ox: number, oz: number): void {
  if (!wells.length) return; g.push(); g.m.set([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]);
  const between = (a: Corner, b: Corner, t: number): Corner => {
    const p = g.pos, i = a.i * 3, j = b.i * 3, L = (k: number): number => p[i + k]! + (p[j + k]! - p[i + k]!) * t, n = g.v(L(0), L(1), L(2), 0, 1, 0, g.uvs[a.i * 2]! + (g.uvs[b.i * 2]! - g.uvs[a.i * 2]!) * t, g.uvs[a.i * 2 + 1]! + (g.uvs[b.i * 2 + 1]! - g.uvs[a.i * 2 + 1]!) * t);
    for (let k = 0; k < 4; k++) { g.nrm[n * 4 + k] = g.nrm[a.i * 4 + k]!; g.col[n * 4 + k] = Math.round(g.col[a.i * 4 + k]! + (g.col[b.i * 4 + k]! - g.col[a.i * 4 + k]!) * t); g.mt[n * 4 + k] = g.mt[a.i * 4 + k]!; g.ext[n * 4 + k] = g.ext[a.i * 4 + k]!; } for (let k = 0; k < 2; k++) g.slt[n * 2 + k] = g.slt[a.i * 2 + k]!; return { u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t, i: n };
  };
  for (const w of wells) {
    const all = g.ni, keep: number[] = [], sides: ((c: Corner) => number)[] = [(c) => -c.u, (c) => c.u - w.wide, (c) => -c.v, (c) => c.v - w.deep], X = w.x - ox, Z = w.z - oz;
    for (let k = 0; k < all; k += 3) {
      const c = [0, 1, 2].map((q): Corner => { const i = g.idx[k + q]!, x = g.pos[i * 3]! - X, z = g.pos[i * 3 + 2]! - Z; const v = x * w.tz - z * w.tx; return { u: x * w.tx + z * w.tz - v * w.lean, v, i }; }); /* v grows into the station: the way in is (tz, -tx) */
      if (c.every((q) => Math.abs(g.pos[q.i * 3 + 1]! - w.y) > 2) || sides.some((s) => c.every((q) => s(q) >= -1e-4))) { keep.push(g.idx[k]!, g.idx[k + 1]!, g.idx[k + 2]!); continue; }
      let rest = c; for (const s of sides) {
        if (rest.length < 3) break; const out: Corner[] = [], in_: Corner[] = [];
        rest.forEach((a, i) => { const b = rest[(i + 1) % rest.length]!, da = s(a), db = s(b); (da > 0 ? out : in_).push(a); if (da > 0 !== db > 0) { const m = between(a, b, da / (da - db)); out.push(m); in_.push(m); } });
        for (let i = 1; i + 1 < out.length; i++) keep.push(out[0]!.i, out[i]!.i, out[i + 1]!.i); rest = in_;
      }
    }
    g.ni = 0; for (let k = 0; k < keep.length; k += 3) g.tri(keep[k]!, keep[k + 1]!, keep[k + 2]!);
  }
  g.pop();
}
