import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import type { Boat, BoatKind, CabState, Clock, WeatherState } from '../../src/contracts';
import { loadFar } from '../../src/map/tiles';
import { createClock } from '../../src/sim/clock';
import { River, tideLevel, tideStream } from '../../src/sim/river';
import { bodies, gap, HOUR, type Body } from '../../src/sim/river/convoy';
import { away, sight } from '../../src/sim/river/meet';
import { HALF, SIZE, crossings, piers } from '../../src/sim/river/places';
import { departures, services } from '../../src/sim/river/services';
import { AXES } from '../../src/view/city/walls/bridges';

const calm = { preset: 'cloudy', cloud: 0.6, rain: 0, snow: 0, fog: 0, wet: 0, puddles: 0, snowCover: 0, leaves: 0, haze: 0, wind: 4, windDir: 0, temperature: 15, lightning: 0 } as WeatherState;
const far = { x: 1e5, z: 1e5 } as CabState;
const world = (clock: Partial<Clock>, weather = calm, seed = 1): { river: River; clock: Clock } => { const c = createClock(clock); return { river: new River({ clock: c, weather, cab: far, seed }), clock: c }; };

const body = (b: Boat): Body => ({ x: Float32Array.of(b.x), z: Float32Array.of(b.z), h: Float32Array.of(b.heading), l: b.length, w: b.width });

describe('the Thames', () => {
  test('the tide goes up and down twice a day, between low springs and high springs', () => {
    let lo = 9, hi = -9, turns = 0, was = 0; for (let d = 1; d <= 28; d++) for (let m = 0; m < 1440; m += 10) { const c = { month: 3, day: d, minutes: m }, y = tideLevel(c), s = Math.sign(tideStream(c)); lo = Math.min(lo, y); hi = Math.max(hi, y); if (was && s !== was) turns++; was = s; }
    expect(hi).toBeGreaterThan(3.7); expect(hi).toBeLessThan(4.05); expect(lo).toBeLessThan(-2.3); expect(lo).toBeGreaterThan(-2.7); expect(turns / 28).toBeGreaterThan(3.6); expect(turns / 28).toBeLessThan(4.2);
  });
  test('every boat stays in the water, clear of banks, bridge piers and pontoons', async () => {
    const { river } = await loadFar(async (p) => readFileSync(`public/map/${p}`)), P = river.position, I = river.index, cell = new Map<string, number[]>();
    for (let i = 0; i < I.length; i += 3) { const x = [0, 1, 2].map((k) => P[I[i + k] * 3]), z = [0, 1, 2].map((k) => P[I[i + k] * 3 + 2]); for (let a = Math.floor(Math.min(...x) / 64); a <= Math.floor(Math.max(...x) / 64); a++) for (let b = Math.floor(Math.min(...z) / 64); b <= Math.floor(Math.max(...z) / 64); b++) { const k = `${a}_${b}`; let l = cell.get(k); if (!l) cell.set(k, (l = [])); l.push(i); } }
    const wet = (x: number, z: number): boolean => (cell.get(`${Math.floor(x / 64)}_${Math.floor(z / 64)}`) ?? []).some((i) => { const s = (p: number, q: number): number => (P[q] - P[p]) * (z - P[p + 2]) - (P[q + 2] - P[p + 2]) * (x - P[p]), [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3], u = s(a, b), v = s(b, c), w = s(c, a); return (u >= -0.5 && v >= -0.5 && w >= -0.5) || (u <= 0.5 && v <= 0.5 && w <= 0.5); });
    const dry: string[] = [];
    for (const s of services) for (const [, more] of (departures[s.id] ?? []).slice(0, 1)) for (const b of bodies(s, 3, more)) for (let i = 2; i < b.x.length; i++) {
      if (b.x[i] > 4970 || b.x[i] < -3350) continue; const f = [Math.sin(b.h[i]), -Math.cos(b.h[i])], r = [Math.cos(b.h[i]), Math.sin(b.h[i])];
      for (const [u, v] of [[0.5, 0], [0.42, 0.45], [0.42, -0.45], [-0.48, 0.48], [-0.48, -0.48], [0, 0.5], [0, -0.5]]) { const x = b.x[i] + f[0] * b.l * u + r[0] * b.w * v, z = b.z[i] + f[1] * b.l * u + r[1] * b.w * v; if (!wet(x, z) && !wet(x + 0.8, z) && !wet(x - 0.8, z)) dry.push(`${s.id} ${x.toFixed(0)},${z.toFixed(0)}`); for (const p of piers) { const a = (p.h * Math.PI) / 180, dx = x - p.x, dz = z - p.z; if (Math.abs(dx * Math.sin(a) - dz * Math.cos(a)) < p.l / 2 && Math.abs(dx * Math.cos(a) + dz * Math.sin(a)) < p.w / 2 - 0.3) dry.push(`${s.id} in ${p.id} at ${i * 3}s ${(p.w / 2 - Math.abs(dx * Math.cos(a) + dz * Math.sin(a))).toFixed(1)} m`); } }
    }
    expect([...new Set(dry)].slice(0, 60)).toEqual([]);
  }, 300000); // a minute is plenty, but not on a machine with twenty other things to do
  test('nobody runs into anybody, whichever boats of the timetable are out', () => {
    const every = 2, all = services.flatMap((s) => (departures[s.id] ?? []).map(([at, more]) => ({ s, at, b: bodies(s, every, more) }))), H = HOUR / every, bad: string[] = [];
    all.forEach((A, i) => { for (const B of all.slice(i)) { if (A.s.band && B.s.band && A.s.band !== B.s.band) continue; const d0 = Math.round((B.at - A.at) / every); for (const a of A.b) for (const b of B.b) for (let k = Math.ceil((-b.x.length - d0) / H); k <= Math.floor((a.x.length - d0) / H); k++) { const off = d0 + k * H; if (A === B && !off) continue; for (let t = Math.max(0, off); t < a.x.length && t - off < b.x.length; t++) if (gap(a, t, b, t - off) < 1.5) { bad.push(`${A.s.id} and ${B.s.id} at ${a.x[t].toFixed(0)},${a.z[t].toFixed(0)}`); break; } } } });
    expect([...new Set(bad)].slice(0, 8)).toEqual([]);
  }, 300000); // a minute is plenty, but not on a machine with twenty other things to do
  test('there is room under every arch at the highest tide of the year', () => {
    const low: string[] = [], decks: Record<string, number> = { Westminster: 10.5, Lambeth: 11.4, Vauxhall: 11.5, Battersea: 10.4, Albert: 10, Chelsea: 11.6, Southwark: 12.8, London: 15 };
    for (const a of AXES) { const deck = decks[a.b.name]; if (!deck) continue; const room = deck - a.b.crown - 3.95; for (const k of (a.b.name === 'Albert' ? ['launch', 'rib'] : ['launch', 'rib', 'clipper', 'cruiser']) as BoatKind[]) if (SIZE[k][2] > room + 0.35) low.push(`${k} under ${a.b.name}: ${room.toFixed(1)} m`); }
    expect(low).toEqual([]);
  });
  test('a summer afternoon is busy, four in the morning is not, and Friday night dances', () => {
    const /* barges in tow belong to their tug */ count = (c: Partial<Clock>): number => world(c).river.boats.filter((b) => (b.speed > 0.5 || b.berthed) && !/^(barge|lighter)/.test(b.kind)).length;
    expect(count({ month: 7, day: 10, minutes: 14 * 60 })).toBeGreaterThan(16); expect(count({ month: 2, day: 9, minutes: 4 * 60 })).toBeLessThan(10);
    expect(world({ month: 6, day: 18, minutes: 22 * 60 }).river.boats.some((b) => b.party)).toBe(true); expect(world({ month: 6, day: 15, minutes: 22 * 60 }).river.boats.some((b) => b.party)).toBe(false);
  });
  test('the same seed gives the same river, and it moves on as the time does', () => {
    const run = (): number[] => { const { river } = world({ month: 5, day: 12, minutes: 700 }); for (let i = 0; i < 1200; i++) river.step(1 / 60); return river.boats.flatMap((b) => [b.id, b.x, b.z]); }; const a = run(); expect(a).toEqual(run());
    const { river } = world({ month: 5, day: 12, minutes: 700 }), before = new Map(river.boats.map((b) => [b.id, [b.x, b.z]])); for (let i = 0; i < 600; i++) { const was = new Map(river.boats.map((b) => [b.id, [b.x, b.z]])); river.step(1 / 60); for (const b of river.boats) { const w = was.get(b.id); if (w) expect(Math.hypot(b.x - w[0], b.z - w[1])).toBeLessThan(0.4); } } expect(river.boats.some((b) => { const w = before.get(b.id); return w && Math.hypot(b.x - w[0], b.z - w[1]) > 30; })).toBe(true);
  });
  test('a driver sees boats from every bridge, over the parapet, and none of them jumps or runs into another while he can see them', () => {
    let good = 0, all = 0, leap = 0, near = 9; for (const [name, px, pz, qx, qz] of crossings) for (const [seed, minutes, v, halt] of [[1, 780, 9, 0], [2, 780, 11, 20], [3, 1290, 9, 0]]) for (const back of [false, true]) {
      const [ax, az, bx, bz] = back ? [qx, qz, px, pz] : [px, pz, qx, qz], L = Math.hypot(bx - ax, bz - az), fx = (bx - ax) / L, fz = (bz - az) / L, half = HALF[name], cab = { x: ax - fx * 440, z: az - fz * 440, heading: Math.atan2(fx, -fz) } as CabState, river = new River({ clock: createClock({ month: 7, day: 14, minutes }), weather: calm, cab, seed }); let secs = 0, wait = halt, was = new Map<number, [number, number]>();
      for (let s = -440; s < L; ) {
        if (s > -60 && wait > 0) wait -= 0.25; else s += v / 4; cab.x = ax + fx * s; cab.z = az + fz * s; river.step(0.25); const now = new Map<number, [number, number]>(), eye = { x: cab.x, z: cab.z, fx, fz, left: Math.min(half - 3, 10), right: Math.max(half + 3, 2 * half - 10), drop: 11 }; let big = 0;
        for (const b of river.boats) { const w = was.get(b.id); if (w !== undefined && away(cab.x, cab.z) < 335) leap = Math.max(leap, Math.hypot(b.x - w[0], b.z - w[1])); now.set(b.id, [b.x, b.z]); if (s > -10) big = Math.max(big, sight(eye, river.level, b.x, b.z, b.heading, b.length, b.width, SIZE[b.kind][2])); } was = now; if (big > 0.06) secs += 0.25;
        if (!(Math.round(s) % 12)) river.boats.forEach((a, i) => { for (const b of river.boats.slice(i + 1)) if (a.speed > 0.5 && b.speed > 0.5 && Math.floor(a.id / 8) !== Math.floor(b.id / 8)) near = Math.min(near, gap(body(a), 0, body(b), 0)); });
      } all++; if (secs >= 4) good++;
    } expect(good / all).toBeGreaterThan(0.8); expect(leap).toBeLessThan(6); expect(near).toBeGreaterThan(0.5);
  }, 300000); // a minute is plenty, but not on a machine with twenty other things to do
  test('the old tug answers the brass horn, and on the last night the whole river does after her', () => {
    const press = (when: Partial<Clock>): { at: number; boat: number; kind: string }[] => {
      const heard: { at: number; boat: number; kind: string }[] = [], clock = createClock(when), cab = { x: 1010, z: -789, heading: 0, speed: 0 } as CabState, blast = { time: 1, x: 1010, y: 6, z: -789, heading: 0 }; let now = 0;
      const river = new River({ clock, weather: calm, cab, seed: 1, blast: () => (now >= 1 ? blast : undefined), emit: (k, e) => { if (k === 'boatHorn' && (e as { why: string }).why === 'answer') heard.push({ at: now, ...(e as { boat: number; kind: string }) }); } });
      for (let i = 0; i < 25 * 60; i++) { now = i / 60; river.step(1 / 60); } return heard;
    };
    const last = press({ month: 12, day: 31, minutes: 23 * 60 + 50 }), other = press({ month: 11, day: 12, minutes: 21 * 60 });
    expect(last[0]).toMatchObject({ kind: 'tug', boat: 0 }); expect(last[0].at).toBeLessThan(4); expect(last.length).toBeGreaterThan(8); expect(new Set(last.map((h) => h.boat)).size).toBe(last.length); expect(last.at(-1)!.at).toBeLessThan(20);
    expect(other[0]).toMatchObject({ kind: 'tug', boat: 0 }); expect(other.length).toBeLessThan(3);
  });
  test('on the last night the river is closed and full of waiting boats', () => { const { river } = world({ month: 12, day: 31, minutes: 23 * 60 + 50 }); expect(river.boats.every((b) => b.speed === 0)).toBe(true); expect(river.boats.filter((b) => b.kind === 'firework')).toHaveLength(3); expect(river.boats.filter((b) => b.party).length).toBeGreaterThan(8); });
});
