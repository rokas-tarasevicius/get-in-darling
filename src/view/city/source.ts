import type { TileData } from '../../contracts/tile';
import { httpSource, loadManifest, type MapSource } from '../../map';
import { fixtureTile } from './fixture';

/**
 * Where tiles come from: whoever mounts the city hands them over, so the game's loading meter sees every byte. With `file` they arrive as they came over
 * the wire and our own workers unpack them; without it they are passed on unpacked. Undefined where there is no tile.
 */
export type TileSource = ((i: number, j: number) => Promise<TileData | undefined>) & { file?(i: number, j: number): Promise<ArrayBuffer | undefined>; /** The same tile with only what the skyline needs, a tenth of the size, where the game was published with those (`tools/map/plain.ts`). */ plain?(i: number, j: number): Promise<ArrayBuffer | undefined> };

/** Straight from the published folder, for the picture page. */
export function mapSource(base: string): TileSource {
  const files: MapSource = httpSource(`${base}map/`), known = loadManifest(files).then((m) => new Set(m.tiles.map((t) => `${t.i}_${t.j}`))), file = async (i: number, j: number): Promise<ArrayBuffer | undefined> => { if (!(await known).has(`${i}_${j}`)) return undefined; const b = await files(`tiles/${i}_${j}.blt`); return b instanceof ArrayBuffer ? b : (b.slice().buffer as ArrayBuffer); };
  return Object.assign(async (i: number, j: number) => { const b = await file(i, j); return b && (await import('../../map')).parseTile(b); }, { file });
}
/** The made-up street, for work without the map. */
export const fixtureSource: TileSource = async (i, j) => fixtureTile(i, j) ?? undefined;
