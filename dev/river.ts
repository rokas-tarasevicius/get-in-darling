/** The Thames from any place at any time, with everything on it. Driven by `dev/river.mjs`. */
import { streets, Unpacker } from '../src/app/tiles';
import type { WeatherPreset } from '../src/contracts';
import { httpSource, loadManifest, loadSimMap } from '../src/map';
import { createSimWorld } from '../src/sim/world';
import { StreetView } from '../src/view/city/setpieces';
import { createCityView } from '../src/view/core';
import type { City } from '../src/view/core/city-view';
import type { Quality } from '../src/view/contracts';
import { RiverView } from '../src/view/river';

/** Angles in degrees, `look` clockwise from grid north. `eye` metres above the road, `y` above datum, `over` above the water. `find` looks at the nearest boat of a kind, from `off` metres away at an angle of `side` from her bow. */
interface Eye { x: number; z: number; look: number; eye?: number; y?: number; over?: number; pitch?: number; fov?: number; month?: number; day?: number; time?: string; weather?: WeatherPreset; radius?: number; wait?: number; find?: string; off?: number; side?: number }
const q = new URLSearchParams(location.search), files = httpSource('/map/'), [map, manifest] = await Promise.all([loadSimMap(files), loadManifest(files)]);
const city = createCityView(document.querySelector('canvas')!, streets(map, manifest, files, new Unpacker()), (q.get('q') ?? 'high') as Quality, false) as City, world = createSimWorld({ map, seed: 1 }), marks = new StreetView(city), river = new RiverView(city, '/'), R = Math.PI / 180; city.measure = true;
let last = '', time = 0; await river.load();
const idle = { throttle: 0, brake: 1, steer: 0, handbrake: true, savoy: false, reverse: false, horn: false, boost: false, indicator: null, toggleLight: false } as const;
async function eye(e: Eye): Promise<object> {
  let { x, z, look } = e; const { eye: up = 1.6, pitch = 0, fov = 75, month = 6, day = 15, time: hm = '12:00', weather = 'cloudy', wait = 0 } = e, [h, m] = hm.split(':').map(Number); world.setWeather(weather, 0); world.setClock({ month, day, minutes: h * 60 + m, rate: 0.001 }); for (let i = 0; i < wait * 60; i++) world.step(idle);
  let target: { x: number; z: number; y: number } | null = null; if (e.find) { const [kind, nth = '0'] = e.find.split(':'), b = world.river!.boats.filter((o) => o.kind === kind).sort((p, r) => Math.hypot(p.x - x, p.z - z) - Math.hypot(r.x - x, r.z - z))[+nth]; if (!b) return { none: e.find }; const a = b.heading + (e.side ?? 60) * R, d = e.off ?? 40; x = b.x + Math.sin(a) * d; z = b.z - Math.cos(a) * d; look = Math.atan2(b.x - x, -(b.z - z)) / R; target = b; }
  const clock = { ...world.clock }, w = { ...world.weather, leaves: 0 }, focus = { x, z, y: world.map.ground(x, z, e.y ?? 60).y }, c = city.camera; city.resize(innerWidth, innerHeight, 1);
  city.update({ clock, weather: w, focus, time, dt: 1 / 60 }); if (last !== `${x},${z}`) { await city.preload(x, z, e.radius ?? 460); last = `${x},${z}`; }
  c.position.set(x, target ? target.y + (e.over ?? 6) : e.over !== undefined ? world.river!.level + e.over : e.y ?? focus.y + up, z); c.rotation.set(pitch * R, -look * R, 0, 'YXZ'); c.fov = (2 * Math.atan(Math.tan((fov * R) / 2) / c.aspect)) / R; c.updateProjectionMatrix(); c.updateMatrixWorld();
  marks.update(world); await Promise.all([marks.bridge.loading, ...marks.river.loading]); const f = { clock, weather: w, focus, time, dt: 1 / 60 }; for (let k = 0; k < 30; k++) river.update(world, 1, f); await river.load(); city.cut();
  for (let i = 0; i < 16; i++) { time += 1 / 60; Object.assign(f, { time }); city.update(f); marks.update(world); river.update(world, 1, f); city.render(); if (i % 4 === 3) await new Promise((r) => requestAnimationFrame(r)); }
  return { level: +world.river!.level.toFixed(2), boats: world.river!.boats.length, y: +c.position.y.toFixed(1), at: [Math.round(x), Math.round(z)], ...city.stats() };
}
/** Graphics time with and without the river, in turns: milliseconds, best and middle. */
async function cost(n = 9): Promise<object> {
  const parts = ['all', 'water', 'wash', 'glow', 'boats'], out: Record<string, number[]> = {}, root = city.scene.children.find((o) => o.children.some((k) => k.name === 'river-wash'))!, set = (off: string): void => { root.visible = off !== 'all'; for (const o of root.children) { const k = o.name; if ((off === 'water' && (k === 'river-water' || k === 'river-bed')) || (off === 'wash' && k === 'river-wash') || (off === 'glow' && k === 'river-glow')) o.visible = false; } for (const o of city.scene.children) if (o.name === 'river-boats' && (off === 'boats' || off === 'all')) o.visible = false; };
  const f = { clock: world.clock, weather: world.weather, focus: city.camera.position, time, dt: 1 / 60 }, all = ['none', ...parts], next = (): Promise<unknown> => new Promise((r) => requestAnimationFrame(r));
  for (let i = 0; i < n * all.length; i++) {
    const off = all[(i * 5 + Math.floor(i / all.length)) % all.length]; for (let k = 0; k < 4; k++) { for (const o of root.children) o.visible = true; river.update(world, 1, f); set(off); city.render(); await next(); }
    for (let k = 0; k < 40; k++) { const had = city.times.gpu.length; await next(); (city as unknown as { poll(): void }).poll(); if (city.times.gpu.length === had && k > 6) break; } const t = city.times.gpu.slice(-2); (out[off] ??= []).push(Math.min(...t.map((q) => q.ms)));
  }
  /* and the processor's share */ const js: number[] = []; for (let i = 0; i < 300; i++) { const t = performance.now(); river.update(world, 1, f); js.push(performance.now() - t); } js.sort((a, b) => a - b); (out.processor ??= []).push(js[20], js[150], js[150]);
  return Object.fromEntries(Object.entries(out).map(([k, l]) => { l.sort((a, b) => a - b); return [k, { best: +l[0].toFixed(2), mid: +l[l.length >> 1].toFixed(2) }]; }));
}
Object.assign(window, { __river: { eye, cost, city, map, world, river } });
