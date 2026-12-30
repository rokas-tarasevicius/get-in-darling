/** One camera anywhere in the city, by day or night, for judging walls, bridges and viaducts beside photographs. Driven by `dev/walls.mjs`. */
import { streets, Unpacker } from '../src/app/tiles';
import type { WeatherPreset } from '../src/contracts';
import { httpSource, loadManifest, loadSimMap } from '../src/map';
import { createSimWorld } from '../src/sim/world';
import { StreetView } from '../src/view/city/setpieces';
import { createCityView } from '../src/view/core';
import type { City } from '../src/view/core/city-view';

/** Angles in degrees, `look` clockwise from grid north. `eye` metres above the road, or `y` above datum. `fov` is horizontal. */
interface Eye { x: number; z: number; look: number; eye?: number; y?: number; pitch?: number; fov?: number; month?: number; time?: string; weather?: WeatherPreset; radius?: number; /** Stand on the lowest road here: in an underpass or below a bridge. */ low?: boolean }

const files = httpSource('/map/'), [map, manifest] = await Promise.all([loadSimMap(files), loadManifest(files)]), source = streets(map, manifest, files, new Unpacker());
const bare = Object.assign(async (i: number, j: number) => { const t = await source(i, j); if (t) t.props = t.props.filter((p) => p.kind !== 'parked-van' && p.kind !== 'parked-car'); return t; }, { terrain: map.terrain, solidsNear: map.solidsNear });
const city = createCityView(document.querySelector('canvas')!, bare, 'high', false) as City, world = createSimWorld({ map, seed: 1 }), marks = new StreetView(city), R = Math.PI / 180; city.measure = true;
let last = '';
async function eye(e: Eye): Promise<object> {
  const { x, z, look, eye = 1.6, pitch = 0, fov = 75, month = 6, time = '12:00', weather = 'cloudy' } = e, [h, m] = time.split(':').map(Number), clock = { month, day: 15, weekday: 3, minutes: h * 60 + m, rate: 0 }; world.setClock(clock); world.setWeather(weather, 0);
  const w = { ...world.weather, leaves: 0 }, focus = { x, z, y: world.map.ground(x, z, e.low ? -9 : e.y ?? 60).y }, c = city.camera; city.resize(innerWidth, innerHeight, 1);
  city.update({ clock, weather: w, focus, time: 0, dt: 1 / 60 }); if (last !== `${x},${z}`) { await city.preload(x, z, e.radius ?? 460); last = `${x},${z}`; }
  c.position.set(x, e.y ?? focus.y + eye, z); c.rotation.set(pitch * R, -look * R, 0, 'YXZ'); c.fov = (2 * Math.atan(Math.tan((fov * R) / 2) / c.aspect)) / R; c.updateProjectionMatrix();
  marks.update(world); await Promise.all([marks.bridge.loading, ...marks.river.loading]); marks.update(world); city.cut();
  for (let i = 0; i < 14; i++) { city.update({ clock, weather: w, focus, time: i / 60, dt: 1 / 60 }); marks.update(world); city.render(); if (i % 4 === 3) await new Promise((f) => requestAnimationFrame(f)); }
  return { y: c.position.y, ...city.stats(), debug: city.tiles.debug() };
}
/** The best and the middle graphics time of `n` pictures, with and without what `off` hides. */
async function cost(n = 60): Promise<object> { const g: number[] = []; for (let i = 0; i < n; i++) { city.render(); await new Promise((f) => requestAnimationFrame(f)); const s = city.stats(); if (s.gpuMs) g.push(s.gpuMs); } g.sort((a, b) => a - b); return { best: g[0], mid: g[g.length >> 1], ...city.stats() }; }
Object.assign(window, { __walls: { eye, cost, city, map, world } });
