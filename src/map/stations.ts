import file from '../../content/stations.json';
import type { Entrance, Station, StationFile } from '../contracts/stations';

/** All stations and their ways in. */
export const STATIONS = file as unknown as StationFile;
const names = new Map(STATIONS.stations.map((s) => [s.id, s]));
export const stationOf = (e: Entrance): Station | undefined => names.get(e.station);
/** Do people go in and out here on foot? Also where the door is part of a model and not drawn by us. */
export const inUse = (e: Entrance): boolean => (e.kind !== 'none' && e.kind !== 'lift') || !!e.model;
/** Middle of the mouth, and the way out of it. */
export function mouth(e: Entrance): { x: number; z: number; nx: number; nz: number; wide: number } {
  const dx = e.b[0] - e.a[0], dz = e.b[1] - e.a[1], wide = Math.hypot(dx, dz) || 1; return { x: (e.a[0] + e.b[0]) / 2, z: (e.a[1] + e.b[1]) / 2, nx: -dz / wide, nz: dx / wide, wide };
}
const tiles = new Map<string, Entrance[]>();
for (const e of STATIONS.entrances) { if (e.kind === 'none') continue; const m = mouth(e), k = `${Math.floor(m.x / 256)}_${Math.floor(m.z / 256)}`; (tiles.get(k) ?? tiles.set(k, []).get(k)!).push(e); }
/** The ways in whose mouth lies in this tile. */
export const entrancesIn = (i: number, j: number): readonly Entrance[] => tiles.get(`${i}_${j}`) ?? [];

/** What a cab or a foot meets there: the walls of a well with the hole between them, a pavilion, a lift. A doorway in a wall is only a doorway. `l` and `w` are half its length and width. */
export interface StationPart { x: number; z: number; heading: number; l: number; w: number; high: number; kind: 'wall' | 'building' }
/** Monuments of the stations that come as models of their own (`src/view/city/sites/stations.ts`): the two pedestals of the Victory Arch at Waterloo, and the Eleanor Cross before Charing Cross. */
const MONUMENTS: StationPart[] = [
  { x: 1013.4, z: -4.5, heading: -.082, l: 1.9, w: 2.3, high: 9, kind: 'building' }, { x: 998.8, z: -5.7, heading: -.082, l: 1.9, w: 2.3, high: 9, kind: 'building' },
  { x: 199.7, z: -500.2, heading: .1, l: 2.2, w: 2.2, high: 21, kind: 'building' },
];
export function stationParts(): StationPart[] {
  return MONUMENTS.concat(STATIONS.entrances.flatMap((e) => {
    if (e.kind === 'none' || e.kind === 'front') return []; const m = mouth(e), edge = e.kind === 'stair' ? .24 : 0;
    const s = (e.skew ?? 0) / 2 / m.wide; return [{ x: m.x - (m.nx * (e.deep + edge)) / 2 + (e.b[0] - e.a[0]) * s, z: m.z - (m.nz * (e.deep + edge)) / 2 + (e.b[1] - e.a[1]) * s, heading: Math.atan2(m.nx, -m.nz), l: (e.deep + edge) / 2, w: m.wide / 2 + edge, high: e.kind === 'stair' ? Math.max(.5, e.wall?.high ?? 1.1) : e.roof?.top ?? 3.2, kind: e.kind === 'stair' ? 'wall' as const : 'building' as const }];
  }));
}
/** Nine points over a footprint, for asking what it stands on. */
export const footprint = (p: StationPart): [number, number][] => [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b): [number, number] => { const fx = Math.sin(p.heading), fz = -Math.cos(p.heading); return [p.x + fx * p.l * a * .94 - fz * p.w * b * .94, p.z + fz * p.l * a * .94 + fx * p.w * b * .94]; }));
/** Lies this point where a stair, a pavilion or a lift stands, or closer to it than `edge` metres, the step before its mouth included? */
export function onStation(list: readonly Entrance[], x: number, z: number, edge: number): boolean {
  return list.some((e) => { if (e.kind === 'none' || e.kind === 'front') return false; const w = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]) || 1, tx = (e.b[0] - e.a[0]) / w, tz = (e.b[1] - e.a[1]) / w, dx = x - e.a[0], dz = z - e.a[1], v = dx * tz - dz * tx, u = dx * tx + dz * tz - (v * (e.skew ?? 0)) / Math.max(.5, e.deep); return u > -edge && u < w + edge && v > -edge && v < e.deep + edge; });
}
/** A railing that the map has round a stair, or across its mouth: the stair brings its own. `half` is half its length; `heading` is the way it faces. */
export const strayRail = (list: readonly Entrance[], x: number, z: number, heading: number, half: number): boolean => onStation(list, x, z, 1.4) || (half < 4 && [-half, half].some((h) => onStation(list, x + Math.cos(heading) * h, z + Math.sin(heading) * h, .9)));
