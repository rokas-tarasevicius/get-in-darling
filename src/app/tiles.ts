import { TILE, tileKey, tileOf, type MapManifest, type SimMap, type TileData } from '../contracts';
import { parseTile, type MapSource } from '../map';
import beyond from '../map/beyond.json';
import { inSight } from '../view/city/sight';
import type { TileDone, TileJob } from './tile-worker';

/** Tiles come from the network on this thread, where downloads are watched, and are unpacked on another. Without a worker it still works, only less smoothly. */
export class Unpacker {
  private workers: Worker[] = []; private hired = false; private next = 0; private id = 0; private readonly jobs = new Map<number, { file: ArrayBuffer; done(t: TileData): void; failed(e: unknown): void }>();
  constructor(private readonly count = 2, private readonly make: () => Worker = () => new Worker(new URL('./tile-worker.ts', import.meta.url), { type: 'module', name: 'tiles' })) {}
  /** With the first street and not before: the city unpacks its own, so in the game nobody ever asks. */
  private hire(): void {
    if (this.hired) return; this.hired = true;
    try {
      for (let i = 0; i < this.count; i++) {
        const w = this.make(); this.workers.push(w);
        w.onmessage = ({ data }: MessageEvent<TileDone>) => { const job = this.jobs.get(data.id); this.jobs.delete(data.id); if (data.tile) job?.done(data.tile); else job?.failed(new Error(data.error)); };
        w.onerror = (e) => { e.preventDefault(); this.alone(); };
      }
    } catch { this.alone(); }
  }
  unpack(file: ArrayBuffer): Promise<TileData> {
    this.hire(); const w = this.workers[this.next++ % (this.workers.length || 1)]; if (!w) return parseTile(file);
    // The bytes are sent as a copy: if the worker dies, this thread still has them.
    return new Promise((done, failed) => { const id = ++this.id; this.jobs.set(id, { file, done, failed }); w.postMessage({ id, file } satisfies TileJob); });
  }
  /** The workers would not start: do it here, starting with what they were given. */
  private alone(): void { for (const w of this.workers) w.terminate(); this.workers = []; for (const [id, j] of this.jobs) { this.jobs.delete(id); parseTile(j.file).then(j.done, j.failed); } }
  dispose(): void { for (const w of this.workers) w.terminate(); this.workers = []; }
}

declare const __PLAIN__: boolean | undefined;
/** Published with a small file beside each tile for the skyline: `PLAIN=1`, which `npm run release` sets and makes the files for. */
const SLIM = typeof __PLAIN__ !== 'undefined' && __PLAIN__;

/** What the city asks for its streets. `file` is a street as it came over the network, for a city that unpacks it in its own workers. */
export type StreetFiles = ((i: number, j: number) => Promise<TileData | undefined>) & { file(i: number, j: number): Promise<ArrayBuffer | undefined>; plain?(i: number, j: number): Promise<ArrayBuffer | undefined> };
export type Streets = StreetFiles & Pick<SimMap, 'terrain' | 'solidsNear'>;
export const streets = (map: SimMap, manifest: MapManifest, files: MapSource, unpacker: Unpacker): Streets => Object.assign(streetFiles(manifest, files, unpacker), { terrain: map.terrain, solidsNear: map.solidsNear });
/** All the city needs for its houses: the list of tiles, and not the map that the simulation drives on. So they can go up while that one is still on its way. */
export function streetFiles(manifest: MapManifest, files: MapSource, unpacker: Unpacker): StreetFiles {
  const there = new Set(manifest.tiles.map(({ i, j }) => tileKey(i, j))), /** The banks of the river past the edge of the map (`tools/river/beyond.py`): skyline and nothing else. */ past = new Set((beyond as [number, number][]).map(([i, j]) => tileKey(i, j)).filter((k) => !there.has(k)));
  const file = async (i: number, j: number): Promise<ArrayBuffer | undefined> => (there.has(tileKey(i, j)) ? whole(await files(`tiles/${i}_${j}.blt`)) : undefined);
  const read = async (i: number, j: number): Promise<TileData | undefined> => { const f = await file(i, j); return f && unpacker.unpack(f); };
  const plain = async (i: number, j: number): Promise<ArrayBuffer | undefined> => (past.has(tileKey(i, j)) ? whole(await files(`beyond/${i}_${j}.blt`)) : SLIM && there.has(tileKey(i, j)) ? whole(await files(`plain/${i}_${j}.blt`)) : undefined);
  return Object.assign(read, { file, plain });
}
const whole = (b: ArrayBuffer | Uint8Array): ArrayBuffer => (b instanceof ArrayBuffer ? b : (b.slice().buffer as ArrayBuffer));

/** The small files of the skyline that a picture from this point shows, until its streets are there in full. Their sizes are only known to the release: a handful of kilobytes each. */
export const firstPlain = (manifest: MapManifest, x: number, z: number, look: number, slim = SLIM, to = 900): { path: string; bytes: number }[] => (slim ? manifest.tiles.filter(({ i, j }) => { const d = Math.hypot(Math.max(i * TILE - x, 0, x - (i + 1) * TILE), Math.max(j * TILE - z, 0, z - (j + 1) * TILE)); return d < to && inSight(i, j, x, z, look); }).map(({ i, j }) => ({ path: `map/plain/${i}_${j}.blt`, bytes: 6000 })) : []);

/** What has to be there to build the streets within `radius` metres of a point: those tiles, `near`, and the ones around them, whose walls stand against theirs. Nearest first. `look`: the one way the first pictures look, where that is known; what is not in sight then comes behind the front page. */
export function firstTiles(manifest: MapManifest, x: number, z: number, radius: number, look?: number): { path: string; bytes: number; near: boolean }[] {
  const gap = (v: number, i: number): number => Math.max(i * TILE - v, 0, v - (i + 1) * TILE), far = (i: number, j: number): number => Math.hypot(gap(x, i), gap(z, j)), ci = tileOf(x), cj = tileOf(z), n = Math.ceil(radius / TILE) + 2;
  const near = (i: number, j: number): boolean => far(i, j) < radius && (look === undefined || inSight(i, j, x, z, look)), beside = (i: number, j: number): boolean => [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => near(i + a, j + b)));
  return manifest.tiles.filter(({ i, j }) => Math.abs(i - ci) <= n && Math.abs(j - cj) <= n && beside(i, j)).sort((a, b) => far(a.i, a.j) - far(b.i, b.j)).map(({ i, j, bytes }) => ({ path: `map/tiles/${i}_${j}.blt`, bytes, near: near(i, j) }));
}
