import type { Building, Prop, Tree } from '../../../contracts/tile';
import centre from '../sites/city';
import southwest from '../sites/southwest';
import type { LandmarkSite } from '../landmarks';
import type { Found, Run } from './runs';

const cleared = ([...centre, ...southwest] as LandmarkSite[]).filter(s => s.clear);
/** Outlines of the landmarks that stand (one of their building ids is among the replaced), inside which their models bring their own railings and walls.
 * A tile that has the forecourt and none of the buildings (`beside`) is given the ids of its neighbour. */
const outlines = (replaced: readonly number[], trees = false) => cleared.filter(s => (!trees || s.trees) && replaced.some(id => Object.values(s.tiles).some(ids => ids.includes(id)))).flatMap(s => s.clear!);
function within(x: number, z: number, ring: number[][]): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i], [c, d] = ring[j];
    if (b > z !== d > z && x < (c - a) * (z - b) / (d - b) + a) hit = !hit;
  }
  return hit;
}

/** The palace-side parapets of Admiralty Arch follow two circular wings. Only
 * their baked walls give way. Keep the rest of the boundary of the gardens. */
function archWall(r: Run): boolean {
  if (r.kind !== 'wall') return false;
  const i = r.x.length - 1;
  const x = (r.x[0] + r.x[i]) / 2 + 27.96, z = (r.z[0] + r.z[i]) / 2 + 305.62;
  // In the survey frame of admiralty-arch.py, with v along The Mall.
  const u = .5793 * x + .8151 * z, v = .8151 * x - .5793 * z;
  if (v < 0) return Math.abs(u) < 26 && Math.abs(Math.hypot(u - .26, v + 30.27) - 23.6) < 2;
  return Math.abs(u + 4.56) < 25 && Math.abs(Math.hypot(u + 4.56, v - 30.9) - 24.7) < 2;
}

// Each tile across the memorial has half of the fountain sculpture.
const hasMemorial = (displaced: readonly Building[]) => displaced.some(b => b.id === 554703202 || b.id === 554703205);
const insidePools = (x: number, z: number) => Math.hypot(x + 842.9, z - 260.8) < 27;

/** In the Buckingham Palace survey frame. The map's fence is two metres
 * outside the measured line of piers. Keep the perpendicular returns. */
export function palaceCourt(x: number, z: number, fence = false): boolean {
  const dx = x + 842.9, dz = z - 260.8;
  const u = -.56928 * dx - .82214 * dz, v = -.82214 * dx + .56928 * dz;
  return Math.abs(u) < 72 && (fence ? Math.abs(v - 60) < 1 : v < 62 && v > 0 && Math.hypot(u, v) > 28.6);
}

const CLEARS = new Set<Prop['kind']>(['railing', 'statue', 'hoarding']);
/** The four lion groups and the railings are also baked as generic props. */
export function landmarkProps(props: Prop[], displaced: readonly Building[], replaced: readonly number[] = displaced.map(b => b.id)): Prop[] {
  const gone = outlines(replaced);
  if (gone.length) props = props.filter(p => !CLEARS.has(p.kind) || !gone.some(r => within(p.x, p.z, r)));
  if (!hasMemorial(displaced)) return props;
  return props.filter(p => {
    if (p.kind === 'statue') return !insidePools(p.x, p.z);
    if (p.kind === 'railing') return !palaceCourt(p.x, p.z, true);
    return true;
  });
}

/** A tree the survey saw where the model stands. */
export function landmarkTrees(trees: Tree[], replaced: readonly number[]): Tree[] {
  const gone = outlines(replaced, true);
  return gone.length ? trees.filter(p => !gone.some(r => within(p.x, p.z, r))) : trees;
}

/** Construction sites that the bake fills with an office block. */
const OPEN_SITES = new Set([992157132, 151793298, 450059349]);
/** Nothing stands there, so nothing keeps the daylight and the street lamps out either. */
export function openSites<T extends { buildings: Building[] }>(around: readonly T[], replaced: readonly number[]): readonly T[] {
  if (!replaced.some(id => OPEN_SITES.has(id))) return around;
  return around.map(t => ({ ...t, buildings: t.buildings.filter(b => !OPEN_SITES.has(b.id)) }));
}

/** Garden walls and parapets that a landmark brings itself. */
export function clearWalls(found: Found, replaced: readonly number[]): void {
  const gone = outlines(replaced);
  if (gone.length) found.runs = found.runs.filter(r => (r.kind !== 'wall' && r.kind !== 'odd') || !gone.some(o => r.x.every((x, i) => within(x, r.z[i], o))));
}

/** Keep `gone` intact. The model already supplies the masonry for these runs.
 * Only act on buildings handed over by the loader after a successful fetch. */
export function landmarkWalls(found: Found, displaced: readonly Building[], pave: (b: Building) => void): void {
  if (displaced.some(b => b.id === 168773307 || b.id === 168773305)) {
    found.runs = found.runs.filter(r => !archWall(r));
  }
  if (hasMemorial(displaced)) {
    found.runs = found.runs.filter(r => (r.kind !== 'wall' && r.kind !== 'odd') || !r.x.every((x, i) => insidePools(x, r.z[i])));
  }
  // Pavement runs through the three open arches of the County Fire Office.
  for (const b of displaced) if (b.id === 290406000) pave(b);
  // The bake adds an office block to each open construction site. The street
  // views show low hoardings at Spring Gardens, on the Eye sightline from
  // Belvedere Road and beside the Abbey nave. Close the holes in the ground.
  for (const b of displaced) if (OPEN_SITES.has(b.id)) pave(b);
}
