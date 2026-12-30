import type { Clock, WeatherPreset, WeatherState } from '../../contracts';
import { fixtureSource, mapSource, type TileSource } from '../city/source';
import type { Quality } from '../contracts';
import { PRESETS } from '../sky/presets';
import { City } from './city-view';
import { Life } from './demo';
import { YARD, type Lap } from './gpu';
import { shortSighted } from './quality';
import { U } from './shared';

/** The pictures the look is judged by (docs/LOOKS.md). `eye` is metres above the road; `look` a heading in degrees, 0 north, clockwise. */
export interface Shot { x: number; z: number; eye: number; look: number; pitch: number; fov: number; month: number; day: number; time: string; weather: WeatherPreset; tweak?: Partial<WeatherState>; /** Fixed height above Ordnance Datum instead of above the road. */ y?: number }
export const SHOTS: Record<string, Shot> = {
  'soho-rain': { x: -231.5, z: -1014.9, eye: 1.5, look: 234, pitch: 2.5, fov: 54, month: 11, day: 14, time: '23:40', weather: 'rain' },
  'piccadilly-night': { x: -403, z: -659.5, eye: 1.6, look: 281, pitch: 5, fov: 60, month: 12, day: 12, time: '20:30', weather: 'clear', tweak: { wet: .92, puddles: .45 } },
  'regent-dusk': { x: -546, z: -641.6, eye: 1.6, look: 274, pitch: 5, fov: 56, month: 10, day: 29, time: '17:10', weather: 'drizzle' },
  'brewer-day': { x: -463, z: -877.6, eye: 1.6, look: 227, pitch: 3, fov: 54, month: 3, day: 10, time: '11:00', weather: 'cloudy' },
  'shaftesbury-sun': { x: -88, z: -1021.6, eye: 1.6, look: 226, pitch: 4, fov: 56, month: 5, day: 16, time: '15:00', weather: 'clear' },
  'leicester-fog': { x: -24.6, z: -829, eye: 1.6, look: 356, pitch: 4, fov: 56, month: 2, day: 9, time: '06:30', weather: 'fog', tweak: { fog: .62, wet: .85, puddles: .3 } },
  rooftops: { x: -301, z: -1291, eye: 90, look: 142, pitch: -13, fov: 56, month: 6, day: 1, time: '21:15', weather: 'cloudy' },
  doorway: { x: -342.6, z: -1025.8, eye: 1.6, look: 153, pitch: 7, fov: 62, month: 9, day: 8, time: '13:00', weather: 'cloudy' },
  fixture: { x: -262, z: -1039.2, eye: 1.5, look: 270, pitch: 1.5, fov: 55, month: 11, day: 14, time: '23:40', weather: 'rain' },
};
export function parseTime(s: string): number { const [h, m] = s.split(':').map(Number); return (h || 0) * 60 + (m || 0); }

/**
 * One picture of the city, without the game. `?shot=<id>` is one of the standard views; any of `x z look eye pitch fov time month day weather wet puddles fog
 * cloud rain snowCover q dpr drive` changes it. `life`, `traffic` and `people` say how busy the street is, `parked=0` clears the kerbs, `auto=1` lets the view give up resolution, and
 * `shot=lab&lab=<file>` lays out street furniture instead. For timings, `window.__bl.perf()` has the time on the graphics chip.
 */
export async function look(canvas: HTMLCanvasElement, q: URLSearchParams): Promise<void> {
  const hooks: Record<string, unknown> = { ready: false, gpu: 'unknown', state: () => ({}) }; (window as unknown as { __bl: unknown }).__bl = hooks;
  if (q.get('shot') === 'lab') { const info = await (await import('../city/kit/lab')).runLab(canvas, q); Object.assign(hooks, { ready: true, perf: () => info }); return; }
  const num = (k: string, d: number): number => (q.has(k) ? Number(q.get(k)) : d), s = SHOTS[q.get('shot') ?? (q.has('fixture') ? 'fixture' : 'soho-rain')] ?? SHOTS['soho-rain'], fixture = q.get('fixture') === '1' || q.get('shot') === 'fixture';
  if (q.has('reach')) shortSighted(num('reach', 300));
  const map = mapSource(import.meta.env.BASE_URL), bare: TileSource = async (i, j) => { const t = await map(i, j); return t && { ...t, props: t.props.filter((p) => !p.kind.startsWith('parked')) }; }, city = new City(canvas, fixture ? fixtureSource : q.get('parked') === '0' ? bare : map, (q.get('q') as Quality) ?? 'high', q.get('auto') === '1'); city.measure = true; hooks.dbg = () => city.tiles.debug();
  const clock: Clock = { month: num('month', s.month), day: num('day', s.day), weekday: 5, minutes: parseTime(q.get('time') ?? s.time), rate: 0 }, preset = (q.get('weather') as WeatherPreset) ?? s.weather; let weather: WeatherState = { ...PRESETS[preset], ...(q.has('weather') ? {} : s.tweak) }; for (const k of ['wet', 'puddles', 'fog', 'cloud', 'rain', 'snowCover'] as const) if (q.has(k)) weather = { ...weather, [k]: num(k, 0) };
  const pose = { x: num('x', s.x), z: num('z', s.z), eye: num('eye', s.eye), look: (num('look', s.look) * Math.PI) / 180, pitch: (num('pitch', s.pitch) * Math.PI) / 180, fov: num('fov', s.fov) }, drive = num('drive', 0), dpr = num('dpr', 1); let time = 0, last = 0, y: number | null = null;
  const fit = (): void => city.resize(innerWidth, innerHeight, q.has('dpr') ? dpr : devicePixelRatio); fit(); addEventListener('resize', fit);
  const place = (dt: number): void => { pose.x += Math.sin(pose.look) * drive * dt; pose.z -= Math.cos(pose.look) * drive * dt; const g = city.tiles.height(pose.x, pose.z) ?? 22; y = y === null || !drive ? g : y + (g - y) * Math.min(1, dt * 6); const c = city.camera; c.fov = pose.fov; c.position.set(pose.x, (s.y !== undefined && !q.has('eye') ? s.y : y + pose.eye), pose.z); c.rotation.set(pose.pitch, -pose.look, 0, 'YXZ'); };
  const life = q.get('life') === '0' || fixture || q.get('shot') === 'doorway' || q.get('shot') === 'rooftops' ? null : new Life(city), lively = num('life', 1); if (life) await life.load(import.meta.env.BASE_URL, clock, weather, { traffic: num('traffic', 1) * lively, people: num('people', 1) * lively }, pose).catch((e) => { console.error('life', String(e)); });
  const tick = (dt: number): void => { time += dt; place(dt); city.update({ dt, time, clock, weather, focus: { x: pose.x, y: y ?? 0, z: pose.z } }); life?.update({ dt, time, clock, weather, focus: { x: pose.x, y: y ?? 0, z: pose.z } }); city.render(); };
  await city.preload(pose.x, pose.z, num('radius', 420)); if (!q.has('reach') && q.get('soft') !== '1') { tick(1 / 60); await city.sharp; } /* judged by, so with everything in */ for (let i = 0; i < 6; i++) tick(1 / 60);
  const next = (): Promise<void> => { const was = city.pictures; return new Promise((go) => { const look = (): void => { if (city.pictures > was) go(); else setTimeout(look, 2); }; look(); }); }, at = (a: number[], q: number): number => { const s = [...a].sort((x, y) => x - y); return Math.round((s[Math.min(s.length - 1, Math.floor(s.length * q))] ?? 0) * 100) / 100; };
  /**
   * What each part of the picture costs: the best and the middle time, draw calls and triangles. Other programs share the chip, and a short pass finds a gap
   * between them far more often than a whole frame does, so the sum of the best times is the honest total. Several ways of drawing take turns in random
   * order, so all of them meet the same interference.
   */
  const profile = async (n = 60, ways: (() => void)[] = []): Promise<Record<string, unknown>[]> => {
    const w = city.watch, k = Math.max(1, ways.length), laps = Array.from({ length: k }, () => new Map<string, Lap>()), left = Array.from({ length: k }, () => n); for (let i = 0; i < 2 * k; i++) { ways[i % k]?.(); await next(); }
    while (left.some((x) => x > 0)) { const open = left.flatMap((x, t) => (x > 0 ? [t] : [])), t = open[Math.floor(Math.random() * open.length)]; left[t]--; ways[t]?.(); w.laps = laps[t]; w.on = true; await next(); w.on = false; } for (let i = 0; i < 6; i++) { await next(); w.collect(); }
    return laps.map((m) => { const out = Object.fromEntries([...m].map(([name, l]) => [name, { best: at(l.ms, 0), low: at(l.ms, .1), mid: at(l.ms, .5), draws: l.draws, tris: l.triangles }])); return { sum: Math.round(Object.values(out).reduce((a, b) => a + b.best, 0) * 100) / 100, sumLow: Math.round(Object.values(out).reduce((a, b) => a + b.low, 0) * 100) / 100, parts: out }; });
  };
  /**
   * Whole frames on the graphics chip. Other programs make everything on it slower, so before each frame the same piece of work is timed as well, and `clean` is
   * what a frame would take with the chip to ourselves: its time over the yardstick's, times what the yardstick takes on a quiet machine. Ways take turns in
   * random order, as above. This is the number that counts: passes overlap, so theirs do not add up.
   */
  const frames = async (n = 90, ways: (() => void)[] = []): Promise<Record<string, number>[]> => {
    const k = Math.max(1, ways.length), out = Array.from({ length: k }, () => [] as { ms: number; yard: number }[]); city.yard = true; for (let i = 0; i < 2 * k; i++) { ways[i % k]?.(); await next(); }
    while (out.some((x) => x.length < n)) { const open = out.flatMap((x, t) => (x.length < n ? [t] : [])), t = open[Math.floor(Math.random() * open.length)]; ways[t]?.(); city.times.gpu = out[t]; await next(); } city.times.gpu = []; city.yard = false;
    return out.map((all) => { const ms = all.map((x) => x.ms), yard = all.map((x) => x.yard); const middle = (a: number[]): number => { const b = [...a].sort((x, y) => x - y).slice(Math.floor(a.length * .15), Math.ceil(a.length * .7)); return b.reduce((x, y) => x + y, 0) / b.length; }; return { clean: Math.round((middle(ms) / middle(yard)) * YARD * 100) / 100, best: at(ms, 0), low: at(ms, .05), mid: at(ms, .5), yard: at(yard, 0), yardMid: at(yard, .5) }; });
  };
  Object.assign(hooks, { frames, U, view: city, perf: () => city.stats(), profile, teleport: async (x: number, z: number, look = 0) => { Object.assign(pose, { x, z, look: (look * Math.PI) / 180 }); await city.preload(x, z, 420); city.cut(); }, setTime: (t: string) => { clock.minutes = parseTime(t); }, setMonth: (m: number) => { clock.month = m; }, setWeather: (p: WeatherPreset) => { weather = { ...PRESETS[p] }; }, state: () => ({ ...pose, y, clock, weather }) });
  const gl = city.renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'); hooks.gpu = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown';
  let n = 0; city.renderer.setAnimationLoop((t: number) => { const dt = Math.min(.05, last ? (t - last) / 1000 : 1 / 60); last = t; tick(dt); if (++n === num('settle', 40)) hooks.ready = true; });
}
