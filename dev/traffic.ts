import { NO_INPUT, type CabInput, type Clock, type PeopleSystem, type Place, type SimMap, type SimWorld, type SystemHost, type TrafficSystem, type Vehicle, type VehicleKind, type WeatherPreset } from '../src/contracts';
import { weekdayOf } from '../src/sim/clock';
import { pointBox } from '../src/sim/traffic/geom';
import type { Streets } from '../src/sim/traffic/api';
import { TICK, createSimWorld } from '../src/sim/world';
import { Checks } from './traffic-checks';
import { Painter, type Pick, type Show } from './traffic-draw';
import { Ground, type View } from './traffic-ground';
import { Hud, SPEEDS, WEATHERS, clockText, timeText, type Desk, type Settings, type Stats } from './traffic-hud';
import { Plan, laneAt, openMap } from './traffic-map';
import { Effects, Motion } from './traffic-motion';
import { Pilot, StandIns, gameDriver, type AutoDriver } from './traffic-pilot';
import { Sheet } from './traffic-sheet';

/**
 * A view of the streets from above, for watching the traffic and the people and catching them misbehaving.
 * Everything it can be told by hand it can also be told in the address, and scripts drive it through `window.__bl`.
 */
const q = new URLSearchParams(location.search), num = (k: string, d: number): number => { const v = q.get(k); return v && Number.isFinite(Number(v)) ? Number(v) : d; }, clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v)), wait = (ms = 0): Promise<void> => new Promise((ok) => setTimeout(ok, ms));
const minutesOf = (t: string | null, d: number): number => { const m = t?.match(/^(\d{1,2}):(\d{2})$/); return m ? Number(m[1]) * 60 + Number(m[2]) : d; }, pointOf = (t: string | null): number[] | null => { const p = t?.split(',').map(Number); return p && p.length >= 2 && p.every(Number.isFinite) ? p : null; };

const TRAFFIC = import.meta.glob('/src/sim/traffic/index.ts'), PEOPLE = import.meta.glob('/src/sim/people/index.ts');
/** Loads one of the plug-in systems, or says why not, so that a half-saved file elsewhere does not take the page down. */
async function plugin<T>(files: Record<string, () => Promise<unknown>>, name: string): Promise<{ make?: (h: SystemHost) => T; note: string }> {
  for (const load of Object.values(files)) try { const f = ((await load()) as Record<string, unknown>)[name]; return typeof f === 'function' ? { make: f as (h: SystemHost) => T, note: '' } : { note: `${name} is not exported` }; } catch (e) { return { note: `${name} did not load: ${String((e as Error).message ?? e)}` }; }
  return { note: '' };
}

const canvas = document.getElementById('view') as HTMLCanvasElement, ctx = canvas.getContext('2d', { alpha: false })!;

class App implements Desk {
  world!: SimWorld; checks!: Checks; effects!: Effects; streets: Streets | null = null; ready = false; error = ''; driverNote = ''; zoom = clamp(num('zoom', 8), 0.4, 48); fps = 60; rate = 1;
  readonly settings: Settings = { seed: num('seed', 1), speed: SPEEDS.includes(num('speed', 1)) ? num('speed', 1) : clamp(num('speed', 1), 0.05, 32), paused: q.get('paused') === '1', cab: (['parked', 'auto', 'keys'] as const).find((m) => m === q.get('cab')) ?? 'parked', trails: q.get('trails') === '1', labels: q.get('labels') === '1', names: q.get('names') !== '0' };
  readonly pins: Pick[] = []; followed: Pick | null = { kind: 'cab', id: 0 }; readonly held = new Set<string>();
  private readonly plan: Plan; private readonly ground: Ground; private motion!: Motion; private painter!: Painter; private auto: AutoDriver | null = null; private pilot: AutoDriver | null = null; private standIns: StandIns | null = null; private hud: Hud | null = null;
  private readonly cam = { x: 0, z: 0, zoom: 8 }; private owed = 0; private readonly spent: { at: number; ms: number }[] = []; private ghost: Show['ghost'] = null; private blurred = 0; private readonly systems: { traffic?: (h: SystemHost) => TrafficSystem; people?: (h: SystemHost) => PeopleSystem }; /** What did not load or start, for the banner and for scripts. */ notes: string[] = [];

  constructor(readonly map: SimMap, traffic: Awaited<ReturnType<typeof plugin<TrafficSystem>>>, people: Awaited<ReturnType<typeof plugin<PeopleSystem>>>, note: string) {
    this.plan = new Plan(map); this.ground = new Ground(map, this.plan);
    // `off` unplugs a system that is broken today.
    this.systems = { traffic: q.get('density') === 'off' ? undefined : traffic.make, people: q.get('people') === 'off' ? undefined : people.make }; this.notes = [note, traffic.note, people.note].filter(Boolean);
    const month = clamp(Math.round(num('month', 1)), 1, 12), day = Math.round(num('day', 8));
    this.build({ month, day, weekday: num('weekday', weekdayOf(month, day)), minutes: minutesOf(q.get('time'), 17.5 * 60) }, WEATHERS.find((w) => w === q.get('weather')) ?? 'cloudy', { traffic: q.get('density') === 'off' ? 0 : num('density', 1), people: q.get('people') === 'off' ? 0 : num('people', 1) }, this.start());
    const see = pointOf(q.get('cam')); if (see) { this.followed = null; this.cam.x = see[0]; this.cam.z = see[1]; if (see[2]) this.zoom = see[2]; } else { this.cam.x = this.world.cab.x; this.cam.z = this.world.cab.z; } this.cam.zoom = this.zoom;
    if (q.get('hud') !== '0') { this.hud = new Hud(this); this.hud.say(this.notes.join('\n')); }
  }

  /** Where `at` and `heading` in the address say the cab should be. */
  private start(): { x: number; z: number; heading: number } | undefined {
    const at = q.get('at'), turn = q.get('heading') ? (num('heading', 0) * Math.PI) / 180 : undefined, p = pointOf(at); if (p) return { x: p[0], z: p[1], heading: turn ?? laneAt(this.map, { x: p[0], z: p[1] })?.heading ?? 0 };
    const place = this.map.places.find((k) => k.id === at || k.name.toLowerCase() === at?.toLowerCase()) ?? this.map.places.find((k) => k.kind === at) ?? (at ? undefined : this.nearCamera() ?? this.map.places.find((k) => k.kind === 'station')); if (at && !place) this.notes.push(`There is no place called ${at}.`);
    return place ? { ...place.stop, heading: turn ?? place.stop.heading } : undefined;
  }

  /** Traffic only lives around the cab, so a fixed camera wants it close by: at the nearest place, or in the nearest lane if no place is near. */
  private nearCamera(): { stop: { x: number; z: number; heading: number } } | undefined {
    const c = pointOf(q.get('cam')); if (!c) return undefined; const at = { x: c[0], z: c[1] }, far = (p: Place): number => Math.hypot(p.stop.x - at.x, p.stop.z - at.z), best = [...this.map.places].sort((a, b) => far(a) - far(b))[0];
    if (best && far(best) < 170) return best; const lane = laneAt(this.map, at, 200); return lane ? { stop: lane } : undefined;
  }

  /** A new world. The map, the painted ground and the camera stay. */
  private build(clock: Partial<Clock>, weather: WeatherPreset, density: { traffic: number; people: number }, cab?: { x: number; z: number; heading: number }): void {
    const { map, settings: { seed } } = this; let { traffic, people } = this.systems; this.streets = null; this.error = '';
    const watched = traffic && ((h: SystemHost): TrafficSystem => { const t = traffic!(h); if ('net' in t && 'calls' in t) this.streets = t as Streets; return t; });
    const make = (t?: typeof watched, p?: typeof people): SimWorld => createSimWorld({ map, seed, clock, weather, density, cab, traffic: t, people: p });
    try { this.world = make(watched, people); } catch (e) { // one of them is broken: find out which, and carry on without it
      const why = String((e as Error).stack ?? e).split('\n').slice(0, 3).join('\n'); try { this.world = make(watched); people = undefined; this.notes.push(`People did not start: ${why}`); } catch { this.streets = null; this.world = make(); traffic = people = undefined; this.notes.push(`Traffic did not start: ${why}`); }
    }
    this.motion = new Motion(); this.effects = new Effects(this.world); this.checks = new Checks(this.world, this.streets, this.plan, (p) => this.effects.note(p.kind, p.text, p, p.kind.endsWith('in sight') || p.kind === 'ran a red' || p.kind === 'drove over the green man' ? '#ff9a3c' : '#ff5ce0')); this.painter = new Painter(this.world, this.streets, this.plan, this.ground, this.motion, this.checks, this.effects);
    this.standIns = null; const empty = !this.world.vehicles.length && density.traffic > 0; if (q.get('standins') !== '0' && (empty || !people)) this.standIns = new StandIns(this.world, seed, empty, !people && density.people > 0); this.checks.mute = !!this.standIns?.vehicles;
    // The game's own driver if there is one, else a simple one from here, which also takes over if the other breaks.
    const { world } = this, tow = (p: Place): void => { const { x, z } = world.cab; this.effects.note('autopilot', `the autopilot could not get past ${x.toFixed(0)},${z.toFixed(0)}`, { x, z }, '#ff9a3c'); this.effects.counts.set('towed', (this.effects.counts.get('towed') ?? 0) + 1); this.move(p.stop.x, p.stop.z, p.stop.heading, false); };
    this.auto = this.pilot = new Pilot(world, seed, tow); if (q.get('driver') !== 'simple') void gameDriver(world, seed, tow).then((d) => { if (d && this.world === world) this.auto = d; }).catch((e) => { this.notes.push(`src/sim/driver.ts did not load: ${String((e as Error).message ?? e)}`); this.hud?.say(this.notes.join('\n')); });
    this.pins.length = 0; this.spent.length = 0; this.owed = 0;
    this.hud?.say(this.notes.join('\n'));
  }

  // ---- Time ----

  tick(): void {
    if (this.error) return; const { world } = this;
    try {
      this.motion.before(world); const input = this.hands(), t = performance.now(); world.step(input); const at = performance.now(); this.spent.push({ at, ms: at - t }); if (this.spent.length > 4000) this.spent.splice(0, 2000);
      this.standIns?.tick(); this.motion.after(world); this.checks.tick(); this.effects.tidy();
    } catch (e) { this.error = String((e as Error).stack ?? e); this.settings.paused = true; console.error(e); this.hud?.say(`Stopped ${timeText(world.time)} in: ${this.error.split('\n').slice(0, 6).join('\n')}`, true); }
  }
  /** What the cab is told to do this tick. */
  private hands(): CabInput {
    const { settings: { cab }, held } = this, k = (...names: string[]): boolean => names.some((n) => held.has(n)); this.driverNote = cab === 'parked' ? 'parked' : 'you are driving';
    if (cab === 'auto' && this.auto) {
      let i: CabInput; try { i = this.auto.input(); } catch (e) { if (this.auto === this.pilot) throw e; console.error(e); this.hud?.say(`src/sim/driver.ts failed, so the simple autopilot has taken over: ${String((e as Error).message ?? e)}`); this.auto = this.pilot!; this.auto.reset(); i = this.auto.input(); }
      this.driverNote = this.auto.goal ? `${this.auto.why}, to ${this.auto.goal}` : this.auto.why; return i;
    }
    if (cab !== 'keys') return { ...NO_INPUT, brake: 1, handbrake: true };
    const v = this.world.cab.speed, gas = k('ArrowUp', 'KeyW'), slow = k('ArrowDown', 'KeyS'), back = slow && v < 0.4;
    return { ...NO_INPUT, throttle: gas || back ? 1 : 0, reverse: back, brake: (slow && !back) || (gas && v < -0.4) ? 1 : 0, steer: (k('ArrowRight', 'KeyD') ? 1 : 0) - (k('ArrowLeft', 'KeyA') ? 1 : 0), handbrake: k('KeyX'), savoy: k('ShiftLeft', 'ShiftRight'), horn: k('KeyH'), indicator: k('KeyQ') ? -1 : k('KeyE') ? 1 : null, toggleLight: k('KeyL') };
  }
  step(n: number): void { this.settings.paused = true; for (let i = 0; i < n && !this.error; i++) this.tick(); this.owed = 0; }
  /** Simulates `seconds` as fast as it can, coming up for air so the page stays alive. */
  async advance(seconds: number, tell?: (done: number) => void): Promise<void> {
    const n = Math.round(seconds / TICK); let next = performance.now() + 40; for (let i = 0; i < n && !this.error; i++) { this.tick(); if (performance.now() > next) { tell?.(i * TICK); await wait(); next = performance.now() + 40; } }
  }

  /** One screen refresh, `dt` seconds after the last. */
  frame(dt: number): void {
    this.fps += (1 / Math.max(dt, 0.001) - this.fps) * 0.06; const { settings: s } = this;
    if (!s.paused && this.ready) { this.owed += Math.min(dt, 0.1) * s.speed; const until = performance.now() + 26; let n = 0; while (this.owed >= TICK && !this.error) { this.tick(); this.owed -= TICK; n++; if (performance.now() > until) { this.owed = Math.min(this.owed, TICK * 0.99); break; } } this.rate += ((n * TICK) / Math.max(dt, 0.001) - this.rate) * 0.06; }
    this.camera(dt); const v = this.view(); this.blurred = this.painter.render(ctx, v, s.paused ? 1 : Math.min(1, this.owed / TICK), this.shown(), this.blurred ? 14 : 7);
  }
  private shown(): Show { const { trails, labels, names, cab } = this.settings; return { trails, labels, names, pins: this.pins, ghost: this.ghost, route: cab === 'auto' ? this.auto?.route ?? null : null }; }

  // ---- Camera ----

  private view(): View { const px = devicePixelRatio || 1; return { x: this.cam.x, z: this.cam.z, scale: this.cam.zoom * px, w: canvas.width, h: canvas.height, px }; }
  find(p: Pick): { x: number; z: number } | undefined { return p.kind === 'cab' ? this.world.cab : p.kind === 'vehicle' ? this.world.vehicles.find((v) => v.id === p.id) : this.world.peds.find((v) => v.id === p.id); }
  private camera(dt: number): void {
    const { cam } = this, k = 1 - Math.exp(-dt * 14); cam.zoom *= (this.zoom / cam.zoom) ** k; if (Math.abs(cam.zoom / this.zoom - 1) < 0.001) cam.zoom = this.zoom;
    const o = this.followed && this.find(this.followed); if (!o) return; const far = Math.hypot(o.x - cam.x, o.z - cam.z) > 90, f = far ? 1 : 1 - Math.exp(-dt * 9); cam.x += (o.x - cam.x) * f; cam.z += (o.z - cam.z) * f;
  }
  /** Puts the camera where it is heading, for pictures. */
  settle(): void { const o = this.followed && this.find(this.followed); if (o) { this.cam.x = o.x; this.cam.z = o.z; } this.cam.zoom = this.zoom; }
  /** The place in the world under a point on the page. */
  private under(x: number, y: number): { x: number; z: number } { return { x: this.cam.x + (x - innerWidth / 2) / this.cam.zoom, z: this.cam.z + (y - innerHeight / 2) / this.cam.zoom }; }

  /** The vehicle or person under a point, with a little slack for fingers. */
  pickAt(x: number, y: number): Pick | null {
    const at = this.under(x, y), slack = 7 / this.cam.zoom; let best = slack, out: Pick | null = null;
    for (const p of this.world.peds) { const d = Math.max(0, Math.hypot(p.x - at.x, p.z - at.z) - 0.3); if (d < best) { best = d; out = { kind: 'person', id: p.id }; } }
    const body = (kind: 'cab' | 'vehicle', id: number, o: { x: number; z: number; heading: number }, l: number, w: number): void => { const d = pointBox(at.x, at.z, o.x, o.z, o.heading, l / 2, w / 2) + (out?.kind === 'person' ? 0.05 : 0); if (d < best) { best = d; out = { kind, id }; } };
    for (const v of this.world.vehicles) body('vehicle', v.id, v, v.length, v.width); body('cab', 0, this.world.cab, 4.9, 1.9); return out;
  }
  pin(p: Pick, more = false): void { const i = this.pins.findIndex((k) => k.kind === p.kind && k.id === p.id); if (!more) this.pins.length = 0; if (i < 0 || !more) this.pins.push(p); else this.pins.splice(i, 1); while (this.pins.length > 3) this.pins.shift(); this.hud?.update(); }

  // ---- Desk ----

  change(s: Partial<Settings>): void { if (s.cab === 'auto' && this.settings.cab !== 'auto') this.auto?.reset(); Object.assign(this.settings, s); if (s.speed) this.owed = 0; this.hud?.update(); }
  go(p: Place): void { this.move(p.stop.x, p.stop.z, p.stop.heading); }
  move(x: number, z: number, heading: number, look = true): void { this.world.placeCab(x, z, heading); this.motion.forget(); this.checks.reset(); this.auto?.reset(); if (look) this.followed = { kind: 'cab', id: 0 }; }
  look(x: number, z: number): void { this.followed = null; this.cam.x = x; this.cam.z = z; this.zoom = Math.max(this.zoom, 10); }
  follow(p: Pick | null): void { this.followed = p; }
  unpin(p: Pick): void { this.pins.splice(this.pins.findIndex((k) => k.kind === p.kind && k.id === p.id), 1); this.hud?.update(); }
  private turn = 0;
  next(what: 'stopped' | 'touching'): void {
    const c = this.checks, all = what === 'stopped' ? c.waiting(20).map((v) => ({ x: v.x, z: v.z, ids: [v.id] })) : [...c.pairs.map((p) => ({ x: p.a.x, z: p.a.z, ids: [p.a.id, p.b.id] })), ...c.under.map((u) => ({ x: u.x, z: u.z, ids: [u.vehicle] }))]; if (!all.length) return;
    const one = all[this.turn++ % all.length]; this.look(one.x, one.z); this.pins.length = 0; for (const id of one.ids) this.pins.push(id ? { kind: 'vehicle', id } : { kind: 'cab', id: 0 });
  }
  restart(seed: number): void { const { clock, weather, density, cab } = this.world; this.settings.seed = seed; this.notes = []; this.build({ ...clock }, weather.preset, { ...density }, { x: cab.x, z: cab.z, heading: cab.heading }); }
  clock(c: Partial<Clock>): void { const now = this.world.clock, month = c.month ?? now.month; this.world.setClock({ ...c, weekday: c.weekday ?? (c.month || c.day ? weekdayOf(month, c.day ?? now.day) : now.weekday) }); }
  weather(w: WeatherPreset): void { this.world.setWeather(w, 0); }
  density(k: 'traffic' | 'people', v: number): void { this.world.density[k] = v; }

  stats(): Stats {
    const { world: w, checks } = this, byKind: Stats['byKind'] = {}, why: Stats['why'] = {}, now = performance.now(), recent = this.spent.filter((s) => s.at > now - 1000), ms = recent.length >= 30 ? recent : this.spent.slice(-60), waiting = checks.waiting(20);
    for (const v of w.vehicles) { byKind[v.kind] = (byKind[v.kind] ?? 0) + 1; const t = (v as { why?: unknown }).why; if (typeof t === 'string' && Math.abs(v.speed) < 0.2) why[t] = (why[t] ?? 0) + 1; }
    return {
      time: Number(w.time.toFixed(2)), clock: clockText(w.clock.minutes), vehicles: w.vehicles.length, byKind, people: w.peds.length, msAverage: ms.reduce((a, s) => a + s.ms, 0) / Math.max(1, ms.length), msWorst: ms.reduce((a, s) => Math.max(a, s.ms), 0),
      stopped20: waiting.length, longestStop: waiting[0]?.seconds ?? 0, overlaps: checks.pairs.length, underVehicle: checks.under.length, offRoad: checks.offRoad.size, why, rate: this.rate, fps: this.fps, problems: Object.fromEntries(checks.totals), events: Object.fromEntries(this.effects.counts),
    };
  }

  // ---- For scripts ----

  /** Milliseconds a tick over everything run so far, the last few thousand at most. The first few are left out: the browser is still compiling. */
  timing(): { average: number; p95: number; worst: number; ticks: number } { const ms = this.spent.slice(this.spent.length > 240 ? 120 : 0).map((s) => s.ms).sort((a, b) => a - b), n = ms.length || 1; return { average: ms.reduce((a, b) => a + b, 0) / n, p95: ms[Math.floor(n * 0.95)] ?? 0, worst: ms.at(-1) ?? 0, ticks: ms.length }; }

  /** Draws one finished picture into any canvas, `zoom` pixels per metre. */
  picture(c: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, w: number, h: number): void { this.settle(); this.painter.render(c, { x: this.cam.x, z: this.cam.z, scale: this.cam.zoom, w, h, px: 1 }, 1, this.shown(), 1e6); }
  /** What is wrong right now, in a few words: inside a picture `w` by `h` around the camera, or outside it. */
  alarm(w = innerWidth, h = innerHeight): { here: string; elsewhere: string } {
    const c = this.checks, { x, z, zoom } = this.cam, count = { here: new Map<string, number>(), elsewhere: new Map<string, number>() }, add = (what: string, at: { x: number; z: number } | undefined): void => { if (!at) return; const m = count[Math.abs(at.x - x) * zoom < w / 2 && Math.abs(at.z - z) * zoom < h / 2 ? 'here' : 'elsewhere']; m.set(what, (m.get(what) ?? 0) + 1); };
    for (const p of c.pairs) add('overlapping', p.a); for (const p of c.under) add('under a vehicle', p); for (const id of c.offRoad) add('off the road', this.find({ kind: 'vehicle', id })); for (const p of c.waiting(90)) add('stopped over 90 s', p);
    const words = (m: Map<string, number>): string => [...m].map(([k, n]) => `${n} ${k}`).join(', '); return { here: words(count.here), elsewhere: words(count.elsewhere) };
  }
  /** Follows or pins `cab`, `none`, `v12`, `p40`, or the nearest of a kind such as `cab` or `bus`. */
  choose(t: string): Pick | null { const m = t.match(/^([vp])(\d+)$/), c = this.world.cab; if (m) return { kind: m[1] === 'v' ? 'vehicle' : 'person', id: Number(m[2]) }; if (t === 'cab') return { kind: 'cab', id: 0 }; const near = [...this.world.vehicles].filter((v: Vehicle) => v.kind === (t as VehicleKind)).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0]; return near ? { kind: 'vehicle', id: near.id } : null; }

  resize(): void { const px = devicePixelRatio || 1, w = Math.round(innerWidth * px), h = Math.round(innerHeight * px); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } }
  refresh(): void { this.hud?.update(); }
  /** Keeps the address in step, so that a reload after an edit comes back to the same corner. */
  remember(): void {
    const { world: { cab, clock, weather, density }, settings: s } = this, p = new URLSearchParams(location.search), set = (k: string, v: string | number | null): void => { if (v === null) p.delete(k); else p.set(k, String(v)); };
    if (Math.abs(cab.speed) < 0.05) { set('at', `${cab.x.toFixed(1)},${cab.z.toFixed(1)}`); set('heading', ((cab.heading * 180) / Math.PI).toFixed(0)); } set('time', clockText(clock.minutes)); set('month', clock.month); set('day', clock.day); set('weekday', clock.weekday); set('weather', weather.preset); set('seed', s.seed); set('zoom', this.zoom.toFixed(1)); if (p.get('density') !== 'off') set('density', density.traffic); if (p.get('people') !== 'off') set('people', density.people); set('cab', s.cab); set('speed', s.speed); set('trails', s.trails ? 1 : 0); set('labels', s.labels ? 1 : 0); set('names', s.names ? 1 : 0);
    set('cam', this.followed ? null : `${this.cam.x.toFixed(1)},${this.cam.z.toFixed(1)}`); p.delete('run'); history.replaceState(null, '', `?${p.toString().replace(/%2C/g, ',').replace(/%3A/g, ':')}`);
  }

  /** Mouse and keyboard. */
  listen(): void {
    let down: { x: number; y: number; moved: boolean } | null = null; const typing = (): boolean => /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName ?? '');
    const aim = (e: { clientX: number; clientY: number; altKey: boolean }): void => { const p = this.under(e.clientX, e.clientY); this.ghost = e.altKey ? laneAt(this.map, p) : null; canvas.classList.toggle('placing', e.altKey); };
    canvas.addEventListener('pointerdown', (e) => { (document.activeElement as HTMLElement | null)?.blur?.(); down = { x: e.clientX, y: e.clientY, moved: false }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => { aim(e); if (!down) { canvas.style.cursor = !e.altKey && this.pickAt(e.clientX, e.clientY) ? 'pointer' : ''; return; } if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) return; down.moved = true; canvas.classList.add('dragging'); this.followed = null; this.cam.x -= (e.clientX - down.x) / this.cam.zoom; this.cam.z -= (e.clientY - down.y) / this.cam.zoom; down.x = e.clientX; down.y = e.clientY; });
    canvas.addEventListener('pointerup', (e) => { canvas.classList.remove('dragging'); const click = down && !down.moved; down = null; if (!click) return; if (e.altKey) { if (this.ghost) this.move(this.ghost.x, this.ghost.z, this.ghost.heading); return; } const p = this.pickAt(e.clientX, e.clientY); if (p) this.pin(p, e.shiftKey); });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); const at = this.under(e.clientX, e.clientY), was = this.cam.zoom, f = Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0018)); this.zoom = clamp(this.zoom * f, 0.4, 48); if (!this.followed) { this.cam.zoom = this.zoom; this.cam.x = at.x - (at.x - this.cam.x) * (was / this.zoom); this.cam.z = at.z - (at.z - this.cam.z) * (was / this.zoom); } }, { passive: false });
    addEventListener('keydown', (e) => {
      if (typing() || e.metaKey || e.ctrlKey) return; if (e.key === 'Alt') canvas.classList.add('placing'); const s = this.settings; this.held.add(e.code); if (e.repeat && e.code !== 'Period') return;
      if (/^Arrow|^Key[WASD]$/.test(e.code)) { e.preventDefault(); if (s.cab !== 'keys') this.change({ cab: 'keys' }); if (this.followed?.kind !== 'cab') this.followed = { kind: 'cab', id: 0 }; return; }
      const act: Record<string, () => void> = { Space: () => this.change({ paused: !s.paused }), Period: () => this.step(e.shiftKey ? 10 : 1), KeyF: () => { this.followed = this.followed ? null : this.pins[0] ?? { kind: 'cab', id: 0 }; }, KeyT: () => this.change({ trails: !s.trails }), KeyR: () => this.change({ labels: !s.labels }), KeyN: () => this.change({ names: !s.names }), Escape: () => { this.pins.length = 0; }, Equal: () => { this.zoom = Math.min(48, this.zoom * 1.25); }, Minus: () => { this.zoom = Math.max(0.4, this.zoom / 1.25); }, KeyU: () => { const h = document.querySelector<HTMLElement>('.hud'); if (h) h.hidden = !h.hidden; } };
      if (act[e.code]) { e.preventDefault(); act[e.code](); this.hud?.update(); }
    });
    addEventListener('keyup', (e) => { this.held.delete(e.code); if (e.key === 'Alt') { this.ghost = null; canvas.classList.remove('placing'); } }); addEventListener('blur', () => { this.held.clear(); this.ghost = null; });
  }
}

const say = (t: string): void => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#1c1f22'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.fillStyle = '#b9b4a8'; ctx.font = `${14 * (devicePixelRatio || 1)}px system-ui`; ctx.textAlign = 'center'; ctx.fillText(t, canvas.width / 2, canvas.height / 2); };

const bl: Record<string, unknown> = { ready: false, error: '' }; (window as unknown as { __bl: unknown }).__bl = bl;
try {
  const [m, traffic, people] = await Promise.all([openMap(q.get('map')), plugin<TrafficSystem>(TRAFFIC, 'createTraffic'), plugin<PeopleSystem>(PEOPLE, 'createPeople')]);
  const app = new App(m.map, traffic, people, m.note); let sheet: Sheet | null = null; app.resize(); addEventListener('resize', () => app.resize());
  Object.defineProperties(bl, { world: { get: () => app.world }, streets: { get: () => app.streets }, error: { get: () => app.error } });
  Object.assign(bl, {
    app, map: m.name, notes: () => app.notes, step: (n = 1) => app.step(n), advance: (s: number) => app.advance(s), stats: () => app.stats(), problems: () => app.checks.problems, waiting: (s = 20) => app.checks.waiting(s).map((k) => ({ ...k, why: (app.world.vehicles.find((v) => v.id === k.id) as { why?: string } | undefined)?.why })), alarm: () => app.alarm(), timing: () => app.timing(), play: (speed = 1) => app.change({ paused: false, speed }), pause: () => app.change({ paused: true }),
    pin: (t: string) => { const p = app.choose(t); if (p) app.pin(p, true); return p; }, follow: (t: string) => { app.follow(app.choose(t)); return app.followed; }, at: (x: number, z: number, zoom?: number) => { app.look(x, z); if (zoom) app.zoom = zoom; app.settle(); },
    sheet: { start: (o: { cols: number; count: number; w: number; h: number; title: string }) => { sheet = new Sheet(o.cols, o.count, o.w, o.h, o.title); }, add: () => { sheet?.add((c) => app.picture(c, sheet!.w, sheet!.h), `${timeText(app.world.time)}   ${clockText(app.world.clock.minutes)}`, app.alarm(sheet!.w, sheet!.h)); return app.stats(); }, foot: (t: string) => sheet?.foot(t), png: () => sheet?.png() },
  });
  const run = num('run', 0); if (run > 0) await app.advance(run, (done) => say(`Warming up, ${done.toFixed(0)} of ${run} seconds`));
  for (const [k, fn] of [['follow', (t: string) => { app.follow(app.choose(t)); }], ['pin', (t: string) => { const p = app.choose(t); if (p) app.pin(p, true); }]] as const) for (const t of (q.get(k) ?? '').split(',').filter(Boolean)) fn(t);
  app.settle(); app.listen(); let last = performance.now(), told = 0, kept = last; app.ready = true;
  const loop = (now: number): void => { requestAnimationFrame(loop); const dt = Math.max(0, now - last) / 1000; last = now; app.frame(dt); if (now - told > 125) { told = now; app.refresh(); } if (now - kept > 1500) { kept = now; app.remember(); } bl.ready = true; };
  requestAnimationFrame(loop);
} catch (e) { bl.error = String((e as Error).stack ?? e); console.error(e); say(String((e as Error).message ?? e)); }
