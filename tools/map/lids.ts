/**
 * Takes away paving that lies over a road like a lid. Where the deck of a bridge meets the street, the bake draws both, and the pavement of the one covers the road of the
 * other: cabs drove over flagstones at the east end of Westminster Bridge. A lid is pavement, grass or yard within a hand's breadth above a drawn road where the sim says road. Kerb stones on it go too.
 *   node tools/run.mjs tools/map/lids.ts [write]        what it finds, or mends it. After every bake; run it until it finds next to nothing.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { Surface, TILE } from '../../src/contracts';
import { GroundMat as G } from '../../src/contracts/tile';
import { loadSimMap } from '../../src/map';
import { openBlt, type BltHead } from '../../src/map/blt';
import { pack, type Row } from './pack';

type P = [x: number, y: number, z: number];
const ROAD = new Set<number>([G.Asphalt, G.BusLane, G.CycleLane, G.Setts]), LID = new Set<number>([G.Paving, G.Plaza, G.Grass, G.Gravel, G.Yard]), DRIVEN = new Set([Surface.Road, Surface.BusLane, Surface.CycleLane, Surface.Crossing, Surface.Setts]);
const HIGH = .32, LOW = -.03, CELL = 4, map = await loadSimMap(async (p) => readFileSync(`public/map/${p}`)), write = process.argv[2] === 'write';
const area = (r: readonly P[]): number => { let a = 0; for (let k = 0; k < r.length; k++) { const p = r[k]!, q = r[(k + 1) % r.length]!; a += p[0] * q[2] - q[0] * p[2]; } return a / 2; };
/** What of a convex outline lies inside a triangle, and the convex pieces beside it. */
function clip(piece: P[], tri: readonly P[]): { in: P[]; out: P[][] } {
  const turn = Math.sign(area(tri)), out: P[][] = []; let rest = piece;
  for (let k = 0; k < 3 && rest.length > 2; k++) {
    const a = tri[k]!, b = tri[(k + 1) % 3]!, L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, side = (p: P): number => turn * ((b[0] - a[0]) * (p[2] - a[2]) - (b[2] - a[2]) * (p[0] - a[0])) / L, inn: P[] = [], off: P[] = [];
    rest.forEach((p, i) => { const q = rest[(i + 1) % rest.length]!, sp = side(p), sq = side(q); (sp >= 0 ? inn : off).push(p); if (sp >= 0 !== sq >= 0) { const u = sp / (sp - sq), m: P = [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u]; inn.push(m); off.push(m); } });
    if (off.length > 2 && Math.abs(area(off)) > 1e-4) out.push(off); rest = inn;
  }
  return { in: rest.length > 2 ? rest : [], out };
}
const middle = (r: readonly P[]): P => { const n = r.length; return r.reduce((m, p) => [m[0] + p[0] / n, m[1] + p[1] / n, m[2] + p[2] / n] as P, [0, 0, 0] as P); }, driven = (x: number, y: number, z: number): boolean => DRIVEN.has(map.ground(x, z, y).surface);

let all = 0, files = 0, stones = 0;
for (const name of readdirSync('public/map/tiles').filter((f) => f.endsWith('.blt'))) {
  const path = `public/map/tiles/${name}`, raw = gunzipSync(readFileSync(path)), f = await openBlt<BltHead & { i: number; j: number }>(raw), ox = f.head.i * TILE, oz = f.head.j * TILE, gx = [...f.ints('gx')], gy = [...f.ints('gy')], gz = [...f.ints('gz')], gn = [...f.ints('gn')], gm = [...f.ints('gm')], back = f.ints('gb');
  const index: number[] = []; let next = 0; for (const b of back) { index.push(next - b); if (!b) next++; }
  const at = (v: number): P => [gx[v]! / 100, gy[v]! / 100, gz[v]! / 100], tri = (k: number): [P, P, P] => [at(index[k]!), at(index[k + 1]!), at(index[k + 2]!)], cells = new Map<number, number[]>();
  const over = (t: readonly P[], f: (h: number) => void): void => { const X = t.map((p) => p[0]), Z = t.map((p) => p[2]); for (let i = Math.floor(Math.min(...X) / CELL); i <= Math.floor(Math.max(...X) / CELL); i++) for (let j = Math.floor(Math.min(...Z) / CELL); j <= Math.floor(Math.max(...Z) / CELL); j++) f(i * 1000 + j); };
  for (let k = 0; k < index.length; k += 3) if (ROAD.has(gm[index[k]!]! & 15) && !(gm[index[k]!]! & 16)) { const t = tri(k); if (Math.abs(area(t)) > 1e-4) over(t, (h) => { const l = cells.get(h); if (l) l.push(k); else cells.set(h, [k]); }); }
  const keep: number[] = [], lids: P[] = []; let gone = 0;
  for (let k = 0; k < index.length; k += 3) {
    const own = [index[k]!, index[k + 1]!, index[k + 2]!], m = gm[own[0]!]!; if (!LID.has(m)) { keep.push(...own); continue; }
    const t = tri(k), near = new Set<number>(); if (Math.abs(area(t)) < 1e-4) { keep.push(...own); continue; } over(t, (h) => { for (const q of cells.get(h) ?? []) near.add(q); });
    let left: P[][] = [t], cut = 0; for (const q of near) {
      const r = tri(q), [a, b, c] = r, D = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]), high = (p: P): number => p[1] - a[1] - (((p[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (p[2] - a[2])) * (b[1] - a[1]) + ((b[0] - a[0]) * (p[2] - a[2]) - (p[0] - a[0]) * (b[2] - a[2])) * (c[1] - a[1])) / D;
      left = left.flatMap((piece) => { const { in: inn, out } = clip(piece, r); if (!inn.length || Math.abs(area(inn)) < 1e-3) return [piece]; const p = middle(inn), h = high(p); if (h < LOW || h > HIGH || !driven(ox + p[0], p[1], oz + p[2])) return [piece]; cut += Math.abs(area(inn)); lids.push(p); return out; });
    }
    if (!cut) { keep.push(...own); continue; } gone += cut; const n = own[0]!;
    for (const r of left) { if (Math.abs(area(r)) < .02) continue; /* a crumb */ const v = r.map((p) => { const c = own.findIndex((o) => gx[o] === Math.round(p[0] * 100) && gz[o] === Math.round(p[2] * 100)); if (c >= 0) return own[c]!; gx.push(Math.round(p[0] * 100)); gy.push(Math.round(p[1] * 100)); gz.push(Math.round(p[2] * 100)); gn.push(gn[2 * n]!, gn[2 * n + 1]!); gm.push(m); return gx.length - 1; }); for (let q = 2; q < v.length; q++) if (new Set([v[0], v[q - 1], v[q]]).size === 3) keep.push(v[0]!, v[q - 1]!, v[q]!); }
  }
  if (gone < .2) continue; files++; all += gone; const w = middle(lids), kn = f.ints('kerbn'), kp = f.ints('kerb'), lines: number[][] = []; let from = 0;
  for (const n of kn) {
    let line: number[] = []; for (let q = 0; q < n; q++) {
      const a = from + 3 * q, b = a + 3, p = [...kp.subarray(a, a + 3)]; line.push(...p); if (q === n - 1) break;
      const x = (kp[a]! + kp[b]!) / 200, y = (kp[a + 1]! + kp[b + 1]!) / 200, z = (kp[a + 2]! + kp[b + 2]!) / 200, dx = (kp[b]! - kp[a]!) / 100, dz = (kp[b + 2]! - kp[a + 2]!) / 100, L = Math.hypot(dx, dz) || 1;
      if ([.45, -.45, .9, -.9].every((d) => driven(ox + x - (dz / L) * d, y, oz + z + (dx / L) * d)) && lids.some((c) => Math.hypot(c[0] - x, c[2] - z) < 2.5)) { stones += L; if (line.length > 3) lines.push(line); line = []; }
    } if (line.length > 3) lines.push(line); from += 3 * n;
  }
  console.log(`${name.slice(0, -4).padEnd(8)} ${gone.toFixed(1).padStart(7)} m2 round ${(ox + w[0]).toFixed(0)},${(oz + w[2]).toFixed(0)}`); if (!write) continue;
  // corners are numbered in the order they are met
  const rank = new Map<number, number>(), order: number[] = [], b2: number[] = []; for (const v of keep) { let r = rank.get(v); if (r === undefined) { r = order.length; rank.set(v, r); order.push(v); b2.push(0); } else b2.push(order.length - r); }
  const mine: Record<string, number[]> = { gx: order.map((v) => gx[v]!), gy: order.map((v) => gy[v]!), gz: order.map((v) => gz[v]!), gn: order.flatMap((v) => [gn[2 * v]!, gn[2 * v + 1]!]), gm: order.map((v) => gm[v]!), gb: b2, kerbn: lines.map((l) => l.length / 3), kerb: lines.flat() };
  const size = raw.readUInt32LE(4), body = raw.subarray(8 + size), arrays: Record<string, Row> = {}, parts: Buffer[] = []; let pos = 0;
  for (const [key, [o, c, width, stride, scale]] of Object.entries(f.head.arrays)) { const own = mine[key], packed = own ? pack(own, stride) : { bytes: body.subarray(o, o + c * width), width }; arrays[key] = [pos, own ? own.length : c, packed.width, stride, scale]; parts.push(packed.bytes); pos += packed.bytes.length; }
  const head = Buffer.from(JSON.stringify({ ...f.head, arrays })), len = Buffer.alloc(4); len.writeUInt32LE(head.length); writeFileSync(path, gzipSync(Buffer.concat([Buffer.from('BLT1'), len, head, ...parts]), { level: 9 }));
}
console.log(`${all.toFixed(0)} m2 of paving over a road in ${files} tiles, and ${stones.toFixed(0)} m of kerb`);
