import type { Clock, Place, SimMap, SimWorld, VehicleKind, WeatherPreset } from '../src/contracts';
import type { Checks } from './traffic-checks';
import type { Pick } from './traffic-draw';
import type { Effects } from './traffic-motion';
import { NAME } from '../src/contracts/name';
import { nameOf } from './traffic-names';
import { KIND, MOOD } from './traffic-shapes';

export type CabMode = 'parked' | 'auto' | 'keys';
export interface Settings { seed: number; speed: number; paused: boolean; cab: CabMode; trails: boolean; labels: boolean; names: boolean }
export interface Stats {
  /** Seconds simulated, and the clock on the wall. */ time: number; clock: string; vehicles: number; byKind: Partial<Record<VehicleKind, number>>; people: number; /** Milliseconds a tick, over the last second. */ msAverage: number; msWorst: number;
  /** Vehicles that have not moved for 20 seconds. */ stopped20: number; longestStop: number; /** Pairs of vehicles touching now, the player's cab included, and people under one. */ overlaps: number; underVehicle: number; offRoad: number; /** What the ones standing still say they are waiting for. */ why: Record<string, number>;
  /** How fast time really runs, and pictures a second. */ rate: number; fps: number; /** Every problem seen since the start, by kind. */ problems: Record<string, number>; /** Events the world has raised. */ events: Record<string, number>;
}
/** What the panels may read and change. */
export interface Desk {
  readonly map: SimMap; readonly world: SimWorld; readonly settings: Settings; readonly checks: Checks; readonly effects: Effects; readonly pins: Pick[]; readonly followed: Pick | null; readonly driverNote: string;
  zoom: number; stats(): Stats; change(s: Partial<Settings>): void; go(p: Place): void; look(x: number, z: number): void; follow(p: Pick | null): void; unpin(p: Pick): void; /** Shows the next vehicle that has stopped too long, or the next pair that touch. */ next(what: 'stopped' | 'touching'): void; step(n: number): void; restart(seed: number): void; clock(c: Partial<Clock>): void; weather(w: WeatherPreset): void; density(k: 'traffic' | 'people', v: number): void;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const WEATHERS: WeatherPreset[] = ['clear', 'cloudy', 'drizzle', 'rain', 'storm', 'fog', 'snow', 'heat', 'windy'];
export const SPEEDS = [0.25, 0.5, 1, 2, 4, 8];
export const clockText = (minutes: number): string => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(Math.floor(minutes % 60)).padStart(2, '0')}`;
export const timeText = (s: number): string => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

type Props = { class?: string; on?: Record<string, (e: Event) => void> } & Record<string, unknown>;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k === 'class') n.className = v as string; else if (k === 'on') for (const [e, fn] of Object.entries(v as Record<string, (e: Event) => void>)) n.addEventListener(e, fn); else if (k in n) (n as unknown as Record<string, unknown>)[k] = v; else n.setAttribute(k, String(v)); }
  n.append(...kids); return n;
};
const put = (n: HTMLElement, text: string): void => { if (n.textContent !== text) n.textContent = text; };

/** A value in a few characters. Things inside things are named, not opened. */
export const short = (v: unknown, deep = 0): string => {
  if (typeof v === 'number') return Number.isNaN(v) ? 'NaN' : !Number.isFinite(v) ? (v > 0 ? '∞' : '-∞') : Number.isInteger(v) ? String(v) : Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2);
  if (typeof v === 'string') return v === '' ? "''" : v.length > 40 ? `${v.slice(0, 38)}…` : v;
  if (v === null || v === undefined) return '–'; if (typeof v === 'boolean') return v ? 'yes' : 'no'; if (typeof v === 'function') return 'fn';
  if (Array.isArray(v) || ArrayBuffer.isView(v)) { const a = v as unknown as ArrayLike<unknown>, n = a.length; return !n ? '[ ]' : deep ? `[${n}]` : `${n}: ${Array.from({ length: Math.min(4, n) }, (_, i) => short(a[i], 1)).join(', ')}${n > 4 ? ' …' : ''}`; }
  if (v instanceof Map || v instanceof Set) return `${v.constructor.name} of ${v.size}`;
  const o = v as Record<string, unknown>, name = o.constructor?.name && o.constructor.name !== 'Object' ? o.constructor.name.toLowerCase() : '', id = typeof o.id === 'number' ? ` ${o.id}` : '';
  if (typeof o.kind === 'string' && id) return `${o.kind}${id}`;
  if (name === 'seg') return `${o.link ? 'link' : o.lane ? 'lane' : 'line'}${id}`;
  if (deep) return `${name || 'object'}${id}`;
  const inside = Object.keys(o).filter((k) => typeof o[k] !== 'function').slice(0, 5).map((k) => `${k} ${short(o[k], deep + 1)}`); return `${name}${id}${name || id ? ' ' : ''}{ ${inside.join(', ')}${Object.keys(o).length > 5 ? ' …' : ''} }`;
};
/** Every field and getter of an object, in the order they were declared. */
export const fieldsOf = (o: object): string[] => {
  const out = Object.keys(o).filter((k) => typeof (o as Record<string, unknown>)[k] !== 'function');
  for (let p = Object.getPrototypeOf(o) as object | null; p && p !== Object.prototype; p = Object.getPrototypeOf(p) as object | null) for (const [k, d] of Object.entries(Object.getOwnPropertyDescriptors(p))) if (d.get && !out.includes(k)) out.push(k);
  return out;
};
/** Fields everybody has by contract. The rest are what the driver or walker is thinking, and go first. */
/** Read first, if they exist, and read last. */
const FIRST = ['doing', 'job', 'act', 't', 'left', 'then', 'why', 'wait', 'stuck', 'plead', 'plan', 'lead', 'leadGap', 'leadV', 'stopGap', 'halt', 'want', 'wantWhy', 'pass', 'gives', 'blockedBy', 'cruise', 'acc'], LAST = ['two', 'big', 'priv', 'hl', 'hw', 'nose', 'body', 'temper'], rank = (f: string): number => (FIRST.includes(f) ? FIRST.indexOf(f) - 100 : LAST.includes(f) ? 100 + LAST.indexOf(f) : 0);
const PLAIN = new Set('id kind x y z heading pitch roll speed steer length width colour variant braking indicator siren label edge lane occupied anim look character phase hailing'.split(' '));
const ANGLES = new Set(['heading', 'pitch', 'roll', 'steer', 'steerAngle', 'lock']);

interface Card { root: HTMLElement; title: HTMLElement; note: HTMLElement; body: HTMLElement; cells: Map<string, HTMLElement>; follow: HTMLElement; gone: boolean }

export class Hud {
  private readonly root = el('div', { class: 'hud' }); private readonly strip = el('div', { class: 'strip' }); private readonly log = el('div', { class: 'log' }); private readonly cards = el('div', { class: 'cards' }); private readonly shown = new Map<string, Card>();
  private readonly banner = el('div', { class: 'banner' }); private readonly live: (() => void)[] = []; private readonly chips = new Map<string, { n: HTMLElement; root: HTMLElement }>(); private noted = 0;

  constructor(private readonly d: Desk) {
    this.root.append(this.controls(), this.cards, el('div', { class: 'foot' }, this.log, this.strip)); document.body.append(this.root, this.banner); this.strips(); this.say('');
  }
  show(on: boolean): void { this.root.hidden = !on; }
  /** A line across the top for things that went wrong. Empty hides it. */
  say(text: string, bad = false): void { this.banner.className = `banner${bad ? ' bad' : ''}`; this.banner.hidden = !text; put(this.banner, text); }

  private controls(): HTMLElement {
    const { d } = this, s = d.settings, w = (): SimWorld => d.world, row = (name: string, ...kids: Node[]): HTMLElement => el('label', { class: 'row' }, el('span', {}, name), ...kids);
    const select = <T extends string>(options: readonly (readonly [T, string])[], get: () => T, set: (v: T) => void): HTMLSelectElement => { const n = el('select', { on: { change: () => { set(n.value as T); n.blur(); } } }, ...options.map(([v, t]) => el('option', { value: v }, t))); this.live.push(() => { if (document.activeElement !== n && n.value !== get()) n.value = get(); }); return n; };
    const slide = (min: number, max: number, step: number, get: () => number, set: (v: number) => void, text: (v: number) => string): Node[] => { const out = el('output'), n = el('input', { type: 'range', min, max, step, on: { input: () => { set(Number(n.value)); put(out, text(Number(n.value))); }, change: () => n.blur() } }); this.live.push(() => { if (document.activeElement !== n) n.value = String(get()); put(out, text(get())); }); return [n, out]; };
    const press = (text: string, title: string, fn: () => void, on?: () => boolean): HTMLElement => { const n = el('button', { type: 'button', title, on: { click: () => { fn(); n.blur(); } } }, text); if (on) this.live.push(() => n.classList.toggle('on', on())); return n; };
    const places = [...d.map.places].sort((a, b) => a.name.localeCompare(b.name)), list = el('datalist', { id: 'places' }, ...places.map((p) => el('option', { value: p.name })));
    const place = places.length > 80 ? el('input', { type: 'search', placeholder: 'Type a place', on: { change: (e) => { const t = e.target as HTMLInputElement, p = places.find((k) => k.name === t.value || k.id === t.value); if (p) d.go(p); t.value = ''; t.blur(); } } }) : select([['', 'Go to…'] as const, ...places.map((p) => [p.id, p.name] as const)], () => '', (id) => { const p = places.find((k) => k.id === id); if (p) d.go(p); }); if (places.length > 80) place.setAttribute('list', 'places');
    const seed = el('input', { type: 'number', min: 0, value: String(s.seed), on: { change: () => { d.restart(Math.max(0, Math.round(Number(seed.value) || 0))); seed.blur(); } } });
    const moods = Object.entries({ walking: MOOD.walk, running: MOOD.run, 'standing about': MOOD.idle, waiting: MOOD.wait, talking: MOOD.talk, 'on the phone': MOOD.phone, hailing: MOOD.hail, drunk: MOOD.drunk, umbrella: MOOD.umbrella, 'in or out': MOOD.enter, 'dive or fist': MOOD.dive });
    const body = el('div', { class: 'body' }, list,
      row('Place', place), row('Time', ...slide(0, 1435, 5, () => w().clock.minutes, (v) => d.clock({ minutes: v }), clockText)),
      el('div', { class: 'row' }, el('span', {}, 'Day'), select(DAYS.map((t, i) => [String(i), t.slice(0, 3)] as const), () => String(w().clock.weekday), (v) => d.clock({ weekday: Number(v) })), select(MONTHS.map((t, i) => [String(i + 1), t.slice(0, 3)] as const), () => String(w().clock.month), (v) => d.clock({ month: Number(v) }))),
      row('Weather', select(WEATHERS.map((k) => [k, k] as const), () => w().weather.preset, (v) => d.weather(v))),
      row('Traffic', ...slide(0, 2, 0.05, () => w().density.traffic, (v) => d.density('traffic', v), (v) => v.toFixed(2))), row('People', ...slide(0, 2, 0.05, () => w().density.people, (v) => d.density('people', v), (v) => v.toFixed(2))),
      row('Seed', seed, press('Next', 'Start again with the next seed', () => { seed.value = String(s.seed + 1); d.restart(s.seed + 1); }), press('Again', 'Start again from the same seed', () => d.restart(s.seed))),
      el('div', { class: 'row' }, el('span', {}, 'Speed'), el('div', { class: 'keys' }, ...SPEEDS.map((v) => press(v === 0.25 ? '¼' : v === 0.5 ? '½' : String(v), `${v} times real speed`, () => d.change({ speed: v, paused: false }), () => !s.paused && s.speed === v)))),
      el('div', { class: 'row' }, el('span', {}), el('div', { class: 'keys' }, press('Pause', 'Space', () => d.change({ paused: !s.paused }), () => s.paused), press('Step', 'Full stop. Hold Shift for ten ticks', () => d.step(1)))),
      el('div', { class: 'row' }, el('span', {}, 'Cab'), el('div', { class: 'keys' }, ...(['parked', 'auto', 'keys'] as const).map((m) => press(m, m === 'keys' ? 'Arrows or WASD, Shift to spin round, X handbrake, H horn' : m === 'auto' ? 'Drives itself to random places' : 'Stays where it is', () => d.change({ cab: m }), () => s.cab === m)))),
      el('div', { class: 'row' }, el('span', {}, 'Camera'), el('div', { class: 'keys' }, press('Follow cab', 'F', () => d.follow(d.followed?.kind === 'cab' ? null : { kind: 'cab', id: 0 }), () => d.followed?.kind === 'cab'))),
      row('Zoom', ...slide(0, 1, 0.002, () => Math.log(d.zoom / 1.5) / Math.log(20), (v) => { d.zoom = 1.5 * 20 ** v; }, () => `${d.zoom.toFixed(1)}`)),
      el('div', { class: 'row' }, el('span', {}, 'Show'), el('div', { class: 'keys' }, press('trails', 'T', () => d.change({ trails: !s.trails }), () => s.trails), press('reasons', 'R: why each vehicle is waiting', () => d.change({ labels: !s.labels }), () => s.labels), press('names', 'N', () => d.change({ names: !s.names }), () => s.names))),
      el('details', {}, el('summary', {}, 'Keys and colours'), el('p', {}, 'Click a vehicle or a person to pin it, Shift-click to pin several, Esc to let go. Option-click the road to move the cab there. Drag to pan, scroll to zoom. U hides the panels.'), el('div', { class: 'legend' }, ...moods.map(([t, c]) => el('span', {}, el('i', { style: `background:${c}` }), t)), el('span', {}, el('i', { style: 'background:#ff2bd6' }), 'a fault'))),
    );
    const head = el('header', { on: { click: () => { box.classList.toggle('shut'); } } }, el('b', {}, NAME), ' Street watch'), box = el('section', { class: 'controls' }, head, body); return box;
  }

  private readonly cellsOf: Record<string, HTMLElement> = {}; private reasons!: HTMLElement;
  private strips(): void {
    const cell = (key: string, name: string, title = ''): HTMLElement => { const n = el('b', {}, ''); this.cellsOf[key] = n; return el('span', { class: 'cell', title }, n, ` ${name}`); };
    const jump = (what: 'stopped' | 'touching', n: HTMLElement): HTMLElement => el('button', { type: 'button', title: 'Show the next one', on: { click: () => this.d.next(what) } }, n);
    this.strip.append(el('div', { class: 'line' }, el('span', { class: 'cell clock' }, (this.cellsOf.clock = el('b')), (this.cellsOf.time = el('small'))), cell('ms', 'ms a tick', 'Average and worst of the last second'), jump('stopped', cell('stopped', 'stopped over 20 s')), jump('touching', cell('overlaps', 'overlapping')), cell('rate', '')), el('div', { class: 'line kinds' }, cell('vehicles', 'vehicles'), cell('people', 'people')), (this.reasons = el('div', { class: 'line' })));
  }

  /** Refreshes everything that changes. Call a few times a second. */
  update(): void {
    if (this.root.hidden) return; const { d } = this, s = d.stats(); for (const fn of this.live) fn();
    const c = this.cellsOf, k = d.world.clock; put(c.clock, clockText(k.minutes)); put(c.time, ` ${DAYS[k.weekday].slice(0, 3)} ${k.day} ${MONTHS[k.month - 1].slice(0, 3)} · ${d.world.weather.preset} · ${timeText(s.time)} in`);
    put(c.people, String(s.people)); put(c.vehicles, String(s.vehicles)); put(c.ms, `${s.msAverage.toFixed(2)} / ${s.msWorst.toFixed(1)}`); put(c.stopped, s.stopped20 ? `${s.stopped20} (${Math.floor(s.longestStop)} s)` : '0'); put(c.overlaps, String(s.overlaps + s.underVehicle)); put(c.rate, d.settings.paused ? 'paused' : `×${s.rate.toFixed(s.rate < 1 ? 2 : 1)} · ${s.fps.toFixed(0)} fps`);
    c.overlaps.parentElement!.classList.toggle('bad', s.overlaps + s.underVehicle > 0); c.stopped.parentElement!.classList.toggle('warn', s.stopped20 > 0); c.ms.parentElement!.classList.toggle('warn', s.msWorst > 8);
    const kinds = this.strip.querySelector('.kinds')!; for (const key of Object.keys(KIND) as VehicleKind[]) { const n = s.byKind[key] ?? 0; let chip = this.chips.get(key); if (!chip) { if (!n) continue; const b = el('b'); chip = { n: b, root: el('span', { class: 'chip' }, el('i', { style: `background:${KIND[key]}` }), `${key} `, b) }; this.chips.set(key, chip); kinds.append(chip.root); } put(chip.n, String(n)); chip.root.classList.toggle('none', !n); }
    // What the ones standing still are waiting for, while the reasons are switched on.
    this.reasons.hidden = !d.settings.labels; if (d.settings.labels) put(this.reasons, `standing still: ${Object.entries(s.why).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ') || 'nobody'}`);
    this.notes(); this.panels();
  }

  private notes(): void {
    const all = this.d.effects.notes, n = all.length ? all[all.length - 1].time * 1000 + all.length : 0; if (n === this.noted) return; this.noted = n;
    this.log.replaceChildren(...this.d.effects.latest(7).map(({ note: k, count }) => el('button', { type: 'button', title: 'Look there', on: { click: () => this.d.look(k.x, k.z) } }, el('time', {}, timeText(k.time)), el('i', { style: `background:${k.colour}` }), k.text, ...(count > 1 ? [el('b', {}, `×${count}`)] : []))));
  }

  private panels(): void {
    const { d } = this, keep = new Set<string>();
    for (const p of d.pins) {
      const key = `${p.kind}${p.id}`, o = (p.kind === 'cab' ? d.world.cab : p.kind === 'vehicle' ? d.world.vehicles.find((v) => v.id === p.id) : d.world.peds.find((v) => v.id === p.id)) as unknown as Record<string, unknown> | undefined; keep.add(key);
      let card = this.shown.get(key);
      if (!card) {
        const title = el('b'), note = el('span'), body = el('div', { class: 'fields' }), follow = el('button', { type: 'button', on: { click: () => d.follow(d.followed?.kind === p.kind && d.followed.id === p.id ? null : p) } }, 'follow');
        card = { title, note, body, follow, cells: new Map(), gone: false, root: el('section', { class: 'card' }, el('header', {}, title, note, follow, el('button', { type: 'button', on: { click: () => d.unpin(p) } }, 'close')), body) }; this.shown.set(key, card); this.cards.append(card.root);
      }
      card.follow.classList.toggle('on', d.followed?.kind === p.kind && d.followed.id === p.id); card.root.classList.toggle('gone', !o); if (!o) { put(card.note, 'has gone'); continue; }
      put(card.title, p.kind === 'cab' ? 'Your cab' : p.kind === 'person' ? `Person ${p.id}` : `${String(o.kind)} ${p.id}`); put(card.note, p.kind === 'cab' ? '' : typeof o.why === 'string' ? o.why : typeof o.anim === 'string' ? o.anim : '');
      const names = fieldsOf(o), inner = names.filter((f) => !PLAIN.has(f)).sort((a, b) => rank(a) - rank(b)), own = p.kind === 'cab' ? [] : inner, rest = names.filter((f) => !own.includes(f));
      if (!card.cells.size) { const add = (f: string): void => { const v = el('span'); card!.cells.set(f, v); card!.body.append(el('em', {}, f), v); }; own.forEach(add); if (p.kind === 'cab') add('driver'); if (own.length) card.body.append(el('hr')); rest.forEach(add); }
      if (p.kind === 'cab') put(card.cells.get('driver')!, d.driverNote);
      for (const f of names) { let cell = card.cells.get(f); if (!cell) { cell = el('span'); card.cells.set(f, cell); card.body.append(el('em', {}, f), cell); } let v: string; try { v = this.value(f, o[f]); } catch (e) { v = String(e); } if (cell.textContent !== v) { cell.textContent = v; cell.classList.toggle('bad', v === 'NaN'); } }
    }
    for (const [k, c] of this.shown) if (!keep.has(k)) { c.root.remove(); this.shown.delete(k); }
  }
  /** Adds units and names where they help. */
  private value(f: string, v: unknown): string {
    const g = this.d.map.graph, name = nameOf(f, v); if (name) return `${name} (${String(v)})`; if (typeof v !== 'number' || !Number.isFinite(v)) return short(v);
    if (ANGLES.has(f)) return `${((v * 180) / Math.PI).toFixed(1)}°`; if (f === 'speed') return `${v.toFixed(2)} m/s, ${(v * 2.237).toFixed(0)} mph`;
    if (f === 'edge' && g.edges[v]) return `${v} ${g.names[g.edges[v].name] || 'unnamed'}`; if (f === 'lane' && g.lanes[v]) return `${v} ${g.lanes[v].index === 0 ? 'kerb' : `no. ${g.lanes[v].index + 1}`}${g.lanes[v].kind === 'bus' ? ', bus' : ''}`; return short(v);
  }
}
