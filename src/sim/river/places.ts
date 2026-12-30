import type { BoatKind } from '../../contracts/river';
import raw from './places.json';

export interface Pier { id: string; name: string; x: number; z: number; /** Degrees, the long side. */ h: number; l: number; w: number; /** 1 when the river is to the right of `h`. */ side: 1 | -1; kind: string; /** Shore end and pontoon end of every gangway. */ brow: [number, number, number, number][] }
/** Ships that lie there for good: `model` names the drawing, `l` metres over all where the drawing comes in several sizes. */
export interface Ship { id: string; model: string; x: number; z: number; h: number; l?: number }
export const piers = raw.piers as unknown as Pier[], ships = raw.ships as Ship[], barges = raw.barges as { model: BoatKind; x: number; z: number; h: number }[], /** The third number is 1 for the big red barrels. */ buoys = raw.buoys as unknown as [x: number, z: number, barrel?: number][], houseboats = raw.houseboats as unknown as [x: number, z: number, h: number, l: number, w: number][];
/** Fixed jetties on piles: a line, metres wide, height of the deck. */
export const jetties = raw.jetties as unknown as { path: [number, number][]; w: number; y: number }[];
/** Clusters of old timber that hold the Belfast. */
export const dolphins = raw.dolphins as unknown as [x: number, z: number, h: number][];
/** The road bridges from bank to bank: name, one end, the other. */
export const crossings = raw.crossings as unknown as [name: string, ax: number, az: number, bx: number, bz: number][];
export const pierById = new Map(piers.map((p) => [p.id, p]));

/** Metres over all, metres across, metres above the water with masts down. */
export const SIZE: Record<BoatKind, readonly [length: number, width: number, height: number]> = {
  clipper: [38, 9.3, 4.9], cruiser: [37, 9, 4.9], launch: [27, 6, 4.7], rib: [10, 3.2, 3], tug: [26, 8, 6.4], bargebox: [27, 7.4, 4.2], bargesand: [27, 7.4, 3], lighter: [27, 7.4, 2.4], police: [12, 3.9, 4], fireboat: [16, 5, 4.8], lifeboat: [9, 2.9, 3], eight: [18, 6.5, 1.2], sailing: [26, 6.2, 27], firework: [32, 9, 3],
};
/** Metres from the middle of a road bridge to its parapets. */
export const HALF: Record<string, number> = { Battersea: 6, Albert: 6, Chelsea: 10, Vauxhall: 12, Lambeth: 9, Westminster: 13, Waterloo: 13, Blackfriars: 16, Southwark: 8.5, London: 16, Tower: 9 };
