import type { GroundHit, SimMap, Solid } from '../../contracts';

/** Half-metre cells, painted a 64 m block at a time the first time someone needs one. */
const CELL = 0.5, N = 128, SIZE = CELL * N;
/** What fills a cell. A wall ends a pavement, a thing (post, bollard, tree) is stepped round, a house may have a door. */
export const WALL = 1, THING = 2, HOUSE = 4;
/** What a cell is to a person on foot. */
export const FOOT = 1, ROAD = 2, NOWHERE = 3;
/** 0 is the street, 1 the deck of a bridge over it. */
export type Level = 0 | 1;

/** `Surface` to FOOT, ROAD or NOWHERE: none, road, bus lane, cycle lane, crossing, pavement, plaza, grass, water, gravel, setts. */
const UNDERFOOT = [NOWHERE, ROAD, ROAD, ROAD, ROAD, FOOT, FOOT, NOWHERE, NOWHERE, FOOT, ROAD];
/** From just above a kerb to the top of a small person: only what is in this band can be walked into. */
const LOW = 0.3, HIGH = 1.7;

class Block { readonly solid = new Uint8Array(N * N); /** 0 until asked. */ readonly under = new Uint8Array(N * N); constructor(readonly deck: boolean) {} }
const keyOf = (i: number, j: number): number => (i + 32768) * 65536 + (j + 32768);

/** Where feet can go: what is solid at body height and what is underfoot, at street level and on bridges. */
export class Feet {
  private readonly blocks: [Map<number, Block>, Map<number, Block>] = [new Map(), new Map()];
  private readonly lastKey = [NaN, NaN]; private readonly last: Block[] = [];
  /** Blocks with a bridge in them, where `map.surface` cannot say which deck it means. */ private readonly decks = new Set<number>();
  /** Rows of `map.plinths` by block. */ private readonly plinths = new Map<number, number[]>();
  private readonly hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, edge: -1 };

  constructor(private readonly map: SimMap) {
    for (const e of map.graph.edges) if (e.bridge || e.layer !== 0) { const p = e.line ?? e.pts; for (let i = 0; i < p.length; i += 3) for (const a of [-14, 14]) for (const b of [-14, 14]) this.decks.add(keyOf(Math.floor((p[i] + a) / SIZE), Math.floor((p[i + 2] + b) / SIZE))); }
    const p = map.plinths ?? []; for (let q = 0; q < p.length; q += 3) for (let i = Math.floor(p[q + 1]! / N); i <= Math.floor(p[q + 2]! / N); i++) { const k = keyOf(i, Math.floor(p[q]! / N)), l = this.plinths.get(k); if (l) l.push(q); else this.plinths.set(k, [q]); }
  }

  private block(i: number, j: number, level: Level): Block {
    const key = keyOf(i, j); if (key === this.lastKey[level]) return this.last[level];
    let b = this.blocks[level].get(key); if (!b) this.blocks[level].set(key, (b = this.paint(i, j, level)));
    this.lastKey[level] = key; this.last[level] = b; return b;
  }

  /** Height of the ground on a level. */
  private floor(x: number, z: number, level: Level): number { return level ? this.map.ground(x, z, 1e3, this.hit).y : this.map.terrain(x, z); }
  /** Is any part of this solid at body height for someone on that level? On a slope it may be at one end and not the other: then -1, and it is a matter of where. */
  private inTheWay(s: Solid, level: Level): boolean | -1 {
    const { map } = this, r = s.ring, n = r.length >> 1, big = s.maxX - s.minX > 3 || s.maxZ - s.minZ > 3, step = Math.max(1, Math.floor(n / 6));
    let deck = false, low = false, high = false;
    for (let k = big ? -step : -1; k < (big ? n : 0); k += step) {
      const x = k < 0 ? (s.minX + s.maxX) / 2 : r[k * 2], z = k < 0 ? (s.minZ + s.maxZ) / 2 : r[k * 2 + 1], y0 = map.terrain(x, z), y = level ? map.ground(x, z, 1e3, this.hit).y : y0, hit = s.minY < y + HIGH && s.maxY > y + LOW;
      if (hit && level && y - y0 > 1.4) return true;
      if (level && y - y0 > 1.4) deck = true; else if (hit) low = true; else if (s.minY > y) high = true;
    }
    if (!level) return low ? (high ? -1 : true) : high && big && s.minY < this.map.terrain((s.minX + s.maxX) / 2, (s.minZ + s.maxZ) / 2) + 8 ? -1 : false;
    return !deck && low; // something under the bridge does not stop anyone on it
  }

  /** Is it at body height just here? */
  private reaches(s: Solid, x: number, z: number, level: Level): boolean { const y = this.floor(x, z, level); return s.minY < y + HIGH && s.maxY > y + LOW; }

  private paint(bi: number, bj: number, level: Level): Block {
    const b = new Block(level === 1 || this.decks.has(keyOf(bi, bj))), out = b.solid, x0 = bi * SIZE, z0 = bj * SIZE, xs: number[] = [];
    for (const s of this.map.solidsNear(x0 + SIZE / 2, z0 + SIZE / 2, SIZE * 0.7072)) {
      if (s.maxX < x0 || s.minX > x0 + SIZE || s.maxZ < z0 || s.minZ > z0 + SIZE) continue; const way = this.inTheWay(s, level); if (!way) continue;
      const small = s.kind !== 'wall' && s.kind !== 'railing' && s.maxX - s.minX < 1.8 && s.maxZ - s.minZ < 1.8, flag = small ? THING : s.kind === 'building' ? WALL | HOUSE : WALL;
      // On a slope one wall can be at head height at one end and up in the air at the other: then it is asked cell by cell.
      const here = way === true ? null : (i: number, j: number): boolean => this.reaches(s, x0 + (i + 0.5) * CELL, z0 + (j + 0.5) * CELL, level);
      const r = s.ring, n = r.length >> 1, j0 = Math.max(0, Math.floor((s.minZ - z0) / CELL)), j1 = Math.min(N - 1, Math.floor((s.maxZ - z0) / CELL));
      for (let j = j0; j <= j1; j++) {
        const z = z0 + (j + 0.5) * CELL; xs.length = 0;
        for (let a = 0, c = n - 1; a < n; c = a++) { const za = r[a * 2 + 1], zc = r[c * 2 + 1]; if (za > z !== zc > z) xs.push(r[a * 2] + ((r[c * 2] - r[a * 2]) * (z - za)) / (zc - za)); }
        xs.sort((p, q) => p - q);
        for (let k = 0; k + 1 < xs.length; k += 2) { const i1 = Math.min(N - 1, Math.floor((xs[k + 1] - x0) / CELL - 0.5)); for (let i = Math.max(0, Math.ceil((xs[k] - x0) / CELL - 0.5)); i <= i1; i++) if (!here || here(i, j)) out[j * N + i] |= flag; }
      }
      for (let a = 0, c = n - 1; a < n; c = a++) if (Math.max(r[a * 2], r[c * 2]) >= x0 && Math.min(r[a * 2], r[c * 2]) <= x0 + SIZE && Math.max(r[a * 2 + 1], r[c * 2 + 1]) >= z0 && Math.min(r[a * 2 + 1], r[c * 2 + 1]) <= z0 + SIZE) trace(out, flag, (r[a * 2] - x0) / CELL, (r[a * 2 + 1] - z0) / CELL, (r[c * 2] - x0) / CELL, (r[c * 2 + 1] - z0) / CELL, here);
    }
    const p = this.map.plinths; if (p && !level) for (const q of this.plinths.get(keyOf(bi, bj)) ?? []) for (let i = Math.max(0, p[q + 1]! - bi * N); i <= Math.min(N - 1, p[q + 2]! - bi * N); i++) out[(p[q]! - bj * N) * N + i] |= WALL;
    return b;
  }

  /** What is solid here: 0, or some of WALL, THING and HOUSE. Every cell an outline touches counts, so a point in an empty cell is really clear. */
  at(x: number, z: number, level: Level): number {
    const i = Math.floor(x / SIZE), j = Math.floor(z / SIZE);
    return this.block(i, j, level).solid[Math.floor((z - j * SIZE) / CELL) * N + Math.floor((x - i * SIZE) / CELL)];
  }

  /** FOOT, ROAD or NOWHERE. */
  under(x: number, z: number, level: Level): number {
    const i = Math.floor(x / SIZE), j = Math.floor(z / SIZE), b = this.block(i, j, level), ci = Math.floor((x - i * SIZE) / CELL), cj = Math.floor((z - j * SIZE) / CELL), k = cj * N + ci; let u = b.under[k];
    if (!u) {
      const cx = i * SIZE + (ci + 0.5) * CELL, cz = j * SIZE + (cj + 0.5) * CELL;
      b.under[k] = u = UNDERFOOT[b.deck ? this.map.ground(cx, cz, level ? 1e3 : this.map.terrain(cx, cz), this.hit).surface : this.map.surface(cx, cz)] ?? NOWHERE;
    }
    return u;
  }

  /** Can someone walk in a straight line between two points without touching anything solid? */
  clear(x0: number, z0: number, x1: number, z1: number, level: Level): boolean {
    const dx = x1 - x0, dz = z1 - z0, n = Math.ceil(Math.hypot(dx, dz) / 0.25);
    for (let k = 1; k <= n; k++) if (this.at(x0 + (dx * k) / n, z0 + (dz * k) / n, level)) return false;
    return true;
  }
  /** Is there a post, a bollard or a tree in between? */
  things(x0: number, z0: number, x1: number, z1: number, level: Level): boolean { const dx = x1 - x0, dz = z1 - z0, n = Math.ceil(Math.hypot(dx, dz) / 0.2); for (let k = 0; k <= n; k++) if (this.at(x0 + (dx * k) / n, z0 + (dz * k) / n, level) & THING) return true; return false; }
  /** Can they walk there, on the pavement all the way? */
  paved(x0: number, z0: number, x1: number, z1: number, level: Level): boolean {
    const dx = x1 - x0, dz = z1 - z0, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.25));
    for (let k = 0; k <= n; k++) { const x = x0 + (dx * k) / n, z = z0 + (dz * k) / n; if (this.at(x, z, level) & WALL || this.under(x, z, level) !== FOOT) return false; }
    return true;
  }

  /** Paints at most one missing block near a point, so that nobody waits for it later, and forgets the ones left far behind. */
  warm(x: number, z: number, r: number): void {
    const i0 = Math.floor((x - r) / SIZE), i1 = Math.floor((x + r) / SIZE), j0 = Math.floor((z - r) / SIZE), j1 = Math.floor((z + r) / SIZE);
    if (this.blocks[0].size + this.blocks[1].size > 600) { for (const m of this.blocks) for (const k of m.keys()) if (Math.abs((Math.floor(k / 65536) - 32768) * SIZE - x) > 500 || Math.abs(((k % 65536) - 32768) * SIZE - z) > 500) m.delete(k); this.lastKey[0] = this.lastKey[1] = NaN; }
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (!this.blocks[0].has(keyOf(i, j))) { this.block(i, j, 0); return; }
  }
}

/** Marks every cell of a block that a line passes through, or only those that `here` agrees to. Coordinates are in cells. */
const trace = (out: Uint8Array, flag: number, x0: number, z0: number, x1: number, z1: number, here: ((i: number, j: number) => boolean) | null): void => {
  let i = Math.floor(x0), j = Math.floor(z0); const dx = x1 - x0, dz = z1 - z0, si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1, tdx = Math.abs(1 / dx), tdz = Math.abs(1 / dz);
  let tx = dx ? (dx > 0 ? i + 1 - x0 : x0 - i) * tdx : Infinity, tz = dz ? (dz > 0 ? j + 1 - z0 : z0 - j) * tdz : Infinity;
  for (let n = Math.abs(Math.floor(x1) - i) + Math.abs(Math.floor(z1) - j); ; n--) {
    if (i >= 0 && j >= 0 && i < N && j < N && (!here || here(i, j))) out[j * N + i] |= flag;
    if (n <= 0) return;
    if (tx < tz) { i += si; tx += tdx; } else { j += sj; tz += tdz; }
  }
};
