/** Reads `content/` from disk. */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { loadSimMap } from '../../src/map';
import { fileSource } from '../../src/map/node';
import { findPlace, streetEdges } from '../../src/game/places';
import { join, resolve } from 'node:path';
import type { Character, SimMap } from '../../src/contracts';
import { PLACE_KINDS, slug, type ScriptKind } from '../../src/story/format';
import type { Library, RideScript } from '../../src/story/script';
import { compileCached } from './cache';
import type { Compiled } from './compile';

export type Written = Compiled & { kind: ScriptKind; source: string; file: string };
/** `rides` holds everything playable: story fares, street fares and hut scenes. */
export interface Content { rides: Written[]; characters: Record<string, Character>; places: NonNullable<Library['places']>; prelude: string; problems: { file: string; text: string }[] }
const TEXT_FIELDS = ['id', 'name', 'look', 'voice', 'colour', 'bio'] as const;

export function readContent(root = 'content', only?: string[]): Content {
  const dir = resolve(root), problems: Content['problems'] = [], characters: Record<string, Character> = {};
  const list = (d: string, ext: string): string[] => (existsSync(join(dir, d)) ? readdirSync(join(dir, d)).filter((f) => f.endsWith(ext)).sort() : []);
  for (const f of list('characters', '.json')) {
    const file = `${root}/characters/${f}`, id = f.slice(0, -5);
    try {
      const c = JSON.parse(readFileSync(join(dir, 'characters', f), 'utf8')) as Character;
      for (const k of TEXT_FIELDS) if (typeof c[k] !== 'string' || !c[k].trim()) problems.push({ file, text: `needs "${k}"` });
      if (typeof c.age !== 'number') problems.push({ file, text: 'needs "age", a number' });
      if (c.id !== id) problems.push({ file, text: `"id" must match the file name: ${id}` });
      if (slug(id) !== id) problems.push({ file, text: `file names are written like-this: ${slug(id)}.json` });
      if (c.colour && !/^#[0-9a-f]{6}$/i.test(c.colour)) problems.push({ file, text: '"colour" is a hex colour such as #e8b0c8' });
      characters[id] = c;
    } catch (e) { problems.push({ file, text: `is not valid JSON: ${(e as Error).message}` }); }
  }
  const prelude = readFileSync(join(resolve('content'), 'drive.ink'), 'utf8');
  const read = (d: string, kind: ScriptKind): Written[] => list(d, '.ink').filter((f) => !only?.length || only.includes(f.slice(0, -4))).map((f) => {
    const source = readFileSync(join(dir, d, f), 'utf8'), id = f.slice(0, -4);
    if (slug(id) !== id) problems.push({ file: `${root}/${d}/${f}`, text: `file names are written like-this: ${slug(id)}.ink` });
    return { ...compileCached(id, source, prelude, kind), kind, source, file: `${root}/${d}/${f}` };
  });
  const rides = [...read('rides', 'ride'), ...read('hails', 'hail'), ...read('hut', 'scene')], ids = new Map<string, string>();
  if (dir === resolve('content')) {
    const include = (id: string, kind: ScriptKind, folder: string): void => {
      if (only?.length && !only.includes(id)) return;
      const file = 'src/story/' + folder + '/' + id + '.ink', source = readFileSync(file, 'utf8');
      rides.push({ ...compileCached(id, source, prelude, kind), kind, source, file });
    };
    if (!rides.some((r) => r.script?.scene?.finale)) include('last-page', 'scene', 'hut');
    if (!rides.some((r) => r.script?.ride.epilogue)) include('visiting-hours', 'ride', 'rides');
  }
  for (const r of rides) { const other = ids.get(r.id); if (other) problems.push({ file: r.file, text: `has the same name as ${other}: voice files are named after it, so names must differ` }); ids.set(r.id, r.file); }
  const doors = join(dir, 'places.json'); let places: Content['places'] = [];
  if (existsSync(doors)) try { places = JSON.parse(readFileSync(doors, 'utf8')) as Content['places']; for (const p of places) if (slug(p.id ?? '') !== p.id || !p.name || !p.street || !(PLACE_KINDS as readonly string[]).includes(p.kind) || !(p.at?.[0] > 5e5 && p.at?.[1] > 1.5e5)) problems.push({ file: `${root}/places.json`, text: `"${p.id}" needs an id, a name, a kind, an area, "at" as [easting, northing], and the street to stop on` }); } catch (e) { problems.push({ file: `${root}/places.json`, text: `is not valid JSON: ${(e as Error).message}` }); }
  return { rides, characters, places, prelude, problems };
}
/** Everything that compiles, as the game wants it. */
export const libraryOf = (c: Content): Library => { const of = (k: ScriptKind): RideScript[] => c.rides.flatMap((r) => (r.kind === k && r.script ? [r.script] : [])); return { rides: of('ride'), hails: of('hail'), scenes: of('scene'), characters: c.characters, places: c.places }; };
/** Names on the baked map, or null before there is one. */
export type KnownPlaces = { ids: Set<string>; streets: Set<string> } | null;
/** A few streets baked as a sample know too little to call anybody's place wrong. */
export const isWhole = (map: Pick<SimMap, 'places'> | null): boolean => (map?.places.length ?? 0) > 200;
/** `ids` is everywhere a cab can be sent: the map's list, our own doors, and every street by its name. */
export const placesOf = (map: SimMap | null, doors: Content['places'] = []): KnownPlaces => { if (!map) return null; const streets = new Set(map.graph.names.map(slug)); return { ids: new Set([...map.places.map((p) => p.id), ...doors.flatMap((d) => (findPlace(map, d.id, doors) ? [d.id] : [])), ...[...streets].filter((s) => s && streetEdges(map, s).length)]), streets }; };
export const realMap = async (): Promise<SimMap | null> => { try { return await loadSimMap(fileSource(resolve('public/map'))); } catch { return null; } };
