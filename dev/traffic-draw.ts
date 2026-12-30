import type { Crossing, LaneLink, Ped, SignalColour, SimWorld, Vehicle } from '../src/contracts';
import { sunHeight } from '../src/sim/clock';
import type { Streets } from '../src/sim/traffic/api';
import { CAB } from '../src/sim/vehicle/spec';
import { TICK } from '../src/sim/world';
import type { Checks } from './traffic-checks';
import type { Ctx, Ground, View } from './traffic-ground';
import { UP, lightFor, type LaneEnd, type Plan } from './traffic-map';
import { CAB_KEY, HORN, pedKey, vehicleKey, type Effects, type Motion, type Pose } from './traffic-motion';
import { nameOf } from './traffic-names';
import { MOOD, TWO, beam, drawPerson, drawVehicle, glow, paintOf } from './traffic-shapes';

/** The player's cab, a vehicle or a person. */
export interface Pick { kind: 'cab' | 'vehicle' | 'person'; id: number }
export interface Show { trails: boolean; /** Why each vehicle is waiting, and its number. */ labels: boolean; names: boolean; pins: readonly Pick[]; /** Where the cab would land, while the teleport key is held. */ ghost: { x: number; z: number; heading: number } | null; /** The cab's own route. */ route: ArrayLike<number> | null }

const LIGHT: Record<SignalColour, string> = { red: '255,69,58', 'red-amber': '255,122,26', amber: '255,184,28', green: '52,214,96' };
const TURN: Record<LaneLink['turn'], number> = { left: 0, straight: 1, right: 2, uturn: 3 };
/** Colours for the reasons drivers give for not moving. Anything else is grey. */
const WHY: Record<string, string> = { red: '#ff6b5e', amber: '#ffc04a', 'give way': '#ffd84d', 'keep clear': '#7fb4ff', person: '#7ee08a', crossing: '#7ee08a', blocked: '#ff5ce0', lane: '#ff9a3c', squeeze: '#e9c46a', halt: '#5fd6c8' };
const PROBLEM = '#ff2bd6';

/** Calls something that may be a method or a field, without upsetting it. */
const ask = (o: object, name: string, ...args: unknown[]): unknown => { const f = (o as Record<string, unknown>)[name]; try { return typeof f === 'function' ? f.apply(o, args) : f; } catch { return undefined; } };
/** Accepts x,z pairs in a flat list, a list of points, or a list of two-number lists. */
const pairs = (v: unknown): number[] | null => {
  if (!v || typeof v !== 'object' || !('length' in v)) return null;
  const list = Array.from(v as ArrayLike<unknown>), out = typeof list[0] === 'number' ? (list as number[]) : list.flatMap((p) => (Array.isArray(p) ? [p[0], p.at(-1)] : p && typeof p === 'object' ? [(p as Pose).x, (p as Pose).z] : [NaN]));
  return out.length >= 4 && out.length % 2 === 0 && out.every(Number.isFinite) ? out : null;
};
/** The line a thing means to take as x,z pairs, if it can tell: `ahead()` or `line()`, or an `ahead(metres)` that gives one point. */
export const wayAhead = (o: object): number[] | null => {
  const f = (o as Record<string, unknown>).ahead, whole = typeof f === 'function' && f.length ? null : pairs(ask(o, 'ahead'));
  if (whole) return whole;
  const line = pairs(ask(o, 'line')); if (line) return line;
  if (typeof f !== 'function') return null;
  const out: number[] = []; for (let d = 0; d <= 60; d += 2) { const p = ask(o, 'ahead', d) as Pose | undefined; if (!p) return null; out.push(p.x, p.z); }
  return pairs(out);
};

export class Painter {
  private readonly pose: Pose = { x: 0, z: 0, h: 0 }; private v!: View; private c!: Ctx; private a = 1; private x0 = 0; private x1 = 0; private z0 = 0; private z1 = 0; private time = 0; private over: OffscreenCanvas | null = null;
  constructor(private readonly world: SimWorld, private readonly streets: Streets | null, private readonly plan: Plan, private readonly ground: Ground, private readonly motion: Motion, private readonly checks: Checks, private readonly effects: Effects) {}

  // Screen position of a point in the world, and whether it could be in the picture.
  private sx(x: number): number { return (x - this.v.x) * this.v.scale + this.v.w / 2; }
  private sy(z: number): number { return (z - this.v.z) * this.v.scale + this.v.h / 2; }
  private seen(x: number, z: number, by = 8): boolean { return x > this.x0 - by && x < this.x1 + by && z > this.z0 - by && z < this.z1 + by; }
  private flat(): void { this.c.setTransform(1, 0, 0, 1, 0, 0); }
  private metres(): void { const { c, v } = this; c.setTransform(v.scale, 0, 0, v.scale, v.w / 2 - v.x * v.scale, v.h / 2 - v.z * v.scale); }
  /** Metres, with this pose at the origin and facing up. */
  private at(p: Pose, dx = 0, dy = 0): void { const s = this.v.scale, a = Math.cos(p.h) * s, b = Math.sin(p.h) * s; this.c.setTransform(a, b, -b, a, this.sx(p.x) + dx * s, this.sy(p.z) + dy * s); }

  /** Draws one picture. `a` is how far between the last tick and this one. `ms` is the time allowed for painting ground; returns how many tiles are still blurred. */
  render(c: Ctx, v: View, a: number, show: Show, ms: number): number {
    const { world } = this, missing = this.ground.prepare(v, ms); this.c = c; this.v = v; this.a = a; this.time = world.time - (1 - a) * TICK;
    this.x0 = v.x - v.w / 2 / v.scale; this.x1 = v.x + v.w / 2 / v.scale; this.z0 = v.z - v.h / 2 / v.scale; this.z1 = v.z + v.h / 2 / v.scale;
    this.ground.draw(c, v, false); this.air();
    if (show.names) this.names(false);
    this.crossings(); for (const q of this.plan.lightsIn(this.x0 - 8, this.z0 - 8, this.x1 + 8, this.z1 + 8)) this.stopLine(q);
    if (show.trails) this.trails();
    const { map } = world, up = (o: { x: number; y: number; z: number }): boolean => o.y - map.terrain(o.x, o.z) > UP, vehicles = world.vehicles.filter((o) => this.seen(o.x, o.z)), people = world.peds.filter((o) => this.seen(o.x, o.z, 3)), high = up(world.cab);
    this.movers(vehicles.filter((o) => !up(o)), people.filter((o) => !up(o)), !high);
    this.bridges(show.names);
    this.movers(vehicles.filter(up), people.filter(up), high);
    this.calls();
    if (show.route) this.path(show.route, '255,194,51', 0.5, true);
    for (const p of show.pins) this.pinned(p);
    if (show.ghost) { this.at({ x: show.ghost.x, z: show.ghost.z, h: show.ghost.heading }); c.strokeStyle = '#ffc233'; c.fillStyle = 'rgba(255,194,51,.25)'; c.lineWidth = 2 / v.scale; c.beginPath(); c.roundRect(-CAB.width / 2, -CAB.length / 2, CAB.width, CAB.length, 0.5); c.fill(); c.stroke(); }
    this.problems(vehicles); if (show.labels) this.labels(vehicles, people); this.shouts();
    this.flat();
    return missing;
  }

  /** Dusk, wet roads, lying snow and fog, laid over the ground only so that nothing that moves gets harder to see. */
  private air(c = this.c): void {
    const { v, world: { weather: w } } = this, wash = (rgb: string, a: number): void => { if (a > 0.01) { c.fillStyle = `rgba(${rgb},${a.toFixed(3)})`; c.fillRect(0, 0, v.w, v.h); } }; c.setTransform(1, 0, 0, 1, 0, 0);
    wash('240,244,250', 0.5 * w.snowCover); wash('8,14,26', 0.14 * w.wet); wash('16,24,52', 0.3 * this.dark()); wash('176,184,194', 0.16 * w.fog);
  }
  /** Bridges go over what is underneath, a little see-through so that nothing hides there. */
  private bridges(names: boolean): void {
    const { c, v } = this; if (!this.plan.decksIn(this.x0, this.z0, this.x1, this.z1).size) return;
    const s = (this.over ??= new OffscreenCanvas(v.w, v.h)); if (s.width !== v.w || s.height !== v.h) { s.width = v.w; s.height = v.h; }
    const k = s.getContext('2d')!; k.globalCompositeOperation = 'source-over'; k.setTransform(1, 0, 0, 1, 0, 0); k.clearRect(0, 0, v.w, v.h); this.ground.draw(k, v, true); k.globalCompositeOperation = 'source-atop'; this.air(k);
    this.flat(); c.globalAlpha = 0.84; c.drawImage(s, 0, 0); c.globalAlpha = 1; if (names) this.names(true);
  }
  /** 0 by day to 1 at night. */
  private dark(): number { return Math.max(0, Math.min(1, (0.1 - sunHeight(this.world.clock)) / 0.24)); }

  /** Street names, places and bus stops. Those of bridges (`high`) come later than the rest, on top of the deck. */
  private names(high: boolean): void {
    const { c, v, world: { map } } = this, zoom = v.scale / v.px; if (zoom < 1.2) return;
    c.textAlign = 'center'; c.textBaseline = 'middle'; const size = Math.min(13, 9 + zoom * 0.4) * v.px; c.font = `600 ${size}px system-ui`; const used = new Map<number, [number, number][]>();
    for (const e of this.plan.roadsIn(this.x0, this.z0, this.x1, this.z1)) {
      const text = map.graph.names[e.name]; if (!text || e.tunnel || (e.bridge || e.layer > 0) !== high) continue;
      const p = e.pts, m = Math.max(3, Math.floor(p.length / 6) * 3), x = this.sx((p[m] + p[m - 3]) / 2), y = this.sy((p[m + 2] + p[m - 1]) / 2); if (x < 0 || y < 0 || x > v.w || y > v.h || e.length * v.scale < c.measureText(text).width + 14 * v.px) continue;
      const near = used.get(e.name) ?? []; if (near.some(([a, b]) => Math.hypot(a - x, b - y) < 330 * v.px)) continue; near.push([x, y]); used.set(e.name, near);
      let h = Math.atan2(p[m + 2] - p[m - 1], p[m] - p[m - 3]); if (h > Math.PI / 2 + 0.01) h -= Math.PI; else if (h < -Math.PI / 2 + 0.01) h += Math.PI;
      c.setTransform(Math.cos(h), Math.sin(h), -Math.sin(h), Math.cos(h), x, y); c.strokeStyle = 'rgba(20,22,26,.5)'; c.lineWidth = 3 * v.px; c.lineJoin = 'round'; c.strokeText(text, 0, 0); c.fillStyle = 'rgba(255,255,255,.62)'; c.fillText(text, 0, 0);
    }
    this.flat(); c.font = `600 ${10.5 * v.px}px system-ui`; let left = 70;
    for (const p of map.places) { if (!this.seen(p.x, p.z, 0) || (this.plan.decksIn(p.x, p.z, p.x, p.z).size > 0) !== high || (zoom < 2.5 && p.kind !== 'station' && p.kind !== 'landmark') || left-- <= 0) continue; const x = this.sx(p.x), y = this.sy(p.z), s = 3.4 * v.px; c.fillStyle = '#ffd9a0'; c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s, y); c.lineTo(x, y + s); c.lineTo(x - s, y); c.fill(); c.strokeStyle = 'rgba(16,17,20,.75)'; c.lineWidth = 3 * v.px; c.strokeText(p.name, x, y + 11 * v.px); c.fillStyle = '#f6dcb4'; c.fillText(p.name, x, y + 11 * v.px); }
    if (zoom >= 3 && !high) for (const b of map.busStops ?? []) if (this.seen(b.x, b.z, 0)) { const x = this.sx(b.x), y = this.sy(b.z), s = Math.max(5 * v.px, 0.6 * v.scale); c.fillStyle = '#c9202c'; c.beginPath(); c.roundRect(x - s, y - s, s * 2, s * 2, s * 0.35); c.fill(); c.fillStyle = '#fff'; c.font = `700 ${s * 1.45}px system-ui`; c.fillText('B', x, y + s * 0.08); }
  }

  /** The stop line in the colour of the light, split when the lane's turns have different lights, and a wash of the same colour over the last few metres. */
  private stopLine(q: LaneEnd): void {
    const { c, v } = this, turns = new Map<number, SignalColour>(); for (const k of q.links) turns.set(TURN[k.turn], lightFor(this.world, k));
    const all = [...turns].sort((a, b) => a[0] - b[0]).map((t) => t[1]), parts = all.every((k) => k === all[0]) ? [all[0]] : all, w = (q.half * 2) / parts.length;
    this.at({ x: q.x, z: q.z, h: Math.atan2(q.dx, -q.dz) });
    parts.forEach((k, i) => {
      const x = -q.half + i * w, wide = k === 'green' ? Math.max(0.24, 1.8 / v.scale) : Math.max(0.42, 2.8 / v.scale), g = c.createLinearGradient(0, 0, 0, 9); g.addColorStop(0, `rgba(${LIGHT[k]},${k === 'green' ? 0.24 : 0.36})`); g.addColorStop(1, `rgba(${LIGHT[k]},0)`);
      c.fillStyle = g; c.fillRect(x, 0, w, 9); c.fillStyle = `rgb(${LIGHT[k]})`; c.fillRect(x + 0.03, -wide / 2, w - 0.06, wide);
      if (k === 'red-amber') { c.fillStyle = `rgb(${LIGHT.amber})`; c.fillRect(x + 0.03, 0, w - 0.06, wide / 2); c.fillStyle = `rgb(${LIGHT.red})`; c.fillRect(x + 0.03, -wide / 2, w - 0.06, wide / 2); }
    });
  }

  private crossings(): void {
    const { c, v, world } = this, t = this.time, r = Math.max(0.34 * v.scale, Math.min(2.6, 1 + (0.3 * v.scale) / v.px) * v.px);
    for (const w of this.plan.crossingsIn(this.x0, this.z0, this.x1, this.z1)) {
      const l = Math.hypot(w.bx - w.ax, w.bz - w.az) || 1, ux = (w.bx - w.ax) / l, uz = (w.bz - w.az) / l, ends = [[w.ax - ux * 0.8, w.az - uz * 0.8], [w.bx + ux * 0.8, w.bz + uz * 0.8]]; this.flat();
      if (w.signal >= 0) {
        const s = world.pedSignal?.(w.id) ?? 'stop', on = s !== 'clear' || (t * 2) % 1 < 0.6; if (s !== 'stop') this.strip(w, `rgba(${LIGHT.green},${on ? 0.24 : 0.1})`);
        this.flat(); for (const [x, z] of ends) { const X = this.sx(x), Y = this.sy(z), rgb = s === 'stop' ? LIGHT.red : LIGHT.green; if (on) glow(c, rgb, X, Y, r * 2.4, 0.5); c.beginPath(); c.arc(X, Y, r + v.px, 0, 7); c.fillStyle = '#121316'; c.fill(); if (on) { c.beginPath(); c.arc(X, Y, r, 0, 7); c.fillStyle = `rgb(${rgb})`; c.fill(); } }
      } else if (w.kind === 'zebra') for (const [x, z] of ends) { const X = this.sx(x), Y = this.sy(z), on = (t * 0.8) % 1 < 0.55; if (on) glow(c, '255,170,30', X, Y, r * 3, 0.7); c.beginPath(); c.arc(X, Y, r * 0.8, 0, 7); c.fillStyle = on ? '#ffb52e' : '#8a5a18'; c.fill(); }
    }
    // Places people cross anyway, which the traffic adds for itself.
    const all = this.streets?.net?.crossings ?? []; if (v.scale / v.px < 4) return;
    this.metres(); c.strokeStyle = 'rgba(255,255,255,.2)'; c.lineWidth = Math.max(0.1, 1 / v.scale); c.setLineDash([0.3, 0.5]); c.beginPath();
    for (let i = (world.map.crossings ?? []).length; i < all.length; i++) { const w = all[i]; if (this.seen(w.ax, w.az)) { c.moveTo(w.ax, w.az); c.lineTo(w.bx, w.bz); } }
    c.stroke(); c.setLineDash([]);
  }
  private strip(w: Crossing, fill: string): void { const { c } = this; this.metres(); c.strokeStyle = fill; c.lineWidth = 2.8; c.beginPath(); c.moveTo(w.ax, w.az); c.lineTo(w.bx, w.bz); c.stroke(); }

  /** Two seconds of history: the body colour while rolling, red while braking. */
  private trails(): void {
    const { c, v, motion, world } = this, draw = (key: number, colour: string, wide: number, x: number, z: number): void => {
      const l = motion.trails.get(key), n = l ? l.pts.length / 3 : 0; if (!l || n < 2 || !this.seen(x, z, 30)) return;
      for (let i = 0; i < n; i++) { const p = l.pts, last = i === n - 1; c.strokeStyle = p[i * 3 + 2] ? '#ff4a3a' : colour; c.globalAlpha = 0.65 * ((i + 1) / n) ** 1.5; c.lineWidth = Math.max(1.2 / v.scale, wide * (0.35 + 0.65 * (i / n))); c.beginPath(); c.moveTo(p[i * 3], p[i * 3 + 1]); c.lineTo(last ? x : p[i * 3 + 3], last ? z : p[i * 3 + 4]); c.stroke(); }
    }; this.metres(); c.lineCap = 'round';
    for (const o of world.vehicles) { const p = motion.at(vehicleKey(o.id), o, this.a, this.pose); draw(vehicleKey(o.id), o.kind === 'cab' ? '#9aa3ad' : paintOf(o), o.width * 0.4, p.x, p.z); }
    for (const o of world.peds) { const p = motion.at(pedKey(o.id), o, this.a, this.pose); draw(pedKey(o.id), MOOD[o.anim] ?? '#fff', 0.16, p.x, p.z); }
    const p = motion.at(CAB_KEY, world.cab, this.a, this.pose); draw(CAB_KEY, '#ffc233', 0.8, p.x, p.z); c.globalAlpha = 1; c.lineCap = 'butt';
  }

  private movers(vehicles: Vehicle[], people: Ped[], cab: boolean): void {
    const { c, v, motion, world } = this, w = world.weather, night = this.dark(), lit = night > 0.25 || w.rain > 0.18 || w.fog > 0.19 || w.snow > 0.2, on = { time: this.time, lit }, s = v.scale;
    const all = [...vehicles.map((o) => ({ o, key: vehicleKey(o.id), l: o.length, w: o.width })), ...(cab ? [{ o: null, key: CAB_KEY, l: CAB.length, w: CAB.width }] : [])];
    for (const { o, key, l, w: wide } of all) { const p = motion.at(key, o ?? world.cab, this.a, this.pose); this.at(p, 0.22, 0.28); c.fillStyle = 'rgba(6,8,12,.34)'; c.beginPath(); c.roundRect(-wide / 2, -l / 2, wide, l, Math.min(0.4, wide / 3)); c.fill(); }
    if (lit) { c.globalCompositeOperation = 'lighter'; for (const { o, key, l, w: wide } of all) { if (o && TWO.has(o.kind)) continue; this.at(motion.at(key, o ?? world.cab, this.a, this.pose)); beam(c, 0, -l / 2 + 0.1, wide * 2.8, 11.5, 0.16 + 0.3 * night); } c.globalCompositeOperation = 'source-over'; }
    for (const { o, key } of all) {
      const p = motion.at(key, o ?? world.cab, this.a, this.pose), fat = Math.max(1, Math.min(1.8, ((o && TWO.has(o.kind) ? 2.2 : 4.2) * v.px) / ((o?.width ?? CAB.width) * s))); this.at(p); c.scale(fat, 1 + (fat - 1) * 0.25); // from far off, wide enough to see
      if (o) { drawVehicle(c, o, s, on); continue; }
      const k = world.cab; glow(c, '255,190,50', 0, 0, Math.max(6.5, 20 / s), 0.34); drawVehicle(c, { id: 0, kind: 'cab', length: CAB.length, width: CAB.width, colour: 0, variant: 0, steer: k.steerAngle, braking: k.brake > 0.05 || k.speed < 0.05, indicator: k.hazards ? 2 : k.indicator, siren: false, occupied: !k.forHire }, s, on, true);
    }
    const r = Math.max(0.27 * s, Math.max(1.1, Math.min(2.7, 0.75 + (0.33 * s) / v.px)) * v.px), u = s;
    for (const o of people) { const p = motion.at(pedKey(o.id), o, this.a, this.pose), a = Math.cos(p.h), b = Math.sin(p.h); c.setTransform(a, b, -b, a, this.sx(p.x), this.sy(p.z)); drawPerson(c, o, u, r, this.time, s / v.px >= 15); }
    // Route numbers stay upright whichever way the bus is going; close up there is room for the whole blind along the roof.
    this.flat(); c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const o of vehicles) if (o.label && (o.kind === 'bus' ? s >= 3.4 * v.px : s >= 13 * v.px)) { const p = motion.at(vehicleKey(o.id), o, this.a, this.pose), bus = o.kind === 'bus', size = bus ? Math.max(8.5 * v.px, Math.min(1.35 * s, 22 * v.px)) : 9 * v.px, x = this.sx(p.x), y = this.sy(p.z); c.font = `800 ${size}px system-ui`; c.lineJoin = 'round'; c.strokeStyle = bus ? '#7d0f18' : 'rgba(0,0,0,.6)'; c.lineWidth = size * 0.28; const whole = !bus || s >= 13 * v.px, text = whole ? o.label : o.label.split(/\s/)[0]; if (whole) { let h = Math.atan2(Math.sin(p.h - Math.PI / 2), Math.cos(p.h - Math.PI / 2)); if (Math.abs(h) > Math.PI / 2 + 0.01) h += Math.PI; const k = Math.min(1, (o.length * 0.86 * s) / c.measureText(text).width); c.setTransform(Math.cos(h) * k, Math.sin(h) * k, -Math.sin(h) * k, Math.cos(h) * k, x, y); c.strokeText(text, 0, 0); c.fillStyle = '#fff'; c.fillText(text, 0, 0); this.flat(); } else { c.strokeText(text, x, y); c.fillStyle = '#fff'; c.fillText(text, x, y); } }
  }

  /** Vehicles at the kerb for somebody: a line from the person to the door, green once it is open. */
  private calls(): void {
    const { c, v, world } = this; this.metres();
    for (const k of this.streets?.calls ?? []) {
      const o = world.vehicles.find((q) => q.id === k.vehicle), p = k.ped ? world.peds.find((q) => q.id === k.ped) : undefined; if (!o || !this.seen(o.x, o.z, 30)) continue;
      const there = Math.hypot(k.x - o.x, k.z - o.z) < o.length, x = there ? k.x : o.x, z = there ? k.z : o.z; c.fillStyle = c.strokeStyle = k.open ? '#45e07c' : '#ffd84d'; c.lineWidth = Math.max(0.08, 1.2 / v.scale); // the door has no place until the vehicle has stopped
      if (p) { c.setLineDash([0.5, 0.4]); c.beginPath(); c.moveTo(p.x, p.z); c.lineTo(x, z); c.stroke(); c.setLineDash([]); } if (there) { c.beginPath(); c.arc(x, z, Math.max(0.2, 2.2 / v.scale), 0, 7); c.fill(); }
    }
  }

  /** A line on the road, brightest close by, with a dot every ten metres. */
  private path(p: ArrayLike<number>, rgb: string, wide: number, thin = false): void {
    const { c, v } = this, n = p.length / 2; if (n < 2) return; this.metres(); c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = `rgba(${rgb},${thin ? 0.16 : 0.22})`; c.lineWidth = wide; c.beginPath(); for (let i = 0; i < n; i++) c.lineTo(p[i * 2], p[i * 2 + 1]); c.stroke();
    c.strokeStyle = `rgba(${rgb},${thin ? 0.55 : 0.95})`; c.lineWidth = Math.max(0.1, 1.5 * v.px / v.scale); c.stroke(); c.lineCap = 'butt'; if (thin) return;
    c.fillStyle = `rgb(${rgb})`; for (let i = 1, d = 0, next = 10; i < n; i++) { d += Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]); if (d >= next) { next += 10; c.beginPath(); c.arc(p[i * 2], p[i * 2 + 1], Math.max(0.22, 2.4 * v.px / v.scale), 0, 7); c.fill(); } }
  }

  /** Marks what is pinned: a turning ring, the way it means to go, what it follows and where it will stop. */
  private pinned(p: Pick): void {
    const { c, v, world, motion } = this, o = p.kind === 'cab' ? world.cab : p.kind === 'vehicle' ? world.vehicles.find((k) => k.id === p.id) : world.peds.find((k) => k.id === p.id); if (!o) return;
    const at = motion.at(p.kind === 'cab' ? CAB_KEY : p.kind === 'vehicle' ? vehicleKey(p.id) : pedKey(p.id), o, this.a, { x: 0, z: 0, h: 0 }), way = wayAhead(o), size = 'length' in o ? (o as Vehicle).length : p.kind === 'cab' ? CAB.length : 1;
    if (way) this.path(way, '94,214,255', 'width' in o ? (o as Vehicle).width : 0.6);
    const more = o as unknown as { lead?: Partial<Pose> | null; stopGap?: number; hl?: number };
    if (more.lead && Number.isFinite(more.lead.x) && Number.isFinite(more.lead.z)) { this.metres(); c.strokeStyle = '#ff9a3c'; c.lineWidth = 1.6 * v.px / v.scale; c.setLineDash([0.7, 0.5]); c.beginPath(); c.moveTo(at.x, at.z); c.lineTo(more.lead.x!, more.lead.z!); c.stroke(); c.setLineDash([]); }
    const to = o as unknown as { tx?: number; tz?: number }; if (to.tx && to.tz && Math.hypot(to.tx - at.x, to.tz - at.z) < 60) { this.metres(); c.strokeStyle = 'rgba(94,214,255,.8)'; c.lineWidth = 1.4 * v.px / v.scale; c.setLineDash([0.25, 0.35]); c.beginPath(); c.moveTo(at.x, at.z); c.lineTo(to.tx, to.tz); c.stroke(); c.setLineDash([]); } // where a person is making for
    if (way && Number.isFinite(more.stopGap) && more.stopGap! < 70) { // the bar it will not cross, measured from the front bumper
      let left = Math.max(0, more.stopGap!) + (more.hl ?? size / 2) - Math.max(0, Math.sin(at.h) * (way[0] - at.x) - Math.cos(at.h) * (way[1] - at.z));
      for (let i = 2; i < way.length; i += 2) { const dx = way[i] - way[i - 2], dz = way[i + 1] - way[i - 1], l = Math.hypot(dx, dz) || 1e-6; if (left > l) { left -= l; continue; } const f = Math.max(0, left) / l, x = way[i - 2] + dx * f, z = way[i - 1] + dz * f, rx = (-dz / l) * 1.5, rz = (dx / l) * 1.5; this.metres(); c.strokeStyle = '#ff5145'; c.lineWidth = Math.max(0.22, 2.4 * v.px / v.scale); c.beginPath(); c.moveTo(x - rx, z - rz); c.lineTo(x + rx, z + rz); c.stroke(); break; }
    }
    this.flat(); const R = Math.max((size / 2 + 0.9) * v.scale, 10 * v.px), turn = performance.now() / 1400; c.strokeStyle = '#5ed6ff'; c.lineWidth = 2 * v.px; c.setLineDash([R * 0.5, R * 0.285]); c.lineDashOffset = -turn * R; c.beginPath(); c.arc(this.sx(at.x), this.sy(at.z), R, 0, Math.PI * 2); c.stroke(); c.setLineDash([]); c.lineDashOffset = 0;
  }

  private pill(text: string, x: number, y: number, fill: string, ink = '#101114', size = 10): void {
    const { c, v } = this, s = size * v.px; c.font = `700 ${s}px system-ui`; c.textAlign = 'center'; c.textBaseline = 'middle'; const w = c.measureText(text).width + s * 0.9; c.fillStyle = fill; c.beginPath(); c.roundRect(x - w / 2, y - s * 0.72, w, s * 1.44, s * 0.5); c.fill(); c.strokeStyle = 'rgba(10,11,14,.7)'; c.lineWidth = v.px; c.stroke(); c.fillStyle = ink; c.fillText(text, x, y + s * 0.05);
  }

  /** What should not happen: overlaps ringed in pink, people under wheels, vehicles off the road, and how long the stuck ones have been stuck. */
  private problems(vehicles: Vehicle[]): void {
    const { c, v, checks } = this, beat = 0.5 + 0.5 * Math.sin(performance.now() / 160);
    const outline = (o: { x: number; z: number; heading: number; length: number; width: number }): void => { this.at({ x: o.x, z: o.z, h: o.heading }); c.strokeStyle = PROBLEM; c.lineWidth = 2.6 * v.px / v.scale; c.beginPath(); c.roundRect(-o.width / 2, -o.length / 2, o.width, o.length, 0.3); c.stroke(); };
    const ring = (x: number, z: number, text: string): void => { this.flat(); const X = this.sx(x), Y = this.sy(z), R = Math.max(5.5 * v.scale, 17 * v.px) * (1 + 0.12 * beat); c.strokeStyle = PROBLEM; c.lineWidth = 2.4 * v.px; c.globalAlpha = 0.55 + 0.45 * beat; c.beginPath(); c.arc(X, Y, R, 0, 7); c.stroke(); c.globalAlpha = 1; this.pill(text, X, Y - R - 8 * v.px, PROBLEM, '#fff'); };
    for (const p of checks.pairs) if (this.seen(p.a.x, p.a.z)) { outline(p.a); outline(p.b); ring((p.a.x + p.b.x) / 2, (p.a.z + p.b.z) / 2, `overlap ${p.depth.toFixed(1)} m`); }
    for (const p of checks.under) if (this.seen(p.x, p.z)) ring(p.x, p.z, 'under a vehicle');
    for (const o of vehicles) {
      const still = checks.still(o.id), bad = checks.offRoad.has(o.id); if (bad) { outline(o); this.flat(); this.pill('off the road', this.sx(o.x), this.sy(o.z), PROBLEM, '#fff'); }
      if (still >= 20) { this.flat(); const text = `${Math.floor(still)} s`; this.pill(text, ...this.beside(o, -1, text, 10), still >= 90 ? '#ff5145' : still >= 45 ? '#ff9a3c' : '#ffd84d'); }
    }
  }

  /** Where a pill goes: above or below a vehicle that lies across the screen, beside one that points up or down it. `side` is 1 for below or right. */
  private beside(o: Vehicle, side: 1 | -1, text: string, size: number): [number, number] {
    const { v, c } = this, up = Math.abs(Math.cos(o.heading)) > 0.75, x = this.sx(o.x), y = this.sy(o.z); c.font = `700 ${size * v.px}px system-ui`;
    return up ? [x + side * ((o.width / 2) * v.scale + c.measureText(text).width / 2 + (size * 0.45 + 3) * v.px), y] : [x, y + side * ((Math.abs(Math.cos(o.heading)) * o.length * 0.35 + o.width / 2) * v.scale + (size * 0.72 + 2) * v.px)];
  }

  private labels(vehicles: Vehicle[], people: Ped[]): void {
    const { v } = this, close = v.scale / v.px >= 9; this.flat();
    if (v.scale / v.px >= 13) for (const o of people) { this.pill(`${o.id} ${nameOf('doing', (o as { doing?: unknown }).doing)?.toLowerCase() ?? o.anim}`, this.sx(o.x), this.sy(o.z) + 14 * v.px, 'rgba(18,20,24,.7)', MOOD[o.anim] ?? '#fff', 8); }
    for (const o of vehicles) { const why = (o as { why?: unknown }).why, text = typeof why === 'string' && why !== 'go' ? (close ? `${o.id} ${why}` : why) : close ? String(o.id) : ''; if (text) this.pill(text, ...this.beside(o, 1, text, 8.5), typeof why === 'string' && why !== 'go' ? (WHY[why] ?? '#c9ced3') : 'rgba(18,20,24,.7)', typeof why === 'string' && why !== 'go' ? '#101114' : '#d7dade', 8.5); }
  }

  /** Horns as rings that spread with the reason in words, and words that float up. */
  private shouts(): void {
    const { c, v, effects, motion, world } = this, t = this.time; this.flat();
    const where = (key: number, x: number, z: number): [number, number] => { if (Number.isNaN(key)) return [x, z]; const o = key === CAB_KEY ? world.cab : key & 1 ? world.peds.find((p) => pedKey(p.id) === key) : world.vehicles.find((k) => vehicleKey(k.id) === key); if (!o) return [x, z]; const p = motion.at(key, o, this.a, this.pose); return [p.x, p.z]; };
    for (const r of effects.rings) {
      const [x, z] = where(r.key, r.x, r.z); if (!this.seen(x, z, 20)) continue; const X = this.sx(x), Y = this.sy(z), age = t - r.from; c.strokeStyle = HORN[r.why] ?? '#fff';
      for (let from = 0; from <= r.seconds; from += 0.28) { const u = (age - from) / 1.05; if (u < 0 || u > 1) continue; c.globalAlpha = (1 - u) ** 1.4; c.lineWidth = (3.2 - 2 * u) * v.px; c.beginPath(); c.arc(X, Y, Math.max(10 * v.px, 2 * v.scale) + u * Math.max(34 * v.px, 8 * v.scale), 0, 7); c.stroke(); }
      const fade = Math.max(0, Math.min(1, (r.seconds + 1.1 - age) / 0.5)); if (fade > 0) { c.globalAlpha = fade; this.pill(r.why, X, Y - Math.max(24 * v.px, 3 * v.scale), HORN[r.why] ?? '#fff', '#101114', 11); } c.globalAlpha = 1;
    }
    for (const w of effects.words) { const [x, z] = where(w.key, w.x, w.z); if (!this.seen(x, z, 4)) continue; const u = (t - w.from) / 2.3; if (u < 0 || u > 1) continue; c.globalAlpha = u > 0.7 ? (1 - u) / 0.3 : 1; this.pill(w.text, this.sx(x), this.sy(z) - (16 + 26 * u) * v.px, w.colour, '#101114', 11.5); c.globalAlpha = 1; }
  }
}
