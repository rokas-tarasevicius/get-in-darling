// Lines of the crash barriers on the bridges, laid along the edge of the carriageway of the baked map: node tools/run.mjs tools/map/barriers/make.ts
// Writes src/map/barriers.json. Run it again after a bake that moves a kerb on a bridge. Which bridge has what comes from street photographs of 2022 to 2025.
import { readFileSync, writeFileSync } from 'node:fs';
import { loadSimMap } from '../../../src/map';
import type { BarrierKind } from '../../../src/map/barriers';
import { AXES } from '../../../src/view/city/walls/bridges';

const map = await loadSimMap(async (p) => { const b = readFileSync('public/map/' + p); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; });
/** Bridge, side (-1 is left looking along its axis), from and to in metres along the axis. */
const WANT: [string, -1 | 1, number, number, BarrierKind][] = [
  ['Westminster', -1, -26, 212, 'bollards'], ['Westminster', 1, -26, 212, 'bollards'], ['Waterloo', -1, -48, 300, 'rail'], ['Waterloo', 1, 50, 300, 'rail'], ['Blackfriars', -1, 24, 200, 'rail'], ['Blackfriars', 1, 4, 200, 'rail'],
  ['London', -1, -70, 180, 'rail'], ['London', 1, -70, 140, 'rail'], ['Vauxhall', -1, -30, 185, 'rail'], ['Southwark', -1, -20, 170, 'stones'], ['Southwark', 1, -20, 170, 'stones'],
];
const out = WANT.map(([name, side, from, to, kind]) => {
  const a = AXES.find((q) => q.b.name === name)!, at = (t: number, o: number): [number, number] => [a.x + a.tx * t - a.tz * o, a.z + a.tz * t + a.tx * o], hit = (t: number, o: number) => map.ground(...at(t, o), 30), P: [number, number][] = [];
  for (let t = from; t <= to; t += 2) { let e = NaN; const mid = name === 'London' ? 3 : name === 'Waterloo' ? -3 : -1; for (let o = mid; Math.abs(o - mid) < 20; o += .05 * side) { const m = hit(t, o).surface; if (m === 1 || m === 2 || (m === 3 && kind === 'bollards')) e = o; else if (m !== 5 && m !== 6 && m !== 3) break; } P.push([t, e]); }
  // a gentle line through the middle of what was found, then only the corners it needs
  const S = P.map(([t], i): [number, number] => { const l = P.slice(Math.max(0, i - 4), i + 5).map((q) => q[1]).filter(Number.isFinite).sort((p, q) => p - q); return [t, l[l.length >> 1]]; }), keep = [0]; for (let i = 0; i < S.length - 1; ) { let j = S.length - 1; for (; j > i + 1; j--) { const [t0, o0] = S[i], [t1, o1] = S[j]; if (t1 - t0 < 30 && S.slice(i, j).every(([t, o]) => Math.abs(o0 + ((o1 - o0) * (t - t0)) / (t1 - t0) - o) < .06)) break; } keep.push(j); i = j; }
  const out = kind === 'bollards' ? -1.9 : .32; // just behind the kerb; the bollards on the far side of the cycle track, where the bake leaves 2.2 m for both (`TRACK` in bake/lanes.py)
  const pts = keep.flatMap((i) => { const [t, o] = S[i], [x, z] = at(t, o + side * out), y = hit(t, o + side * out).y; return [x, y, z].map((v) => Math.round(v * 100) / 100); }); // the road on the right of the line, looking along it
  if (side < 0) return { kind, bridge: name, pts }; const back: number[] = []; for (let i = pts.length - 3; i >= 0; i -= 3) back.push(...pts.slice(i, i + 3)); return { kind, bridge: name, pts: back };
});
/** Metres from the nearest lane or turn on this level: the way into the underpass runs across the middle of Waterloo Bridge. */
const ways = [...map.graph.lanes, ...map.graph.links.filter((l) => l.cab)].map((l) => l.pts);
const lane = (x: number, z: number): number => { let d = 1e9; const y = map.ground(x, z, 30).y; for (const q of ways) for (let k = 0; k + 5 < q.length; k += 3) { const dx = q[k + 3] - q[k], dz = q[k + 5] - q[k + 2], u = Math.min(1, Math.max(0, ((x - q[k]) * dx + (z - q[k + 2]) * dz) / (dx * dx + dz * dz || 1))); if (Math.abs(q[k + 1] + (q[k + 4] - q[k + 1]) * u - y) < 3) d = Math.min(d, Math.hypot(x - q[k] - dx * u, z - q[k + 2] - dz * u)); } return d; };
/** Lamps in the middle: bridge, metres between them, and where the first and last may stand. */
for (const [name, every, from, to] of [['Waterloo', 32, -40, 295], ['Blackfriars', 30, 12, 205], ['London', 36, -78, 182]] as const) {
  const a = AXES.find((q) => q.b.name === name)!, pts: number[] = [], n = Math.floor((to - from) / every), t0 = (from + to - n * every) / 2; let clear = 1e9;
  for (let i = 0; i <= n; i++) {
    const t = t0 + i * every, at = (o: number): [number, number] => [a.x + a.tx * t - a.tz * o, a.z + a.tz * t + a.tx * o], on = (o: number): number => map.ground(...at(o), 30).surface, road = (o: number): boolean => on(o) === 1 || on(o) === 2; const mid = name === 'London' ? 3 : name === 'Waterloo' ? -3 : -1; let best = NaN;
    for (let o = mid - 6; o < mid + 6; o += .05) if (on(o) === 5 || on(o) === 6) { let e = o; while (e < mid + 6 && !road(e)) e += .05; if (e < mid + 5.9 && e - o < 2.5) best = (o + e) / 2; break; } // the raised strip, where there is one
    if (Number.isNaN(best)) { let top = -1; for (let o = mid - 3.5; o <= mid + 3.5; o += .1) { const d = lane(...at(o)); if (d > top + .01) { top = d; best = o; } } }
    const [x, z] = at(best); if (lane(x, z) < 1.5) { console.log(name, 'no room for the lamp at', x.toFixed(0), z.toFixed(0)); continue; } clear = Math.min(clear, lane(x, z));
    pts.push(...[x, map.ground(x, z, 30).y, z].map((v) => Math.round(v * 100) / 100));
  }
  out.push({ kind: 'lamps', bridge: name, pts }); console.log(name, 'nearest lane', clear.toFixed(2));
}
writeFileSync('src/map/barriers.json', '[\n' + out.map((o) => '  ' + JSON.stringify(o)).join(',\n') + '\n]\n'); for (const o of out) console.log(o.bridge, o.kind, o.pts.length / 3);
