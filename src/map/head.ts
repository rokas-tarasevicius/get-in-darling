import type { PlaceKind, RoadClass } from '../contracts';
import type { BltHead } from './blt';
import type { PieceGrid } from './pieces';
import type { SolidCounts } from './solids';

/** Header of `sim.blt`. The arrays beside it are listed in `tools/map/bake/simfile.py`. */
export interface SimHead extends BltHead {
  area: string; bounds: [number, number, number, number]; playable: [number, number][];
  /** x0, z0, columns, rows, metres between samples, metres per step. */ terrain: [number, number, number, number, number, number];
  /** A few links as the bake drew them, [id, points], to check `curve.ts` against. */ sample?: [number, [number, number, number][]][];
  /** Ways through a junction that lead round an island and so are not what `curve.ts` works out: [id, x, z, x, z …]. */ bent?: [number, number[]][];
  /** x0, z0, columns, rows, metres per square. */ cells: [number, number, number, number, number];
  names: string[]; boroughs: string[]; postcodes: string[]; classes: RoadClass[];
  signals: [number, number, number, [number, number, number][]][]; cameras: [number, number, number, number][];
  /** Each body of water, smallest first: x0, z0, x1, z1, height of its surface. */ water: [number, number, number, number, number][];
  places: { id: string; name: string; kind: PlaceKind; x: number; z: number; area: string; real: boolean; /** x, y, z, heading, edge, t. */ stop: [number, number, number, number, number, number] }[];
  routes: { ref: string; to: string; night: boolean; steps: number[]; stops: number[] }[];
}
/** Header of `sim/core.blt`: what is known of the whole city at once, and into which squares the rest is cut. */
export interface CoreHead extends SimHead { pieces: PieceGrid; counts: SolidCounts; /** The mark of each square's file (`markOf`): squares and core are fetched one by one, and must not be from two versions of the map. */ marks?: number[] }
