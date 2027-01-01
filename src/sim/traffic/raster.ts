import type { Surface, SimMap, Solid } from '../../contracts';

const N = 128;

type Cells = Uint8Array | Int16Array;
/** Which bits of ground are solid, as a grid of cells painted block by block the first time someone asks. */
export class Raster {
  private readonly blocks = new Map<number, Cells>(); private readonly size: number;
  private lastKey = NaN; private last!: Cells;
  /** `paints` gives the number a thing leaves in its cells, 0 for nothing; the highest stays. `thick` also paints every cell an outline touches, so thin things like railings and bollards are not missed. */
  constructor(protected readonly map: SimMap, readonly cell: number, private readonly paints: (s: Solid) => number, private readonly thick: boolean, private readonly tall = false) { this.size = cell * N; }

  private block(i: number, j: number): Cells {
    const key = (i + 32768) * 65536 + (j + 32768);
    if (key === this.lastKey) return this.last;
    let b = this.blocks.get(key);
    if (!b) this.blocks.set(key, (b = this.paint(i, j)));
    this.lastKey = key; this.last = b;
    return b;
  }

  private paint(bi: number, bj: number): Cells {
    const out = this.tall ? new Int16Array(N * N) : new Uint8Array(N * N), c = this.cell, x0 = bi * this.size, z0 = bj * this.size, xs: number[] = [];
    for (const s of this.map.solidsNear(x0 + this.size / 2, z0 + this.size / 2, this.size * 0.7072)) {
      if (s.temporary) continue; // read live in Driver
      const v = this.paints(s); if (!v) continue;
      const r = s.ring, n = r.length >> 1, j0 = Math.max(0, Math.floor((s.minZ - z0) / c)), j1 = Math.min(N - 1, Math.floor((s.maxZ - z0) / c));
      for (let j = j0; j <= j1; j++) {
        const z = z0 + (j + 0.5) * c; xs.length = 0;
        for (let a = 0, b = n - 1; a < n; b = a++) { const za = r[a * 2 + 1], zb = r[b * 2 + 1]; if (za > z !== zb > z) xs.push(r[a * 2] + ((r[b * 2] - r[a * 2]) * (z - za)) / (zb - za)); }
        xs.sort((p, q) => p - q);
        for (let k = 0; k + 1 < xs.length; k += 2) { const i0 = Math.max(0, Math.ceil((xs[k] - x0) / c - 0.5)), i1 = Math.min(N - 1, Math.floor((xs[k + 1] - x0) / c - 0.5)); for (let i = j * N + i0, end = j * N + i1; i <= end; i++) if (out[i] < v) out[i] = v; }
      }
      if (this.thick) for (let a = 0, b = n - 1; a < n; b = a++) {
        const ax = r[a * 2], az = r[a * 2 + 1], ex = r[b * 2] - ax, ez = r[b * 2 + 1] - az; if (Math.max(ax, ax + ex) < x0 || Math.min(ax, ax + ex) > x0 + this.size || Math.max(az, az + ez) < z0 || Math.min(az, az + ez) > z0 + this.size) continue; const steps = Math.max(1, Math.ceil(Math.hypot(ex, ez) / (c * 0.5)));
        for (let k = 0; k <= steps; k++) { const i = Math.floor((ax + (ex * k) / steps - x0) / c), j = Math.floor((az + (ez * k) / steps - z0) / c); if (i >= 0 && j >= 0 && i < N && j < N && out[j * N + i] < v) out[j * N + i] = v; }
      }
    }
    return out;
  }

  /** The number painted here. */
  at(x: number, z: number): number {
    const i = Math.floor(x / this.size), j = Math.floor(z / this.size);
    return this.block(i, j)[Math.floor((z - j * this.size) / this.cell) * N + Math.floor((x - i * this.size) / this.cell)];
  }
  solid(x: number, z: number): boolean { return this.at(x, z) !== 0; }

  /** Paints at most one missing block near a point, so that nobody waits for it later. */
  warm(x: number, z: number, r: number): void {
    const i0 = Math.floor((x - r) / this.size), i1 = Math.floor((x + r) / this.size), j0 = Math.floor((z - r) / this.size), j1 = Math.floor((z + r) / this.size);
    if (this.blocks.size > 500) { for (const k of this.blocks.keys()) if (Math.abs((Math.floor(k / 65536) - 32768) * this.size - x) > 700 + this.size || Math.abs(((k % 65536) - 32768) * this.size - z) > 700 + this.size) this.blocks.delete(k); this.lastKey = NaN; } // what has been left far behind
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (!this.blocks.has((i + 32768) * 65536 + (j + 32768)) && (this.map.arrived?.here((i + 0.5) * this.size, (j + 0.5) * this.size, this.size * 0.7072) ?? true)) { this.block(i, j); return; }
  }
}

/** The 64 m squares with a bridge or an underpass in them, where looking down from above does not say what somebody is standing on. */
export const deckAt = (x: number, z: number): number => (Math.floor(x / 64) + 32768) * 65536 + Math.floor(z / 64) + 32768;
export const deckCells = (map: SimMap): Set<number> => { const out = new Set<number>(); for (const e of map.graph.edges) if (e.bridge || e.tunnel || e.layer !== 0) { const p = e.line ?? e.pts; for (let i = 0; i < p.length; i += 3) for (const a of [-14, 14]) for (const b of [-14, 14]) out.add(deckAt(p[i] + a, p[i + 2] + b)); } return out; };

/** How high the buildings stand, for "can they see me?". Someone up on a bridge looks over roofs that hide everything from the street. */
export class Skyline extends Raster {
  /** Tops are kept in tenths of a metre above -300 m. Buildings up on legs can be seen under and do not count. */
  constructor(map: SimMap) { super(map, 2, (s) => ((s.kind === 'building' || s.kind === 'wall') && s.minY < map.terrain((s.minX + s.maxX) / 2, (s.minZ + s.maxZ) / 2) + 1 ? Math.max(1, Math.round((s.maxY + 300) * 10)) : 0), false, true); }
  /** True when something at least two samples thick stands between the two points and higher than the line between them. Heights are of the eyes; left out, people on the street. */
  blocked(x0: number, z0: number, x1: number, z1: number, y0 = this.map.terrain(x0, z0) + 1.6, y1 = this.map.terrain(x1, z1) + 1.4): boolean {
    const dx = x1 - x0, dz = z1 - z0, n = Math.ceil(Math.hypot(dx, dz) / (this.cell * 0.8)), a = (y0 + 300) * 10, rise = (y1 - y0) * 10;
    let hits = 0;
    for (let k = 1; k < n; k++) if (this.at(x0 + (dx * k) / n, z0 + (dz * k) / n) > a + (rise * k) / n) { if (++hits >= 2) return true; } else hits = 0;
    return false;
  }
}
export const sightRaster = (map: SimMap): Skyline => new Skyline(map);
/** Everything at street level a vehicle can drive into, parked cars included. Bridges overhead and the walls of underpasses below do not count. */
export const roadRaster = (map: SimMap): Raster => new Raster(map, 0.5, (s) => { const y = map.terrain((s.minX + s.maxX) / 2, (s.minZ + s.maxZ) / 2); return s.minY < y + 2.2 && s.maxY > y + 0.25 ? 1 : 0; }, true);
/** The same for the tops of bridges: parapets, barriers, lamp posts. */
export const deckRaster = (map: SimMap): Raster => { const hit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, edge: -1 }; return new Raster(map, 0.5, (s) => { const x = (s.minX + s.maxX) / 2, z = (s.minZ + s.maxZ) / 2, y = map.ground(x, z, 1e3, hit).y; return y - map.terrain(x, z) > 1.4 && s.minY < y + 2.2 && s.maxY > y + 0.25 ? 1 : 0; }, true); };
/** Everything a person can walk into. */
export const footRaster = (map: SimMap): Raster => new Raster(map, 0.5, () => 1, true);

/** Surfaces that vehicles drive on: road, bus lane, cycle lane, crossing and setts. */
export const isRoad = (s: Surface): boolean => (s >= 1 && s <= 4) || s === 10;
