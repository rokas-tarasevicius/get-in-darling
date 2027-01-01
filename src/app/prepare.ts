/** The heavy half of starting up: unfolds the map, puts the world in it and has the first street built. Its own download, so the front page does not wait for it. */
import { FRONT_PIECES, GRID, LIVELY, loadManifest, pieceName, pieceNamed } from '../map';
import { addressOf } from '../contracts/sites';
import { FRONT, atOpening } from '../game';
import { loadLibrary } from '../story';
import type { Settings, Ui } from '../ui';
import type { Quality } from '../view/contracts';
import { landmarkFiles, standIns as landmark } from '../view/city/landmarks';
import { fineCanvas, shortSighted, wakeCity } from '../view/core';
import { standIns as cab } from '../view/cab';
import { standIns as people } from '../view/people';
import { firstBodies } from '../view/people/cast';
import { standIns as river } from '../view/river';
import { shapeFile, shapesFor, standIns as traffic } from '../view/traffic';
import type { Downloads, Wanted } from './downloads';
import { fillHooks } from './hooks';
import type { Hooks } from './hooks-open';
import type { Favour } from './quality';
import type { Wishes } from './query';
import { Session } from './session';
import { fetchNow, MapReader } from './map';
import { Sound } from './sound';
import { READY, crewOf, type Crew } from './stage';
import type { Works } from './start';
import { WHERE, type Keeper } from './storage';
import { firstPlain, firstTiles, streetFiles, Unpacker } from './tiles';
import { applyWishes } from './wishes';

export interface PrepareOptions {
  keys: { down(): string[] }; ui: Ui; canvas: HTMLCanvasElement; curtain: HTMLElement; storage: Keeper; downloads: Downloads; wishes: Wishes; hooks: Hooks; base: string; /** A map file by its path under `map/`. `fresh`: whatever lies in a cache. */ files(path: string, fresh?: boolean): Promise<ArrayBuffer>; /** Why nothing comes, in the words for the player. `failing`: some of the map keeps failing. */ why(failing: boolean): string | null; /** Published files by pattern, with their sizes. */ pick(test: RegExp): Wanted[];
  /** A newer version of the game has taken the place of this one while it was loading. */ changed(): void;
  /** The map is open, and the cab has arrived. */ doneMap(): void; doneCab(): void; /** What is going on now, on the front page. */ say(w: Partial<Works>): void; chip: string; quality: Quality; hoped: Quality; suits: Favour; quick: boolean; fixed: boolean; asked: Settings['quality']; onLevel(q: Quality): void; reload(): void;
}
/** Westminster Bridge, where everybody begins. Only a head start for the downloads and the builders: if the cab turns out to stand somewhere else, nothing breaks. */
const BRIDGE = { x: FRONT.x, z: FRONT.z, /** The lens faces the cab, and pressing start turns the cab round: both look to Big Ben. */ look: FRONT.heading + Math.PI };

export async function prepare(o: PrepareOptions): Promise<Session> {
  if (o.wishes.reach) shortSighted(o.wishes.reach);
  const { downloads, wishes, ui, say } = o, radius = READY[o.quality].streets, list = loadManifest(o.files), /* Shaders, textures and workers get going while the map is still on its way, and so do the houses where the cab was left: of the map the city needs the list of tiles and nothing else. */ guess = wishes.straight ? null : lastSeen(o.storage), reader = new MapReader({ file: o.files, now: (path) => fetchNow(addressOf(o.base, `map/${path}`)), changed: o.changed }), bridge = guess?.look !== undefined,
    // Of the map itself everything that is known of the whole city, and the squares round the cab. Whoever begins somewhere by the address bar gets all of it first: nobody knows yet where that is.
    squares = bridge ? FRONT_PIECES.map((p) => pieceNamed(p)) : guess ? reader.pieces.round(guess.x, guess.z, LIVELY) : reader.pieces.round(0, 0), own = new Set(squares.map((k) => `map/${pieceName(k, GRID)}`)); downloads.expect('Unfolding the map', o.pick(/^map\/sim\/\d/).filter((f) => own.has(f.path))); const reading = reader.open(squares); if (o.suits === 'sharp') fineCanvas(); // before the canvas gets its size
  let crew: Crew | null = null; wakeCity(o.canvas, o.quality, list.then((m) => streetFiles(m, o.files, new Unpacker())), guess && { ...guess, radius: READY[o.quality].houses }, /* Their files are still on the way, and what they are drawn with takes longer than the files. The cab and the people are unpacked and dressed before there is a world to put them in. */ (city) => { crew = crewOf(city); crew.cab.load().catch(() => undefined); crew.people.load().catch(() => undefined); return [...landmark(), ...cab(city), ...people(city), ...traffic(city), ...(guess ? river(guess) : [])]; });
  const bodies = firstBodies.flatMap((b) => o.pick(new RegExp(`^models/people/${b}\\.glb$`))), vehicles = o.pick(/^models\/vehicles\/(?!cab-).*-[12]\.glb$/), donePeople = downloads.expect('Waking people up', bodies), everybody = guess?.look === undefined, /* On the bridge only those who are in the picture are waited for, and who that is the world says. */ known = everybody ? downloads.expect('Putting everybody else in the way', vehicles) : null; void downloads.warm([...bodies, ...(everybody ? vehicles : [])].map((f) => f.path));
  // The sound joins in behind the front page: nobody can hear anything before the first click.
  const sound = new Sound({ storage: o.storage }), library = loadLibrary(); void sound.fetch(); reading.catch(() => undefined); const manifest = await list;
  // The streets where the cab was left are fetched before the map that says so has even arrived.
  const streets = (x: number, z: number, look?: number): (Wanted & { near?: boolean })[] => { const l = firstTiles(manifest, x, z, radius, look), files = new Set(landmarkFiles(new Set(l.filter((t) => t.near).map((t) => t.path.slice(10, -4))))); return [...l, ...(look === undefined ? [] : firstPlain(manifest, x, z, look)), ...o.pick(/^models\/landmarks\//).filter((f) => files.has(f.path))]; }, early = guess && streets(guess.x, guess.z, guess.look); if (early) { downloads.expect('Laying the first streets', early); void downloads.warm(early.map((t) => t.path)); }
  const map = await reading; o.doneMap(); mark('map');
  // A different street each time for whoever is only looking, the same one every time for a test that asks for it.
  const session = new Session({ more: () => reader.rest(session.world.cab.x, session.world.cab.z), why: (map) => o.why(map && reader.failing.size > 0), ...(guess ? { at: { x: guess.x, z: guess.z, heading: FRONT.heading } } : {}), ui, canvas: o.canvas, crew, keys: o.keys, curtain: o.curtain, map, manifest, files: o.files, library: await library, storage: o.storage, sound, quality: o.quality, hoped: o.hoped, suits: o.suits, quick: o.quick, fixed: o.fixed, asked: o.asked, seed: wishes.seed ?? (Date.now() % 1e9) + 1, crowd: wishes.crowd ?? 1, bot: { temper: wishes.temper, seed: wishes.seed, hails: wishes.hails }, hud: wishes.hud, onLevel: o.onLevel, reload: o.reload });
  mark('world'); say({ world: 1 }); if (wishes.straight) applyWishes(session.game, session.world, wishes); if (wishes.camera) session.look(wishes.camera === 'driver' ? 'seat' : wishes.camera); session.bot.on = wishes.bot;
  const at = session.world.cab, look = atOpening(at, FRONT) ? BRIDGE.look : undefined, first = streets(at.x, at.z, look); downloads.expect('Laying the first streets', first); fillHooks(o.hooks, session, downloads);

  const shapes = everybody ? undefined : shapesFor(session.world.vehicles, at, o.quality), seen = shapes && new Set(shapes.map(shapeFile)), doneTraffic = known ?? downloads.expect('Putting everybody else in the way', vehicles.filter((f) => seen!.has(f.path))); if (seen) void downloads.warm(seen); say({ counted: true });
  const parts = session.load(shapes); parts.cab.finally(o.doneCab).catch(() => undefined); parts.people.finally(donePeople).catch(() => undefined); parts.traffic.catch((e) => console.warn('Some vehicles are missing', e)); parts.back.catch(() => undefined);
  for (const [k, p] of Object.entries({ cab: parts.cab, people: parts.people, traffic: parts.traffic, houses: parts.streets })) p.then(() => mark(k), () => undefined);
  void Promise.all([parts.cab, parts.people]).then(() => { session.rehearse(); return parts.traffic; }).then(() => session.rehearse()).catch(() => undefined); // their shaders are made meanwhile
  // Houses go up as their streets arrive. Nobody else needs to be told, but the meter does.
  const around = first.filter((t) => t.near).length || 1, builders = setInterval(() => say({ words: 'Putting the houses up', houses: Math.min(0.97, session.stage.city.stats().tiles / around) }), 120);
  try { await Promise.all([parts.cab, parts.people, parts.streets]); doneTraffic(); downloads.enough(); await downloads.arrived(); await session.stage.arrive(at); } finally { clearInterval(builders); }
  mark('streets'); say({ words: 'Warming her up', houses: 1 }); session.rehearse(); /* everybody is where the first picture will find them */ session.stage.cut(at); await session.stage.warmUp(session.world.weather); mark('shaders'); say({ paint: 1 }); return session;
}
/** Where the cab stood when the page was last open. */
function lastSeen(storage: Keeper): { x: number; z: number; /** Only on the bridge is it known which way the first pictures look. */ look?: number } { try { const [x, z] = JSON.parse(storage.get(WHERE) ?? '[]') as number[]; return Number.isFinite(x) && Number.isFinite(z) ? { x, z } : BRIDGE; } catch { return BRIDGE; } }
/** Where start-up time goes: read them with `performance.getEntriesByType('mark')`, or in `__bl.perf().startup`. */
const mark = (name: string): void => { performance.mark(`start-up ${name}`); };
