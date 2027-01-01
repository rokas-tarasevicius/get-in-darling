import type { GroundMade } from './ground';
import type { SolidsMade } from './solids';

/** One square of the map, unpacked: the ground in it and everything one can hit there. */
export interface PieceMade { ground: GroundMade; solids: SolidsMade }
/** Path under `map/` of what is known of the whole city at once: its roads, their names, the places and the lights. */
export const CORE = 'sim/core.blt';
/** x and z of the first square, how many there are from west to east and from north to south, metres along the side of one. */
export type PieceGrid = readonly [x0: number, z0: number, ni: number, nk: number, size: number];
/** The one the files are cut to (`tools/map/cut.ts`), so that the first of them can be asked for before anything has arrived. It begins where it does to have Westminster Bridge, where nearly everybody starts, well inside its squares. */
export const GRID: PieceGrid = [-5888, -4352, 14, 11, 768];
/** What the front page on Westminster Bridge asks for, and the first drive from there as well. Found by `tests/map/first.test.ts`, which also says when they have changed. */
export const FRONT_PIECES: readonly string[] = ['8_5', '8_6', '9_5', '7_5', '7_6', '9_4', '8_4', '9_6'];
/** Metres round the cab in which streets are driven on and walked about in, and may be asked about in the next moment. */
export const LIVELY = 900;
/** Traffic is about as far off as this. A road that comes so close is needed from end to end, and some lead on to a square far away. */
const ROADS = 400;
/** Roads longer than this may do so. */ export const LONG = 200;
export const pieceNamed = (name: string, [, , ni]: PieceGrid = GRID): number => { const [i, k] = name.split('_').map(Number); return k * ni + i; };
export const pieceName = (k: number, [, , ni]: PieceGrid): string => `sim/${k % ni}_${Math.floor(k / ni)}.blt`;

/**
 * The detail of the map, square by square, as it arrives. The streets round the cab come first and the rest while somebody drives. Whoever asks about a square that is not here yet
 * never gets a guess: it is fetched on the spot (`late`), and everything stands still for that moment.
 */
export class Pieces {
  private readonly all: (PieceMade | undefined)[]; private readonly waiting = new Set<() => void>(); private left: number; /** How many had to be fetched on the spot. */ missed = 0;
  constructor(readonly grid: PieceGrid, private readonly late: (k: number) => PieceMade = (k) => { throw new Error(`${pieceName(k, grid)} is not here yet`); }) { this.left = grid[2] * grid[3]; this.all = new Array(this.left); }

  get count(): number { return this.all.length; }
  get whole(): boolean { return this.left === 0; }
  has(k: number): boolean { return this.all[k] !== undefined; }
  put(k: number, made: PieceMade): void { if (this.all[k]) return; this.all[k] = made; this.left--; for (const f of [...this.waiting]) f(); }
  /** They belong to another map after all. */ clear(): void { this.all.fill(undefined); this.left = this.all.length; }
  /** By its number. */
  get(k: number): PieceMade { const p = this.all[k]; if (p) return p; this.missed++; const made = this.late(k); this.put(k, made); return this.all[k]!; }
  /** The square a point is in, or -1 beyond the edge of the map. */
  of(x: number, z: number): number { const [x0, z0, ni, nk, size] = this.grid, i = Math.floor((x - x0) / size), k = Math.floor((z - z0) / size); return i < 0 || k < 0 || i >= ni || k >= nk ? -1 : k * ni + i; }

  /** The squares under a line of x,y,z triples that have not arrived. */
  missing(line: ArrayLike<number>, out = new Set<number>()): Set<number> { if (this.left) this.walk(line, (x, z) => { const k = this.of(x, z); if (k >= 0 && !this.all[k]) out.add(k); return true; }); return out; }
  under(line: ArrayLike<number>, r = 0): boolean { return this.left === 0 || this.walk(line, (x, z) => (r ? this.here(x, z, r) : this.all[this.of(x, z)] !== undefined || this.of(x, z) < 0)); }
  /** Goes along a line in steps that miss no square, for as long as `fn` says yes. */
  private walk(p: ArrayLike<number>, fn: (x: number, z: number) => boolean): boolean {
    const step = this.grid[4] / 8; for (let i = 0; i < p.length; i += 3) { const x = p[i], z = p[i + 2], n = i ? Math.ceil(Math.hypot(x - p[i - 3], z - p[i - 1]) / step) : 1; for (let j = 1; j <= n; j++) { const f = 1 - j / n; if (!fn(i ? x + (p[i - 3] - x) * f : x, i ? z + (p[i - 1] - z) * f : z)) return false; } } return true;
  }
  /** Calls `again` each time one of these has arrived, until it says that none is missing any more. */
  follow(late: Set<number>, again: () => Set<number>): void { const look = (): void => { for (const k of late) if (this.all[k]) { late = again(); if (!late.size) this.waiting.delete(look); return; } }; this.waiting.add(look); }

  /** The lines of the long roads, once they are known. */ long: readonly Float32Array[] = [];
  /** What is missing under the long roads that come close to a point. */
  private beyond(x: number, z: number, r: number): Set<number> {
    const out = new Set<number>(); if (!this.left || r < ROADS || r === Infinity) return out;
    for (const p of this.long) for (let i = 3; i < p.length; i += 3) { const dx = p[i] - p[i - 3], dz = p[i + 2] - p[i - 1], t = Math.max(0, Math.min(1, ((x - p[i - 3]) * dx + (z - p[i - 1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(p[i - 3] + dx * t - x, p[i - 1] + dz * t - z) < ROADS) { this.missing(p, out); break; } } return out;
  }
  /** Those that reach into a circle, nearest first. */
  round(x: number, z: number, r = Infinity): number[] {
    const [x0, z0, ni, , size] = this.grid, away = (k: number): number => { const a = x0 + (k % ni) * size, b = z0 + Math.floor(k / ni) * size; return Math.hypot(Math.max(a - x, 0, x - a - size), Math.max(b - z, 0, z - b - size)); };
    const out: [number, number][] = []; for (let k = 0; k < this.all.length; k++) { const d = away(k); if (d <= r) out.push([d, k]); } return out.sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, k]) => k);
  }
  here(x: number, z: number, r: number): boolean {
    if (this.whole) return true; const [x0, z0, ni, nk, size] = this.grid, i1 = Math.min(ni - 1, Math.floor((x + r - x0) / size)), k1 = Math.min(nk - 1, Math.floor((z + r - z0) / size));
    for (let k = Math.max(0, Math.floor((z - r - z0) / size)); k <= k1; k++) for (let i = Math.max(0, Math.floor((x - r - x0) / size)); i <= i1; i++) if (!this.all[k * ni + i]) { const a = x0 + i * size, b = z0 + k * size; if (Math.hypot(Math.max(a - x, 0, x - a - size), Math.max(b - z, 0, z - b - size)) <= r) return false; } return !this.beyond(x, z, r).size;
  }
  /** Resolves when everything in a circle has arrived. */
  near(x: number, z: number, r = Infinity): Promise<void> {
    const need = [...this.round(x, z, r), ...this.beyond(x, z, r)], done = (): boolean => need.every((k) => this.all[k]); if (done()) return Promise.resolve();
    return new Promise((go) => { const look = (): void => { if (done()) { this.waiting.delete(look); go(); } }; this.waiting.add(look); });
  }
}
