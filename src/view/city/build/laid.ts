import type { Mark } from '../../../contracts/tile';
import { FLOOR_BLOCK, FLOOR_MARKS, FLOOR_TRUST, FLOOR_TRUST_CELL, type FloorFile } from '../../../contracts/floor';

/**
 * The photographed road under one tile (docs/FLOOR.md), as the worker sees it: how far the photograph counts at any point, and which drawn things on the road
 * give way to it. A drawn thing goes or stays as a whole, so there is never half a letter and never two sets of lines. The pictures are fetched by `city/floor.ts`.
 */

/** A tile's file with its picture of trust unpacked, a byte for each cell. */
export interface FloorSeen { file: FloorFile; trust: Uint8Array }
/** The same with the trust of the eight tiles round about, west to east and in each from north to south, the tile itself in the middle: the map lets a line run on past the edge of its tile. */
export interface FloorRound { own: FloorSeen | null; trust: readonly (Uint8Array | null)[]; /** First points of drawn marks that are left out altogether (`FloorFile.gone`), of all nine. */ gone: readonly (readonly [number, number])[] }
/** What the main thread needs. `y`: height of the road there, so that a street under a bridge does not wear the photograph of the bridge. */
export interface LaidBlock { x: number; z: number; page: number; /** Which quarter of the page. */ at: number; y: number }
export interface LaidOut {
  pages: { file: string; half: string }[]; blocks: LaidBlock[];
  /** A byte for each cell. From 128 to 255: how much of the photograph there is. Below that there is none, and the byte says how near one lies: 127 next to it, 0 far away. The drawn road takes its tone from it. */ map: Uint8Array;
}

const N = FLOOR_TRUST, C = FLOOR_TRUST_CELL, HALF = FLOOR_MARKS / 255;
/** Kinds of marks that the list of `FloorFile.gone` speaks of. A line that begins at the same point is not meant. */ const TWINS: ReadonlySet<Mark['kind']> = new Set(['text', 'arrow', 'cycle', 'stop', 'giveway']);
/** Cells to which the tone of a photograph reaches into the drawn road. */ const REACH = 7;

/** Square metres below which a piece of photograph that lies by itself is left out: one patch of another tone in the middle of a drawn street reads as spilled plaster. */ const LONE = 320;
/** Cells beyond the edge of the tile in which lone pieces are looked for as well, for lines that run on past it. */ const RIM = 48;
/** The same without small lone pieces. What a tile next door goes on with counts as one piece. */
export function joined(f: FloorRound): FloorRound {
  if (!f.trust.some(Boolean)) return f; const W = 3 * N, at = (u: number, v: number): number => f.trust[((u / N) | 0) * 3 + ((v / N) | 0)]?.[(v % N) * N + (u % N)] ?? 0;
  const seen = new Uint8Array(W * W), trust = f.trust.slice(), mine = new Set<number>(), todo: number[] = [];
  for (let v0 = N - RIM; v0 < 2 * N + RIM; v0++) for (let u0 = N - RIM; u0 < 2 * N + RIM; u0++) {
    if (seen[v0 * W + u0] || !at(u0, v0)) continue; todo.length = 0; todo.push(v0 * W + u0); seen[v0 * W + u0] = 1; let whole = 0;
    for (let k = 0; k < todo.length; k++) { const c = todo[k]!, u = c % W, v = (c / W) | 0; if (at(u, v) >= 64) whole++; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const p = u + a, q = v + b, d = q * W + p; if (p < 0 || q < 0 || p >= W || q >= W || seen[d] || !at(p, q)) continue; seen[d] = 1; todo.push(d); } }
    if (whole * C * C >= LONE) continue;
    for (const c of todo) { const u = c % W, v = (c / W) | 0, t = ((u / N) | 0) * 3 + ((v / N) | 0); if (!mine.has(t)) { mine.add(t); trust[t] = trust[t]!.slice(); } trust[t]![(v % N) * N + (u % N)] = 0; }
  }
  return mine.size ? { ...f, trust, own: f.own && trust[4] ? { ...f.own, trust: trust[4] } : f.own } : f;
}

export class Laid {
  private readonly now: Uint8Array;
  constructor(private readonly seen: FloorRound, private readonly ox: number, private readonly oz: number) { this.now = seen.own?.trust.slice() ?? new Uint8Array(N * N); }

  /** 0 to 1: how much photograph there is at a point, or -1 beyond the tiles next door. */
  at(x: number, z: number): number { const u = Math.floor((x - this.ox) / C) + N, v = Math.floor((z - this.oz) / C) + N; if (u < 0 || v < 0 || u >= 3 * N || v >= 3 * N) return -1; const t = this.seen.trust[Math.floor(u / N) * 3 + Math.floor(v / N)]; return t ? t[(v % N) * N + (u % N)]! / 255 : 0; }
  /** The same on average over a rectangle: its middle, the direction it lies in, its length and its width. */
  over(x: number, z: number, dx: number, dz: number, len: number, wide: number): number {
    const a = Math.max(1, Math.ceil(len / .6)), b = Math.max(1, Math.ceil(wide / .6)); let s = 0, n = 0;
    for (let i = 0; i <= a; i++) for (let j = 0; j <= b; j++) { const p = (i / a - .5) * len, q = (j / b - .5) * wide, t = this.at(x + dx * p - dz * q, z + dz * p + dx * q); if (t >= 0) { s += t; n++; } } return n ? s / n : 0;
  }
  /** Something drawn stays here, so the photograph under it goes. */
  clear(x: number, z: number, dx: number, dz: number, len: number, wide: number): void {
    const a = Math.max(1, Math.ceil(len / .25)), b = Math.max(1, Math.ceil(wide / .25));
    for (let i = 0; i <= a; i++) for (let j = 0; j <= b; j++) { const p = (i / a - .5) * len, q = (j / b - .5) * wide, u = Math.floor((x + dx * p - dz * q - this.ox) / C), v = Math.floor((z + dz * p + dx * q - this.oz) / C); if (u >= 0 && v >= 0 && u < N && v < N) this.now[v * N + u] = 0; }
  }

  /** A stretch of a painted line. The baker lays the border of its trust so that it cuts no marking (`FLOOR_MARKS`), so what counts is the spot itself. */
  line(x: number, z: number, dx: number, dz: number, len: number, wide: number): boolean { const t = this.over(x, z, dx, dz, len, wide), gives = t >= HALF; if (!gives && t > 0) this.clear(x, z, dx, dz, len, wide); return gives; }
  /** Does the photograph begin or end somewhere along this stretch? Then it is worth looking at in small steps. */
  mixed(x: number, z: number, dx: number, dz: number, len: number): boolean { const t = this.over(x, z, dx, dz, len, .1); return t > .02 && t < .98; }
  /** Words, arrows, bicycles, a whole zebra: all of it, or none. */
  sign(x: number, z: number, dx: number, dz: number, len: number, wide: number): boolean { const t = this.over(x, z, dx, dz, len, wide), gives = t >= HALF; if (!gives && t > 0) this.clear(x, z, dx, dz, len + .6, wide + .6); return gives; }
  /** Marks that the photograph shows a metre or two further on. */
  gone(k: Mark): boolean { return TWINS.has(k.kind) && this.seen.gone.some(([x, z]) => Math.abs(x - k.pts[0]!) < .07 && Math.abs(z - k.pts[2]!) < .07); }
  /** Trenches, patches, covers and gullies that were made up: the least bit of photograph shows what is really there. */
  invented(x: number, z: number, dx: number, dz: number, len: number, wide: number): boolean { return this.over(x, z, dx, dz, len, wide) > .06; }

  /** For the main thread, if this tile has a photograph of its own. `height`: the road at a point. */
  out(height: (x: number, z: number) => number | null): LaidOut | null {
    const own = this.seen.own; if (!own) return null; const t = this.now, near = new Float32Array(N * N), tmp = new Float32Array(N * N), w = REACH * 2 + 1, map = new Uint8Array(N * N); // two box filters, one along each side, twice
    for (let k = 0; k < t.length; k++) near[k] = t[k]! > 0 ? 1 : 0;
    for (let pass = 0; pass < 2; pass++) { const from = pass ? tmp : near, to = pass ? near : tmp, step = pass ? N : 1, line = pass ? 1 : N; for (let l = 0; l < N; l++) { let s = 0; const o = l * line; for (let k = 0; k < REACH; k++) s += from[o + k * step]!; for (let k = 0; k < N; k++) { if (k + REACH < N) s += from[o + (k + REACH) * step]!; if (k - REACH - 1 >= 0) s -= from[o + (k - REACH - 1) * step]!; to[o + k * step] = s / w; } } }
    for (let k = 0; k < t.length; k++) map[k] = t[k]! > 0 ? 128 + (t[k]! >> 1) : Math.min(127, Math.round(near[k]! * 300));
    const blocks: LaidBlock[] = []; for (const b of own.file.blocks) {
      if (!own.file.pages[b.page]) continue; let y = 0, n = 0; for (let i = 1; i < FLOOR_BLOCK; i += 2) for (let j = 1; j < FLOOR_BLOCK; j += 2) { if (this.at(b.x + i, b.z + j) < .3) continue; const h = height(b.x + i, b.z + j); if (h !== null) { y += h; n++; } }
      if (n) blocks.push({ x: b.x, z: b.z, page: b.page, at: (b.u > 1000 ? 1 : 0) + (b.v > 1000 ? 2 : 0), y: y / n });
    }
    return { pages: own.file.pages, blocks, map };
  }
}
