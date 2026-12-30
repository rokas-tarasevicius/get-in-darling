import { describe, expect, it } from 'vitest';
import { NO_INPUT, type RoadEdge, type Solid } from '../../src/contracts';
import { loadSimMap } from '../../src/map';
import { fileSource } from '../../src/map/node';
import { insideRing } from '../../src/sim/vehicle/collide';
import { createSimWorld } from '../../src/sim/world';
import { overlapping } from '../fixtures/proving';

const map = await loadSimMap(fileSource()), g = map.graph, fence = map.playable.flatMap((q) => [q.x, q.z]);
const inFence = g.lanes.map(({ pts: p }) => insideRing(fence, p[0], p[2]) && insideRing(fence, p[p.length - 3], p[p.length - 1]));
const nameOf = (e: RoadEdge): string => `${g.names[e.name] || e.cls} (edge ${e.id})`;

interface Tight { gap: number; metres: number; what: Set<string> }
/** Where a cab has less than `need` metres between whatever stands on either side of the middle of its lane. */
function tightSpots(need: number): Map<number, Tight> {
  const bad = new Map<number, Tight>(), tall = (o: Solid, y: number): boolean => o.maxY > y + 0.3 && o.minY < y + 1.55;
  for (const l of g.lanes) {
    const e = g.edges[l.edge], p = l.pts; if (!(l.dir === 1 ? e.cab : e.cabBack) || e.cls === 'service' || !inFence[l.id]) continue;
    for (let i = 3; i < p.length; i += 3) {
      const dx = p[i] - p[i - 3], dz = p[i + 2] - p[i - 1], len = Math.hypot(dx, dz), fx = dx / len, fz = dz / len; if (len < 1e-6) continue;
      // Every edge of everything beside this piece of lane: how far along it starts and ends, and how far to the side.
      const near = map.solidsNear((p[i] + p[i - 3]) / 2, (p[i + 2] + p[i - 1]) / 2, len / 2 + 3).filter((o) => tall(o, p[i - 2]) || tall(o, p[i + 1])); if (!near.length) continue;
      const sides: [number, number, number, number, Solid][] = [];
      for (const o of near) { const r = o.ring; for (let q = 0, j = r.length - 2; q < r.length; j = q, q += 2) { const s0 = (r[j] - p[i - 3]) * fx + (r[j + 1] - p[i - 1]) * fz, s1 = (r[q] - p[i - 3]) * fx + (r[q + 1] - p[i - 1]) * fz, c0 = (r[j + 1] - p[i - 1]) * fx - (r[j] - p[i - 3]) * fz, c1 = (r[q + 1] - p[i - 1]) * fx - (r[q] - p[i - 3]) * fz; if ((s0 < 0 && s1 < 0) || (s0 > len && s1 > len) || (c0 > 3 && c1 > 3) || (c0 < -3 && c1 < -3)) continue; sides.push([s0, s1, c0, c1, o]); } }
      const n = Math.ceil(len * 2);
      for (let k = 0; k < n && sides.length; k++) { // a slice every half metre, so nothing thin is stepped over
        const lo = (k / n) * len, hi = ((k + 1) / n) * len; let left = 3, right = 3, a: Solid | null = null, b: Solid | null = null;
        for (const [s0, s1, c0, c1, o] of sides) {
          if ((s0 < lo && s1 < lo) || (s0 > hi && s1 > hi)) continue; const at = (s: number): number => (Math.abs(s1 - s0) < 1e-9 ? c0 : c0 + ((c1 - c0) * (Math.max(lo, Math.min(hi, s)) - s0)) / (s1 - s0)), u = at(s0), v = Math.abs(s1 - s0) < 1e-9 ? c1 : at(s1);
          if (u * v <= 0) { left = right = 0; a = b = o; break; } const c = Math.min(Math.abs(u), Math.abs(v)); if (u > 0) { if (c < right) { right = c; b = o; } } else if (c < left) { left = c; a = o; }
        }
        if (left + right >= need) continue; const q = bad.get(e.id) ?? { gap: 9, metres: 0, what: new Set<string>() }; bad.set(e.id, q); q.metres += len / n; q.gap = Math.min(q.gap, left + right); for (const o of [a, b]) if (o) q.what.add(`${o.kind} ${o.id}`);
      }
      const inside = near.find((o) => insideRing(o.ring, p[i - 3], p[i - 1]) && tall(o, p[i - 2])); if (inside && !bad.has(e.id)) bad.set(e.id, { gap: 0, metres: len, what: new Set([`${inside.kind} ${inside.id}`]) }); // no side of it in sight: we are in the middle of it
    }
  }
  return bad;
}
/** Rides a 3 m wheelbase along every lane and through every junction: where does the slope change by more than `limit` from one axle length to the next? */
function roughSpots(limit: number): { x: number; z: number; edge: number; bend: number }[] {
  const spots: { x: number; z: number; edge: number; bend: number }[] = [], ride = (p: Float32Array, edge: number): void => {
    const at: number[] = []; for (let i = 3; i < p.length; i += 3) { const n = Math.max(1, Math.round(Math.hypot(p[i] - p[i - 3], p[i + 2] - p[i - 1]) / 1.5)); for (let k = 0; k < n; k++) { const f = k / n; at.push(p[i - 3] + (p[i] - p[i - 3]) * f, p[i - 2] + (p[i + 1] - p[i - 2]) * f, p[i - 1] + (p[i + 2] - p[i - 1]) * f); } }
    const y: number[] = []; for (let i = 0; i < at.length; i += 3) y.push(map.ground(at[i], at[i + 2], at[i + 1]).y);
    for (let i = 2; i + 2 < y.length; i++) {
      const bend = Math.abs(y[i + 2] - 2 * y[i] + y[i - 2]) / 3; if (bend < limit) continue; const x = at[3 * i], z = at[3 * i + 2], near = spots.find((s) => Math.hypot(s.x - x, s.z - z) < 14);
      if (!near) spots.push({ x, z, edge, bend }); else if (bend > near.bend) Object.assign(near, { x, z, edge, bend });
    }
  };
  for (const l of g.lanes) {
    const e = g.edges[l.edge], p = l.pts; if (!(l.dir === 1 ? e.cab : e.cabBack) || e.cls === 'service' || !inFence[l.id]) continue; ride(p, l.edge);
    for (const k of l.links) if (k.cab && k.turn !== 'uturn') ride(Float32Array.from([...p.slice(-9), ...k.pts.slice(3, -3), ...g.lanes[k.to].pts.slice(0, 9)]), l.edge);
  }
  return spots.sort((a, b) => b.bend - a.bend);
}

describe('the real streets', () => {
  const tight = tightSpots(2);
  it('are wide enough for a cab, all but a few the map still has something standing in', { timeout: 900_000 }, () => {
    const bad = [...tight].map(([id, q]) => `${nameOf(g.edges[id])}: ${q.gap.toFixed(1)} m for ${q.metres.toFixed(0)} m, ${[...q.what].join(', ')}`);
    expect(bad.length, bad.join('\n')).toBeLessThanOrEqual(22); // the map of 24 December; lower it as the map gets better
  });
  it('are smooth, all but a few holes and steps the map still has in the road', { timeout: 900_000 }, () => {
    const rough = roughSpots(0.2).map((s) => `${(s.bend * 100).toFixed(0)}% ${nameOf(g.edges[s.edge])} at ${s.x.toFixed(0)}, ${s.z.toFixed(0)}`); expect(rough.length, rough.join('\n')).toBeLessThanOrEqual(26); // the map of 24 December; lower it as the map gets better
  });
  it('let the cab start, and leave, at every named place', { timeout: 900_000 }, () => {
    const world = createSimWorld({ map, seed: 3 }), c = world.cab, wrong: string[] = [];
    for (const p of map.places) {
      const { x, z, y, heading } = p.stop; if (!insideRing(fence, x, z)) continue; world.placeCab(x, z, heading); const x0 = c.x, z0 = c.z;
      if (Math.hypot(x0 - x, z0 - z) > 6 || Math.abs(c.y - y) > 1) wrong.push(`${p.id}: put down ${Math.hypot(x0 - x, z0 - z).toFixed(0)} m away, ${(c.y - y).toFixed(1)} m up`);
      const over = overlapping(map, c); if (over) wrong.push(`${p.id}: inside ${over}`);
      for (let i = 0; i < 180; i++) world.step({ ...NO_INPUT, throttle: 1 }); if (Math.hypot(c.x - x0, c.z - z0) < 3) wrong.push(`${p.id}: cannot pull away`);
    }
    expect(wrong).toEqual([]);
  });
  it('are never closed to the cab, even where the map has a building across them', { timeout: 900_000 }, () => {
    const world = createSimWorld({ map, seed: 3 }), c = world.cab, stuck: string[] = [];
    for (const [id, { gap, what }] of tight) if (gap < 0.05 && [...what].some((w) => /building|wall/.test(w))) for (const lane of g.edges[id].lanes) {
      const l = g.lanes[lane], p = l.pts; if (l.length < 30 || !(l.dir === 1 ? g.edges[id].cab : g.edges[id].cabBack)) continue; world.placeCab(p[0], p[2], Math.atan2(p[3] - p[0], p[2] - p[5]));
      let i = 3, near = Infinity; for (let q = 0; q < p.length; q += 3) { const d = Math.hypot(p[q] - c.x, p[q + 2] - c.z); if (d < near) { near = d; i = Math.max(3, q); } } const limit = 60 * (12 + l.length / 4);
      let t = 0; for (; t < limit; t++) { while (i < p.length && Math.hypot(p[i] - c.x, p[i + 2] - c.z) < 4.5) i += 3; if (i >= p.length) break; const a = Math.atan2(p[i] - c.x, c.z - p[i + 2]) - c.heading; world.step({ ...NO_INPUT, throttle: c.speed < 7 ? 0.6 : 0, steer: Math.max(-1, Math.min(1, Math.atan2(Math.sin(a), Math.cos(a)) * 2.2)) }); }
      if (t >= limit) stuck.push(`${nameOf(g.edges[id])} lane ${lane} at ${c.x.toFixed(0)}, ${c.z.toFixed(0)}`);
    }
    expect(stuck.length, stuck.join('\n')).toBeLessThanOrEqual(2); // Euston Road, edge 2796, and Lancaster Place, edge 9850: the map draws the lane over the lip of an underpass
  });
});

it('puts the cab back in the street above an underpass, or down in it, when it is told how high it stood', { timeout: 120_000 }, () => {
  const w = createSimWorld({ map }), cabs = g.lanes.filter((l) => (l.dir === 1 ? g.edges[l.edge].cab : g.edges[l.edge].cabBack) && inFence[l.id]), at = (l: (typeof cabs)[number]): number[][] => { const p = l.pts, out: number[][] = []; for (let i = 3; i < p.length; i += 3) for (const t of [0.25, 0.75]) out.push([p[i - 3] + (p[i] - p[i - 3]) * t, p[i - 2] + (p[i + 1] - p[i - 2]) * t, p[i - 1] + (p[i + 2] - p[i - 1]) * t, Math.atan2(p[i] - p[i - 3], p[i - 1] - p[i + 2])]); return out; };
  const deep = cabs.filter((l) => /^(Strand|Piccadilly|Euston) Underpass$/.test(g.names[g.edges[l.edge].name])).flatMap(at), lost: string[] = []; let above = 0;
  const go = ([x, y, z, h]: number[]): void => { w.placeCab(x, z, h, y); if (Math.abs(w.cab.y - y) > 2) lost.push(`${x.toFixed(0)}, ${z.toFixed(0)}: ${y.toFixed(1)} became ${w.cab.y.toFixed(1)}`); };
  for (const q of deep) go(q); for (const l of cabs) for (const q of at(l)) if (deep.some((d) => q[1] - d[1] > 3 && Math.hypot(q[0] - d[0], q[2] - d[2]) < 8)) { above++; go(q); }
  expect(above).toBeGreaterThan(10); expect(lost).toEqual([]);
});
