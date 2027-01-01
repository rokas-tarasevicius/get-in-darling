/**
 * Finds the places the words talk about. In this order: the map's own list, `content/places.json`, any street by its name, and, on a map that does not
 * have it at all (the little ones in tests), a kerb that stands in for it, so the story still happens.
 */
import { ORIGIN_E, ORIGIN_N, headingOf, type P2, type Place, type PlaceKind, type Ride, type SimMap } from '../contracts';
import { hashString } from '../sim/rng';
import { placeInKnot, slug, waitsIn, type Library, type RideScript } from '../story';
import { bookingVia, corners, hailDoors } from './booking';
import { crow, inside, pointAt } from './trip';

/** A door the words need and the map has no name for: easting and northing, and the street a cab should stop on. The same shape as `tools/map/places.json`. */
export interface Door { id: string; name: string; kind: PlaceKind; area: string; at: [number, number]; street: string }
const nice = (id: string): string => id.split('-').map((w) => (w ? w[0].toUpperCase() + w.slice(1) : '')).join(' ');
const watching = new WeakMap<RideScript, string[]>();
/** Every place a script mentions, so the drive can say when we go by. */
export function watchList(s: RideScript): string[] {
  const known = watching.get(s); if (known) return known;
  const out = new Set<string>([...bookingVia(s.ride), ...s.ride.goals.flatMap((g) => (g.kind === 'scenic' ? [g.via] : []))]);
  for (const g of s.ride.goals) if ('action' in g && g.action.startsWith('near-')) out.add(g.action.slice(5));
  for (const u of waitsIn(s)) if (u.kind === 'action' && u.action.startsWith('near-')) out.add(u.action.slice(5));
  for (const u of waitsIn(s)) if ('place' in u) out.add(u.place);
  for (const m of s.ink.matchAll(/"str","\^([a-z0-9-]+)","\/str",\{"x\(\)":"(?:near|been_past)"/g)) out.add(m[1]);
  for (const k of s.knots) { const p = placeInKnot(k); if (p) out.add(p); }
  const list = [...out]; watching.set(s, list); return list;
}
const sentTo = (s: RideScript): string[] => [...s.ink.matchAll(/"str","\^([a-z0-9-]+)","\/str",\{"x\(\)":"reroute"/g)].map((m) => m[1]).filter((p) => p !== 'here');

const byName = new WeakMap<SimMap, Map<string, number[]>>();
/** The parts of a street a cab can use, by the slug of its name. */
export function streetEdges(map: SimMap, id: string): number[] {
  let all = byName.get(map);
  if (!all) { byName.set(map, (all = new Map())); const slugs = map.graph.names.map(slug); for (const e of map.graph.edges) { const s = slugs[e.name]; if (!s || (!e.cab && !e.cabBack) || e.tunnel || e.layer < 0) continue; const l = all.get(s); if (l) l.push(e.id); else all.set(s, [e.id]); } }
  return all.get(id) ?? [];
}
/** A kerb on a street: as near as a cab can stop to `at`, or about half way along it. */
export function kerbOn(map: SimMap, street: string, at?: P2): Place['stop'] | null {
  const { edges } = map.graph, ids = streetEdges(map, street); if (!ids.length) return null;
  const mid = (id: number): { x: number; z: number } => pointAt(edges[id].line ?? edges[id].pts, edges[id].length / 2);
  let to = at; if (!to) { let x = 0, z = 0, n = 0; for (const id of ids) { const m = mid(id), l = edges[id].length; x += m.x * l; z += m.z * l; n += l; } to = { x: x / n, z: z / n }; }
  let best: { id: number; t: number } | null = null, least = Infinity;
  for (const id of ids) {
    const e = edges[id], margin = Math.min(14, e.length * 0.45);
    // A few metres clear of the corners, and a long bit of street before a short one.
    for (let t = margin; t <= e.length - margin + 1e-6; t += Math.max(4, (e.length - margin * 2) / 24)) { const d = crow(pointAt(e.line ?? e.pts, t), to) + (e.length < 30 ? 30 - e.length : 0); if (d < least) { least = d; best = { id, t }; } }
  }
  if (!best) return null;
  const e = edges[best.id], { t } = best, p = pointAt(e.line ?? e.pts, t), side = at ? Math.sign((at.x - p.x) * p.dz - (at.z - p.z) * p.dx) : 1;
  // Pull up on their side of the road if traffic goes that way there, on the left as ever.
  const dir = e.cab && e.cabBack ? (side >= 0 ? 1 : -1) : e.cab ? 1 : -1, fx = p.dx * dir, fz = p.dz * dir, off = Math.max(0, e.width / 2 - 1.25);
  return { x: p.x + fz * off, /* Asked for when somebody goes there: these are all over town, and the ground may still be on its way. */ get y() { return pointAt(e.pts, t).y; }, z: p.z - fx * off, heading: headingOf(fx, fz), edge: e.id, t };
}
/** Knows a place by the map's list, by its door, or by the name of the street. Null when London has no such thing. */
export function findPlace(map: SimMap, id: string, doors: readonly Door[] = []): Place | null {
  const known = map.places.find((p) => p.id === id); if (known) return known;
  const door = doors.find((d) => d.id === id), at = door && { x: door.at[0] - ORIGIN_E, z: ORIGIN_N - door.at[1] }, stop = door ? kerbOn(map, slug(door.street), at) : kerbOn(map, id);
  if (!stop || (at && crow(stop, at) > 250)) return null;
  const e = map.graph.edges[stop.edge]; return { id, name: door?.name ?? map.graph.names[e.name], kind: door?.kind ?? 'street', x: at?.x ?? stop.x, z: at?.z ?? stop.z, area: door?.area ?? map.graph.boroughs[e.borough] ?? '', stop, real: true };
}

/** Crow-flies metres a drive of this many minutes covers: about 12 mph, and roads are a third longer than crows think. */
export const reach = (minutes: number): number => (minutes * 60 * 5.4) / 1.35;

export class Places {
  private readonly byId = new Map<string, Place>(); /** Asked for by the words, but not in this city. */ readonly missing: string[] = []; readonly all: Place[];
  constructor(private readonly map: SimMap, lib: Library) {
    for (const p of map.places) this.byId.set(p.id, p);
    const kerbs = map.places.filter((p) => p.kind !== 'shelter' && p.kind !== 'garage' && inside(map, p.stop.x, p.stop.z, 60)), pool = kerbs.length > 3 ? kerbs : map.places;
    const know = (id: string): boolean => { if (!id || this.byId.has(id)) return true; const p = findPlace(map, id, lib.places); if (p) this.byId.set(id, p); return !!p; };
    const standIn = (id: string, near: P2 | null, metres: number): void => {
      if (know(id)) return;
      // About as far away as the drive is long. On a small map that is as far as it goes, and never next door.
      const pick = near ? [...pool].sort((a, b) => Math.abs(crow(a.stop, near) - metres) - Math.abs(crow(b.stop, near) - metres)).slice(0, Math.max(1, Math.min(6, Math.ceil(pool.length / 4)))) : pool;
      this.byId.set(id, { ...pick[hashString(id) % pick.length], id, name: nice(id), real: false }); this.missing.push(id);
    };
    for (const s of lib.rides) {
      const { pickup, dropoff, minutes } = s.ride, far = reach(minutes || 3); standIn(pickup, this.byId.get(dropoff)?.stop ?? null, far);
      const from = this.byId.get(pickup)!.stop; standIn(dropoff, from, far); const to = this.byId.get(dropoff)!.stop, half = { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 };
      for (const p of [...sentTo(s), ...watchList(s)]) standIn(p, half, 0);
    }
    if (lib.hails.length) for (const door of hailDoors) {
      if (this.byId.has(door.id)) continue;
      const p = findPlace(map, door.id, hailDoors);
      if (p && inside(map, p.stop.x, p.stop.z, 12)) this.byId.set(door.id, p);
    }
    for (const s of lib.hails) for (const p of [...(s.hail?.to ?? []), ...(s.hail?.from ?? []), ...watchList(s)]) know(p);
    this.all = [...this.byId.values()];
  }
  get(id: string, ride?: Ride): Place | undefined {
    const p = this.byId.get(id), corner = ride && corners[ride.id]?.[id];
    if (!Array.isArray(corner) || !p?.real) return p;
    const [street, x, z] = corner, stop = kerbOn(this.map, street, { x, z });
    return stop && Math.hypot(x - stop.x, z - stop.z) < 35 ? { ...p, stop } : p;
  }
}
