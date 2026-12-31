/** The heavy half of starting up: unfolds the map, puts the world in it and has the first street built. Its own download, so the front page does not wait for it. */
import { loadManifest, loadSimMap } from '../map';
import { loadLibrary } from '../story';
import type { Settings, Ui } from '../ui';
import type { Quality } from '../view/contracts';
import { landmarkFiles } from '../view/city/landmarks';
import { shortSighted, wakeCity } from '../view/core';
import { firstBodies } from '../view/people/cast';
import type { Downloads, Wanted } from './downloads';
import { fillHooks } from './hooks';
import type { Hooks } from './hooks-open';
import type { Favour } from './quality';
import type { Wishes } from './query';
import { Session } from './session';
import { Sound } from './sound';
import { READY } from './stage';
import type { Works } from './start';
import { WHERE, type Keeper } from './storage';
import { firstTiles } from './tiles';
import { applyWishes } from './wishes';

export interface PrepareOptions {
  ui: Ui; canvas: HTMLCanvasElement; curtain: HTMLElement; storage: Keeper; downloads: Downloads; wishes: Wishes; hooks: Hooks; base: string; /** A map file by its path under `map/`. */ files(path: string): Promise<ArrayBuffer>; /** Published files by pattern, with their sizes. */ pick(test: RegExp): Wanted[];
  /** The map is open, and the cab has arrived. */ doneMap(): void; doneCab(): void; /** What is going on now, on the front page. */ say(w: Partial<Works>): void; chip: string; quality: Quality; hoped: Quality; suits: Favour; quick: boolean; fixed: boolean; asked: Settings['quality']; onLevel(q: Quality): void; reload(): void;
}
/** Westminster Bridge, where everybody begins. Only a head start for the downloads: if the cab turns out to stand somewhere else, nothing breaks. */
const BRIDGE = { x: 572, z: 339 };

export async function prepare(o: PrepareOptions): Promise<Session> {
  if (o.wishes.reach) shortSighted(o.wishes.reach);
  wakeCity(o.canvas, o.quality); // shaders, textures and workers get going while the map is still on its way
  const { downloads, wishes, ui, say } = o, radius = READY[o.quality].streets;
  const donePeople = downloads.expect('Waking people up', firstBodies.flatMap((b) => o.pick(new RegExp(`^models/people/${b}\\.glb$`)))), doneTraffic = downloads.expect('Putting everybody else in the way', o.pick(/^models\/vehicles\/(?!cab-).*-[12]\.glb$/));
  // The sounds themselves join in when they are ready: a browser that cannot make sense of them may take minutes to say so.
  const sound = new Sound({ storage: o.storage }), library = loadLibrary(), quiet = Promise.race([sound.load(), new Promise((go) => setTimeout(go, 9000))]), manifest = await loadManifest(o.files);
  // The streets where the cab was left are fetched before the map that says so has even arrived.
  const guess = wishes.straight ? null : lastSeen(o.storage), streets = (x: number, z: number): (Wanted & { near?: boolean })[] => { const l = firstTiles(manifest, x, z, radius), files = new Set(landmarkFiles(new Set(l.filter((t) => t.near).map((t) => t.path.slice(10, -4))))); return [...l, ...o.pick(/^models\/landmarks\//).filter((f) => files.has(f.path))]; }, early = guess && streets(guess.x, guess.z); if (early) { downloads.expect('Laying the first streets', early); void downloads.warm(early.map((t) => t.path)); }
  const map = await loadSimMap(o.files); o.doneMap(); mark('map');
  // A different street each time for whoever is only looking, the same one every time for a test that asks for it.
  const session = new Session({ ui, canvas: o.canvas, curtain: o.curtain, map, manifest, files: o.files, library: await library, storage: o.storage, sound, quality: o.quality, hoped: o.hoped, suits: o.suits, quick: o.quick, fixed: o.fixed, asked: o.asked, seed: wishes.seed ?? (Date.now() % 1e9) + 1, crowd: wishes.crowd ?? 1, bot: { temper: wishes.temper, seed: wishes.seed, hails: wishes.hails }, hud: wishes.hud, onLevel: o.onLevel, reload: o.reload });
  mark('world'); if (wishes.straight) applyWishes(session.game, session.world, wishes); if (wishes.camera) session.look(wishes.camera === 'driver' ? 'seat' : wishes.camera); session.bot.on = wishes.bot;
  const at = session.world.cab, first = streets(at.x, at.z); downloads.expect('Laying the first streets', first); fillHooks(o.hooks, session, downloads);

  const parts = session.load(); parts.cab.finally(o.doneCab).catch(() => undefined); parts.people.finally(donePeople).catch(() => undefined); parts.traffic.catch((e) => console.warn('Some vehicles are missing', e)); parts.back.catch(() => undefined);
  void Promise.all([parts.cab, parts.people]).then(() => { session.rehearse(); return parts.traffic; }).then(() => session.rehearse()).catch(() => undefined); // their shaders are made meanwhile
  // Houses go up as their streets arrive. Nobody else needs to be told, but the meter does.
  const around = first.filter((t) => t.near).length || 1, builders = setInterval(() => say({ words: 'Putting the houses up', houses: Math.min(0.97, session.stage.city.stats().tiles / around) }), 120);
  try { await Promise.all([parts.cab, parts.people, parts.streets, quiet]); doneTraffic(); downloads.enough(); await downloads.arrived(); await session.stage.arrive(at); } finally { clearInterval(builders); }
  mark('streets'); say({ words: 'Warming her up', houses: 1 }); session.stage.cut(at); await session.stage.warmUp(); mark('shaders'); say({ paint: 1 }); return session;
}
/** Where the cab stood when the page was last open. */
function lastSeen(storage: Keeper): { x: number; z: number } { try { const [x, z] = JSON.parse(storage.get(WHERE) ?? '[]') as number[]; return Number.isFinite(x) && Number.isFinite(z) ? { x, z } : BRIDGE; } catch { return BRIDGE; } }
/** Where start-up time goes: read them with `performance.getEntriesByType('mark')`, or in `__bl.perf().startup`. */
const mark = (name: string): void => { performance.mark(`start-up ${name}`); };
