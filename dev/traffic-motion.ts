import { wrapAngle, type SimEvents, type SimWorld } from '../src/contracts';

export interface Pose { x: number; z: number; h: number }
/** Vehicles, people and the player's cab share one table, so each gets its own range of keys. */
export const CAB_KEY = -1, vehicleKey = (id: number): number => id * 2, pedKey = (id: number): number => id * 2 + 1;
interface Thing { x: number; z: number; heading: number }

/** How often a trail point is taken, in ticks, and how many are kept: two seconds. */
const EVERY = 6, KEEP = 20;
interface Trail { /** x, z and 1 when braking, oldest first. */ pts: number[]; tick: number }

/** Where everything was one tick ago, so slow motion and fast screens stay smooth, and where it has been for two seconds. */
export class Motion {
  private readonly was = new Map<number, Pose>(); readonly trails = new Map<number, Trail>();
  private each(w: SimWorld, fn: (key: number, t: Thing, braking: boolean) => void): void { fn(CAB_KEY, w.cab, w.cab.brake > 0.1); for (const v of w.vehicles) fn(vehicleKey(v.id), v, v.braking); for (const p of w.peds) fn(pedKey(p.id), p, false); }

  /** Call before a tick. */
  before(w: SimWorld): void {
    if (this.was.size > 4000) this.was.clear();
    this.each(w, (k, t) => { const p = this.was.get(k); if (p) { p.x = t.x; p.z = t.z; p.h = t.heading; } else this.was.set(k, { x: t.x, z: t.z, h: t.heading }); });
  }
  /** Call after a tick. */
  after(w: SimWorld): void {
    if (w.tick % EVERY) return;
    this.each(w, (k, t, braking) => {
      let l = this.trails.get(k); if (!l) this.trails.set(k, (l = { pts: [], tick: 0 }));
      const n = l.pts.length; if (n && Math.hypot(l.pts[n - 3] - t.x, l.pts[n - 2] - t.z) > 6) l.pts.length = 0;
      l.pts.push(t.x, t.z, braking ? 1 : 0); l.tick = w.tick; if (l.pts.length > KEEP * 3) l.pts.splice(0, 3);
    });
    if (w.tick % 120 === 0) for (const [k, l] of this.trails) if (l.tick < w.tick) this.trails.delete(k);
  }
  /** Part way (`a` 0 to 1) from the last tick to this one. */
  at(key: number, t: Thing, a: number, out: Pose): Pose {
    const p = this.was.get(key);
    if (!p || a >= 1 || Math.abs(p.x - t.x) + Math.abs(p.z - t.z) > 3) { out.x = t.x; out.z = t.z; out.h = t.heading; } else { out.x = p.x + (t.x - p.x) * a; out.z = p.z + (t.z - p.z) * a; out.h = p.h + wrapAngle(t.heading - p.h) * a; }
    return out;
  }
  forget(): void { this.was.clear(); this.trails.clear(); }
}

export type HornWhy = SimEvents['horn']['why'];
export const HORN: Record<HornWhy, string> = { warning: '#ffd84d', hurry: '#ff9a3c', anger: '#ff5145', thanks: '#7ee08a' };
export interface Ring { x: number; z: number; key: number; from: number; seconds: number; why: HornWhy }
export interface Word { text: string; x: number; z: number; key: number; from: number; colour: string }
/** One line in the log. `x`, `z` is where to look. Notes of the same `kind` share a line. */
export interface Note { time: number; kind: string; text: string; colour: string; x: number; z: number }

/** Turns what the world shouts about into things to see: rings, words over the street, and a list of what happened. */
export class Effects {
  readonly rings: Ring[] = []; readonly words: Word[] = []; readonly notes: Note[] = [];
  /** How often each event has come up. */ readonly counts = new Map<string, number>();
  constructor(private readonly w: SimWorld) {
    const cab = w.cab, ped = (id: number): { x: number; z: number } => w.peds.find((p) => p.id === id) ?? cab, g = w.map.graph;
    const on = <K extends keyof SimEvents>(k: K, fn: (e: SimEvents[K]) => void): void => void w.on(k, (e) => { this.counts.set(k, (this.counts.get(k) ?? 0) + 1); fn(e); });
    on('horn', (e) => { this.rings.push({ x: e.x, z: e.z, key: vehicleKey(e.vehicle), from: w.time, seconds: Math.max(0.3, e.seconds), why: e.why }); });
    on('pedScared', (e) => this.say('scared!', ped(e.ped), '#ffd84d', pedKey(e.ped)));
    on('collision', (e) => this.say(`${e.with === 'vehicle' ? `hit a ${w.vehicles.find((v) => v.id === e.id)?.kind ?? 'vehicle'}` : e.with === 'ped' ? 'hit a person' : `hit a ${e.with === 'solid' ? 'wall' : e.with}`} ${(e.impulse / 1000).toFixed(1)} kN s`, e, '#ff5145', NaN, true));
    on('nearMiss', (e) => this.say(`near miss ${e.distance.toFixed(1)} m`, cab, '#ff9a3c', CAB_KEY, true));
    on('redLight', () => this.say('you ran a red', cab, '#ff5145', CAB_KEY, true)); on('rescued', (e) => this.say('wedged: put back on the road', e, '#ff9a3c', NaN, true)); on('hail', (e) => this.say('taxi!', ped(e.ped), '#ffb548', pedKey(e.ped)));
  }
  /** Words that float up from a place, or from a thing if it has a `key`. `log` also writes them in the list. */
  say(text: string, at: { x: number; z: number }, colour: string, key = NaN, log = false): void {
    this.words.push({ text, x: at.x, z: at.z, key, from: this.w.time, colour }); if (this.words.length > 60) this.words.shift(); if (log) this.note(text.replace(/[\d.].*$/, ''), text, at, colour);
  }
  note(kind: string, text: string, at: { x: number; z: number }, colour: string): void { this.notes.push({ time: this.w.time, kind, text, colour, x: at.x, z: at.z }); if (this.notes.length > 400) this.notes.shift(); }
  /** The newest note of each kind and how many there have been, newest last. */
  latest(n: number): { note: Note; count: number }[] { const by = new Map<string, { note: Note; count: number }>(); for (const k of this.notes) { const was = by.get(k.kind); by.delete(k.kind); by.set(k.kind, { note: k, count: (was?.count ?? 0) + 1 }); } return [...by.values()].slice(-n); }
  /** Drops what has faded. */
  tidy(): void {
    const t = this.w.time; for (let i = this.rings.length - 1; i >= 0; i--) if (t > this.rings[i].from + this.rings[i].seconds + 1.2) this.rings.splice(i, 1);
    for (let i = this.words.length - 1; i >= 0; i--) if (t > this.words[i].from + 2.4) this.words.splice(i, 1);
  }
}
