/** `window.__bl`: the handles that tests, screenshots, films and the curious hold the game by. The address bar takes the same wishes (see `query.ts`). */
import type { WeatherPreset } from '../contracts';
import { page, START } from '../game';
import { applyWishes } from './wishes';
import { cameraOf, findPlace, minutesOf, shiftOf, weatherOf } from './query';
import type { Downloads } from './downloads';
import type { Hooks } from './hooks-open';
import type { Session } from './session';

const middle = (all: number[], at: number): number => { const s = [...all].sort((a, b) => a - b); return s.length ? Math.round(s[Math.min(s.length - 1, Math.floor(s.length * at))] * 100) / 100 : 0; };
const VIEW = { chase: 'chase', bonnet: 'bonnet', driver: 'seat', cinematic: 'cinematic' } as const;

export function fillHooks(h: Hooks, s: Session, downloads: Downloads): void {
  const { game, world, bot } = s, until = async (done: () => boolean): Promise<void> => { while (!done()) await new Promise((go) => setTimeout(go, 30)); };
  Object.assign(h, {
    gpu: s.stage.chip,
    /** Where things stand, as plain data. */
    state: () => {
      const v = game.view.state, c = world.cab, k = world.clock;
      return {
        phase: v.phase, screen: page.screenOf(v), mode: v.mode, paused: v.paused, reading: v.reading, settled: s.settled, clock: { ...k, text: v.clock.text }, weather: world.weather.preset, money: v.money, prompt: v.prompt,
        cab: { x: c.x, y: c.y, z: c.z, heading: c.heading, mph: c.speed * 2.23694, gear: c.gear, surface: c.surface, edge: c.edge, doors: c.doorsOpen, light: c.forHire, comfort: c.comfort }, street: v.nav.street, camera: s.stage.rig.mode,
        fare: v.fare && { ...v.fare }, next: v.shift?.next ?? null, done: v.shift?.done ?? 0, hails: v.hails.length, nav: { purpose: v.nav.purpose, name: v.nav.name, metres: v.nav.metres, pin: v.nav.pin }, line: v.story?.line && { id: v.story.line.id, who: v.story.line.speaker, text: v.story.line.text }, choices: v.story?.choices.map((x) => x.text) ?? [], receipt: v.receipt,
        autopilot: bot.on, plan: bot.plan, lifted: bot.lifted, vehicles: world.vehicles.length, people: world.peds.length, tick: world.tick, pictures: s.pictures,
      };
    },
    /** `teleport('soho')`, `teleport('ritz')` or `teleport(x, z, headingInRadians)`. Resolves when the streets there are built. */
    teleport: async (where: string | number, z?: number, heading = world.cab.heading) => {
      if (game.view.state.phase === 'title') s.begin(() => game.startCruise({ month: world.clock.month, minutes: world.clock.minutes, weather: world.weather.preset }));
      const at = typeof where === 'string' ? findPlace(world.map, where) : { x: where, z: z ?? 0, heading }; if (!at) throw new Error(`No place like ${String(where)}`); s.begin(() => world.placeCab(at.x, at.z, at.heading), at); await until(() => s.settled);
    },
    setTime: (text: string) => { const minutes = minutesOf(text); if (minutes === undefined) throw new Error('Like 23:40'); world.setClock({ minutes }); }, setMonth: (month: number) => { world.setClock({ month }); world.setWeather(world.weather.preset, 0); },
    setWeather: (w: WeatherPreset, seconds = 0) => { if (!weatherOf(w)) throw new Error(`No weather called ${w}`); world.setWeather(w, seconds); },
    setCamera: (mode: string) => { const m = cameraOf(mode); if (!m) throw new Error('chase, bonnet, seat or cinematic'); s.look(VIEW[m]); },
    /** Hands the wheel to the bot, or takes it back. On the front page it starts tonight's shift first. */ autopilot: (on = true) => { if (on && game.view.state.phase === 'title') s.begin(() => (game.view.state.canResume ? game.resume() : game.newGame()), game.view.state.canResume ? undefined : START); bot.on = on; },
    /** One story fare, waiting just up the road. */ startRide: async (id: string) => { await world.map.arrived?.near(0, 0); let ok = false; s.begin(() => { ok = game.startRide(id); }); if (!ok) throw new Error(`No ride called ${id}`); await until(() => s.settled); },
    startShift: async (name: string) => { const x = shiftOf(name); if (!x) throw new Error('Like jan-night'); await world.map.arrived?.near(0, 0); s.begin(() => applyWishes(game, world, { shift: x })); await until(() => s.settled); },
    choose: (i: number) => { const c = game.view.state.story?.choices[i]; if (c) game.choose(c.index); return !!c; }, tear: () => game.tearReceipt(),
    /** Frame times in milliseconds over the last ten seconds or so, and what there was to draw. */
    perf: () => {
      const all = s.costs.slice(-600), gaps = all.map((c) => c.gap), gpu = all.flatMap((c) => (c.gpu === null ? [] : [c.gpu])), mean = gaps.reduce((a, b) => a + b, 0) / (gaps.length || 1), { info } = s.stage.city.renderer, heap = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory, load = s.governor.now;
      return { ...s.stage.city.stats(), fps: mean ? Math.round(10000 / mean) / 10 : 0, frameMs: Math.round(mean * 100) / 100, p50: middle(gaps, 0.5), p95: middle(gaps, 0.95), p99: middle(gaps, 0.99), worst: middle(gaps, 1), simMs: middle(all.map((c) => c.sim), 0.5), cpuMs: middle(all.map((c) => c.cpu), 0.5), cpu95: middle(all.map((c) => c.cpu), 0.95), gpuMs: gpu.length ? middle(gpu, 0.5) : null, gpu95: gpu.length ? middle(gpu, 0.95) : null, every: load.every, scale: Math.round(load.scale * 100) / 100, crowd: Math.round(load.crowd * 100) / 100, level: s.stage.quality, geometries: info.memory.geometries, textures: info.memory.textures, programs: info.programs?.length ?? 0, heapMB: heap ? Math.round(heap.usedJSHeapSize / 1e5) / 10 : null, downloadedMB: Math.round(downloads.bytes / 1e5) / 10, startup: Object.fromEntries(performance.getEntriesByType('mark').filter((m) => m.name.startsWith('start-up ')).map((m) => [m.name.slice(9), Math.round(m.startTime)])) };
    },
    forget: () => { s.costs.length = 0; },
    /** With `?clock=manual`: moves time on by so many seconds and draws one picture. */ step: (seconds = 1 / 60) => s.frame(0, seconds),
    session: s, downloads,
  });
}
