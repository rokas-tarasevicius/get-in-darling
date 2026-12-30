/** One building from its card, with the houses round it and nothing else, from any eye: a second or two a picture. Driven by `tools/buildings/eye.mjs`. */
import type { CardFile } from '../src/contracts/card';
import type { Front, FrontFile } from '../src/contracts/front';
import type { WeatherState } from '../src/contracts';
import { GroundMat, type Building, type TileData } from '../src/contracts/tile';
import { httpSource, loadManifest, parseTile } from '../src/map';
import { applyCards, cardOf } from '../src/view/city/build/card';
import type { TileSource } from '../src/view/city/source';
import { createCityView } from '../src/view/core';
import type { City } from '../src/view/core/city-view';

/** World metres and metres above datum; angles in degrees, `look` clockwise from grid north, `fov` upright. */
export interface Eye { x: number; y: number; z: number; look: number; pitch: number; fov: number }
interface Ask { x: number; z: number; /** Metres round it that are shown. */ radius?: number; /** Cards to try, instead of what has landed for these tiles. */ cards?: CardFile[] | null; eyes: Eye[]; month?: number; time?: string; size?: [number, number] }

const files = httpSource('/map/'), known = loadManifest(files).then((m) => new Set(m.tiles.map((t) => `${t.i}_${t.j}`))), kept = new Map<string, Promise<TileData | null>>(), landed = new Map<string, Promise<CardFile | null>>(), measured = new Map<string, Promise<Front[]>>();
const tile = (k: string): Promise<TileData | null> => { let p = kept.get(k); if (!p) { p = known.then(async (h) => { if (!h.has(k)) return null; const b = await files(`tiles/${k}.blt`); return parseTile(b instanceof ArrayBuffer ? b : (b.slice().buffer as ArrayBuffer)); }); kept.set(k, p); if (kept.size > 40) kept.delete(kept.keys().next().value!); } return p; };
/** The walls measured from photographs, as the game has them: what is drawn here is what one drives past. */
const frontsOf = (k: string): Promise<Front[]> => { let p = measured.get(k); if (!p) { p = fetch(`/map/fronts/${k}.json`).then(async (r) => { const x = await r.text(); return r.ok && x.startsWith('{') ? (JSON.parse(x) as FrontFile).fronts : []; }).catch(() => []); measured.set(k, p); } return p; };
/** Every picture gets a place of its own, whole sets of tiles further east, so that nothing a worker remembers is in the way. */
let turn = 0, stage: { i: number; j: number; t: TileData } | null = null;
const source: TileSource = async (i, j) => (stage && stage.i === i && stage.j === j ? structuredClone(stage.t) : undefined); // a copy for each: the workers take the buffers away
const city = createCityView(document.querySelector('canvas')!, source, 'high', false) as City, R = Math.PI / 180; Object.assign(city.tiles.set, { near: 0, horizon: 0 }); // middle detail shows all there is to judge, and takes half the time

async function shoot(q: Ask): Promise<string[]> {
  if (!q.eyes.length) return ['data:,'];
  const reach = q.radius ?? 130, I = Math.floor(q.x / 256), J = Math.floor(q.z / 256), all: TileData[] = [], fronts: Front[] = [], t0 = performance.now();
  for (let i = Math.floor((q.x - reach) / 256); i <= Math.floor((q.x + reach) / 256); i++) for (let j = Math.floor((q.z - reach) / 256); j <= Math.floor((q.z + reach) / 256); j++) { const k = `${i}_${j}`, t = await tile(k); if (t) { fronts.push(...await frontsOf(k)); const f = q.cards?.find((c) => c.tile === k) ?? await (landed.get(k) ?? landed.set(k, fetch(`/map/cards/${k}.json?page`).then(async (r) => { const x = await r.text(); return r.ok && x.startsWith('{') ? (JSON.parse(x) as CardFile) : null; }).catch(() => null)).get(k)!); all.push(applyCards(t, f)); } }
  const own = all.find((t) => t.i === I && t.j === J) ?? all[0]; if (!own) return []; const off = 1024 * (1 + (turn = (turn + 7) % 24)), move = (r: Float32Array): Float32Array => { const o = r.slice(); for (let k = 0; k < o.length; k += 2) o[k] += off; return o; };
  const close = (b: Building): boolean => { const r = b.rings[0]; for (let k = 0; k < r.length; k += 2) if (Math.hypot(r[k] - q.x, r[k + 1] - q.z) < reach) return true; return false; }, position = own.ground.position.slice(); for (let k = 0; k < position.length; k += 3) position[k] += off;
  const buildings = all.flatMap((t) => t.buildings).filter((b) => close(b) || cardOf(b)).slice(0, 900).map((b) => { const c = cardOf(b); return { ...b, hero: '', rings: b.rings.map(move), ...(c ? { card: { ...c, from: c.from.map((o) => ({ ...o, rings: o.rings.map(move) })) } } : {}) }; }); // the pieces a card came from too: measured walls are found by where those stand
  stage = { i: I + off / 256, j: J, t: { i: I + off / 256, j: J, ground: { ...own.ground, position, mat: own.ground.mat ?? new Uint8Array(position.length / 3).fill(GroundMat.Asphalt) }, kerbs: [], marks: [], buildings, props: [], trees: [], lamps: [], plates: [], fronts: { v: 1, tile: 'stage', fronts } } };
  const [h, m] = (q.time ?? '12:30').split(':').map(Number), clock = { month: q.month ?? 6, day: 15, weekday: 3, minutes: h * 60 + m, rate: 0 }, weather: WeatherState = { preset: 'cloudy', cloud: .8, rain: 0, snow: 0, fog: 0, wet: 0, puddles: 0, snowCover: 0, leaves: 0, haze: .1, wind: .1, windDir: 0, temperature: 15, lightning: 0 }, focus = { x: q.x + off, z: q.z, y: buildings[0]?.base ?? 5 }, out: string[] = [], [w, hh] = q.size ?? [820, 820];
  // An earlier picture may have asked for this place while nothing stood there, and the workers remember that.
  const anew = (): Promise<void> => city.tiles.redo(stage!.i, stage!.j); await anew();
  city.resize(w, hh, 1); city.update({ clock, weather, focus, time: 0, dt: 1 / 60 }); await city.preload(focus.x, focus.z, 200); const c = city.camera; let t1 = performance.now();
  // On a busy machine the workers may need longer than the city is willing to wait.
  const here = `${stage.i}_${stage.j}`, there = (): boolean => { const t = (city.tiles as unknown as { tiles: Map<string, { state: string; quads: { state: number }[] }> }).tiles.get(here); return t?.state === 'ready' && t.quads.some((k) => k.state === 2) && !t.quads.some((k) => k.state === 1); }; // the houses of its quarters too, or the picture shows an empty field const empty = (): boolean => (city.tiles as unknown as { tiles: Map<string, { state: string }> }).tiles.get(here)?.state === 'empty'; while (!there() && performance.now() - t0 < 45000) { if (empty()) await anew(); await new Promise((f) => setTimeout(f, 120)); await city.preload(focus.x, focus.z, 200); } if (!there()) throw new Error('the street did not come up in 45 s'); t1 = performance.now();
  for (const e of q.eyes) { c.position.set(e.x + off, e.y, e.z); c.rotation.set(e.pitch * R, -e.look * R, 0, 'YXZ'); c.aspect = w / hh; c.fov = e.fov; c.updateProjectionMatrix(); city.cut(); for (let i = 0; i < 7; i++) { city.update({ clock, weather, focus, time: i / 60, dt: 1 / 60 }); city.render(); } out.push(city.renderer.domElement.toDataURL('image/jpeg', .86)); }
  console.log(`shot: ${buildings.length} buildings, city ${Math.round(t1 - t0)} ms, ${q.eyes.length} pictures ${Math.round(performance.now() - t1)} ms`); return out;
}
Object.assign(window, { __cards: { shoot, city, gpu: (() => { const g = city.renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; })(), forget: () => { landed.clear(); measured.clear(); } } });
