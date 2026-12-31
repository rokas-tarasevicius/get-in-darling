/** The stations' studio: one camera anywhere, and entrances that have not landed yet. The station surveyors kept it open while they worked. */
import { streets, Unpacker } from '../src/app/tiles';
import type { WeatherPreset } from '../src/contracts';
import type { Entrance } from '../src/contracts/stations';
import { httpSource, loadManifest, loadSimMap } from '../src/map';
import { mouth, STATIONS } from '../src/map/stations';
import { createSimWorld } from '../src/sim/world';
import { createCityView } from '../src/view/core';
import type { City } from '../src/view/core/city-view';

/** Angles in degrees, `look` clockwise from grid north, `eye` metres above the ground, `fov` upright. */
interface Eye { x: number; z: number; look: number; eye?: number; pitch?: number; fov?: number; month?: number; time?: string; weather?: WeatherPreset; radius?: number; /** Entrances as they are to be, by id; a new id is added. */ with?: Entrance[]; /** Hide parked cars. */ bare?: boolean }

const files = httpSource('/map/'), [map, manifest] = await Promise.all([loadSimMap(files), loadManifest(files)]), source = streets(map, manifest, files, new Unpacker());
let trial = new Map<string, Entrance>(); const key = (e: Entrance): string => { const m = mouth(e); return `${Math.floor(m.x / 256)}_${Math.floor(m.z / 256)}`; };
const own = Object.assign(async (i: number, j: number) => { const t = await source(i, j); if (t) { t.props = t.props.filter((p) => p.kind !== 'parked-van' && p.kind !== 'parked-car'); const k = `${i}_${j}`; t.stations = [...STATIONS.entrances.filter((e) => !trial.has(e.id)), ...trial.values()].filter((e) => e.kind !== 'none' && key(e) === k); } return t; }, { terrain: map.terrain, solidsNear: map.solidsNear });
const city = createCityView(document.querySelector('canvas')!, own, 'high', false) as City, world = createSimWorld({ map, seed: 1 }), R = Math.PI / 180;
let last = '', worn = '';
async function eye(e: Eye): Promise<object> {
  const { x, z, look, eye = 1.6, pitch = 0, fov = 60, month = 6, time = '12:00', weather = 'cloudy' } = e, [h, m] = time.split(':').map(Number), clock = { month, day: 15, weekday: 3, minutes: h * 60 + m, rate: 0 }; world.setClock(clock); world.setWeather(weather, 0);
  const now = JSON.stringify(e.with ?? []); if (now !== worn) { const tiles = new Set([...trial.values(), ...(e.with ?? []), ...STATIONS.entrances.filter((q) => trial.has(q.id) || e.with?.some((w) => w.id === q.id))].map(key)); trial = new Map((e.with ?? []).map((q) => [q.id, q])); worn = now; for (const t of tiles) await city.tiles.redo(...(t.split('_').map(Number) as [number, number])); last = ''; }
  const w = { ...world.weather, leaves: 0 }, focus = { x, z, y: world.map.ground(x, z, 60).y }, c = city.camera; city.resize(innerWidth, innerHeight, 1);
  city.update({ clock, weather: w, focus, time: 0, dt: 1 / 60 }); const at = `${x},${z}`; if (last !== at) { await city.preload(x, z, e.radius ?? 110); last = at; }
  // the lettering comes from a painter of its own: wait for it, or the boards are bare
  const q = city.tiles as unknown as { signs: unknown[]; inks: unknown[]; scribe: { busy: number } }; for (let i = 0; i < 250; i++) { city.update({ clock, weather: w, focus, time: 0, dt: 1 / 60 }); if (!q.signs.length && !q.inks.length && !q.scribe.busy) break; await new Promise((f) => setTimeout(f, 12)); }
  c.position.set(x, focus.y + eye, z); c.rotation.set(pitch * R, -look * R, 0, 'YXZ'); c.fov = fov; c.updateProjectionMatrix(); city.cut();
  for (let i = 0; i < 12; i++) { city.update({ clock, weather: w, focus, time: i / 60, dt: 1 / 60 }); city.render(); if (i % 4 === 3) await new Promise((f) => requestAnimationFrame(f)); }
  return { y: c.position.y, ...city.stats() };
}
Object.assign(window, { __stations: { eye, city, map, world, STATIONS } });
