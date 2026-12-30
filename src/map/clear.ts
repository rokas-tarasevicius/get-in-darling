import type { TileData } from '../contracts';
import { TILE } from '../contracts';
import { GroundMat } from '../contracts/tile';

/**
 * What lies in a road and does not belong there, found by `tools/map/sweep.ts` and by driving. Like `mends.ts` it is laid over the map as it is unpacked, so it
 * outlives each new bake. World metres; outlines are convex.
 */

/** Where a road runs below the level of a canal, the water ends at its walls: Harrow Road by Paddington Basin. */
const DRY: number[][] = [[-3652, -1703.9, -3637, -1704.4, -3622, -1705.6, -3610, -1704, -3610, -1694.2, -3652, -1691.4]];
/** Where a slip road leaves a street or two of them meet, the kerb of a bridge begins beside the road and not across it. Nothing above `top` is touched. */
const KERBLESS: { ring: number[]; top: number }[] = [
  /* White Lion Hill from Queen Victoria Street */ { ring: [1981.5, -935.8, 1986.5, -941.1, 1992.5, -941.1, 1992.5, -935.8], top: 14 },
  /* Harrow Road under the Westway, by Paddington Basin */ { ring: [-3617, -1703.4, -3599, -1704.2, -3599, -1696.9, -3617, -1696.9], top: 36 }, { ring: [-3614.2, -1705.1, -3609.9, -1707.9, -3608.4, -1709.3, -3601.8, -1709.3, -3601.6, -1703.9, -3614.2, -1703.3], top: 36 },
];
/** Roads the map has at the wrong height, a point in the middle of each: the service road under Ebury Bridge climbs over its bank. No cab is sent there. */
const SHUT: number[][] = [[-1375.4, 1595]];

/** A strip of the bridge's edge that stands beside the ramp on its own, over the road, with a slot between them: Marylebone Flyover, west ramp. Everything above `up` goes. */
const STRIPS: { ring: number[]; up: number }[] = [{ ring: [-3069, -1713.6, -2997, -1713.6, -2997, -1710.35, -3069, -1710.35], up: 32.2 }];
/** Lanes that run too close beside a ramp, so that a cab's roof goes through its edge: the foot of the ramp with the road on its left, by how much the nearest lane moves over, and how far from the ramp nothing moves any more. */
const BESIDE: { foot: number[]; push: number; reach: number }[] = [
  { foot: [-3068, -1709.95, -2998, -1709.95], push: 1.3, reach: 6.3 },
  { foot: [-2866, -1726.2, -2855.6, -1729.2, -2848, -1731.6, -2836.6, -1735.5, -2825.4, -1739.8, -2810.4, -1745.6], push: .9, reach: 7.4 },
  /* Kingsway, beside the way down into the Strand Underpass */ { foot: [689.6, -1139.9, 691.6, -1135.3, 693.3, -1131.7, 695, -1128, 696.7, -1124.3, 698.9, -1119.8], push: .95, reach: 5.2 },
];

/** Railings that are drawn across a lane and that no wheel ever met: Theobalds Road, Drake Street, Old Gloucester Street, Roger Street, Colombo Street. The middle of each, x and z. */
const RAILS: number[][] = [[486.5, -1714.9], [489.1, -1717.8], [534.8, -1741.2], [537.6, -1739.4], [537.6, -1742.6], [537.2, -1742.8], [538.2, -1730.6], [738, -2120.1], [1636.1, -282.6], [1629.5, -276.7], [1633.9, -278.6], [1624.8, -273.4]];
/** Is it one of them? */
export const acrossLane = (kind: string, x: number, z: number): boolean => kind === 'railing' && RAILS.some(([a, b]) => Math.abs(a! - x) < .3 && Math.abs(b! - z) < .3);

const within = (r: readonly number[], x: number, z: number): boolean => { let side = 0; for (let q = 0; q < r.length; q += 2) { const e = (q + 2) % r.length, s = Math.sign((r[e]! - r[q]!) * (z - r[q + 1]!) - (r[e + 1]! - r[q + 1]!) * (x - r[q]!)); if (s && side && s !== side) return false; side ||= s; } return true; };
const touches = (r: readonly number[], i: number, j: number): boolean => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let k = 0; k < r.length; k += 2) { x0 = Math.min(x0, r[k]!); x1 = Math.max(x1, r[k]!); z0 = Math.min(z0, r[k + 1]!); z1 = Math.max(z1, r[k + 1]!); } return x1 >= i * TILE && x0 < (i + 1) * TILE && z1 >= j * TILE && z0 < (j + 1) * TILE; };

/** The ground of a tile without the parts that lie over a road. */
export function clearGround(i: number, j: number, ground: TileData['ground']): TileData['ground'] {
  const cuts = [...DRY.map((r) => ({ r, mat: GroundMat.Water, up: -1e3, top: 1e3 })), ...KERBLESS.map(({ ring, top }) => ({ r: ring, mat: GroundMat.Paving, up: -1e3, top })), ...STRIPS.map(({ ring, up }) => ({ r: ring, mat: -1, up, top: 1e3 }))].filter(({ r }) => touches(r, i, j)); if (!cuts.length) return ground;
  const { position: P, index: I, normal: N, mat: M } = ground, p = [...P], n = [...(N ?? [])], m = [...(M ?? [])], index: number[] = [];
  for (let k = 0; k < I.length; k += 3) {
    const t = [I[k]!, I[k + 1]!, I[k + 2]!], mat = M?.[t[0]!] ?? 0, mine = cuts.filter((c) => (c.mat < 0 || c.mat === mat) && t.some((v) => p[3 * v + 1]! > c.up) && p[3 * t[0]! + 1]! < c.top); if (!mine.length) { index.push(...t); continue; }
    const vertex = (a: number, b: number, u: number): number => { const v = p.length / 3; for (let q = 0; q < 3; q++) { p.push(p[3 * a + q]! + (p[3 * b + q]! - p[3 * a + q]!) * u); if (N) n.push(n[3 * a + q]!); } m.push(mat); return v; };
    let pieces = [t]; for (const { r } of mine) pieces = pieces.flatMap((piece) => {
      const out: number[][] = []; let rest = piece, turn = 0; for (let q = 0; q < r.length; q += 2) { const e = (q + 2) % r.length; turn += r[q]! * r[e + 1]! - r[e]! * r[q + 1]!; }
      for (let q = 0; q < r.length && rest.length > 2; q += 2) {
        const e = (q + 2) % r.length, side = (v: number): number => Math.sign(turn) * ((r[e]! - r[q]!) * (p[3 * v + 2]! - r[q + 1]!) - (r[e + 1]! - r[q + 1]!) * (p[3 * v]! - r[q]!)), inn: number[] = [], off: number[] = [];
        rest.forEach((a, w) => { const b = rest[(w + 1) % rest.length]!, sa = side(a), sb = side(b); (sa >= 0 ? inn : off).push(a); if (sa >= 0 !== sb >= 0) { const v = vertex(a, b, sa / (sa - sb)); inn.push(v); off.push(v); } });
        if (off.length > 2) out.push(off); rest = inn;
      }
      return rest.length > 2 ? out : [piece];
    });
    for (const l of pieces) for (let q = 2; q < l.length; q++) index.push(l[0]!, l[q - 1]!, l[q]!);
  }
  return { ...ground, position: Float32Array.from(p), index: Uint32Array.from(index), ...(N ? { normal: Float32Array.from(n) } : {}), mat: Uint8Array.from(m) };
}
/** The kerb stones go with the pavement behind them. */
export function clearKerbs(i: number, j: number, kerbs: Float32Array[]): Float32Array[] {
  const cuts = [...KERBLESS.map(({ ring, top }) => ({ r: ring, up: -1e3, top })), ...STRIPS.map(({ ring, up }) => ({ r: ring, up, top: 1e3 }))].filter(({ r }) => touches(r, i, j)); if (!cuts.length) return kerbs;
  return kerbs.flatMap((l) => { const out: number[][] = [[]]; for (let k = 0; k < l.length; k += 3) if (cuts.some(({ r, up, top }) => l[k + 1]! > up && l[k + 1]! < top && within(r, l[k]!, l[k + 2]!))) { if (out.at(-1)!.length) out.push([]); } else out.at(-1)!.push(l[k]!, l[k + 1]!, l[k + 2]!); return out.length === 1 ? [l] : out.filter((o) => o.length > 3).map((o) => Float32Array.from(o)); });
}
/** Is this bit of a bridge one that lies across a street, or beside its ramp over the road? */
export const strayDeck = (x: number, y: number, z: number, paved: boolean): boolean => (paved && KERBLESS.some(({ ring, top }) => y < top && within(ring, x, z))) || overRoad(x, y, z);
/** The same for walls and railings: does it stand on such a strip? `y` is its foot. */
export const overRoad = (x: number, y: number, z: number): boolean => STRIPS.some(({ ring, up }) => y > up && within(ring, x, z));
/** Moves the points of a lane, a turn or a painted line away from a ramp they run along. x at every `step`th number, z at `dz` after it. */
export function besideRamp<T extends Float32Array | number[]>(pts: T, step: 2 | 3): T {
  for (let k = 0; k + step - 1 < pts.length; k += step) for (const { foot: f, push, reach } of BESIDE) {
    const x = pts[k]!, z = pts[k + step - 1]!; if (x < Math.min(f[0]!, f.at(-2)!) - TAPER || x > Math.max(f[0]!, f.at(-2)!) + TAPER || Math.abs(z - f[1]!) > 40) continue; let best = 1e9, d = 0, off = 0, nx = 0, nz = 0;
    for (let q = 0; q + 3 < f.length; q += 2) { const dx = f[q + 2]! - f[q]!, dz = f[q + 3]! - f[q + 1]!, L = Math.hypot(dx, dz), t = ((x - f[q]!) * dx + (z - f[q + 1]!) * dz) / L, side = ((x - f[q]!) * dz - (z - f[q + 1]!) * dx) / L, out = Math.max(0, -t, t - L), score = out + Math.abs(side) * .01; if (score < best) { best = score; d = side; off = out; nx = dz / L; nz = -dx / L; } }
    if (d < -.5 || d > reach || off > TAPER) continue; const u = 1 - off / TAPER, by = push * (1 - Math.max(0, d) / reach) * u * u * (3 - 2 * u); pts[k] = x + nx * by; pts[k + step - 1] = z + nz * by;
  }
  return pts;
}
const TAPER = 14;
/** Is this a road no cab is sent along? */
export const shutRoad = (pts: ArrayLike<number>): boolean => SHUT.some(([x, z]) => { for (let k = 3; k < pts.length; k += 3) { const ax = pts[k - 3]!, az = pts[k - 1]!, dx = pts[k]! - ax, dz = pts[k + 2]! - az, u = Math.min(1, Math.max(0, ((x! - ax) * dx + (z! - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(ax + dx * u - x!, az + dz * u - z!) < 2) return true; } return false; });
