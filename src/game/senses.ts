/** What a passenger notices. Turns the sim into the things a conversation reacts to, and answers the story's questions about the drive. */
import { wrapAngle, type Place, type RideGoal, type RideTrigger, type SimWorld, type Vehicle } from '../contracts';
import { cabKit } from '../contracts';
import { SWITCHES, slug, type RideDrive } from '../story';
import { elapsedMinute, sunHeight } from '../sim/clock';
import { streetEdges, type Places } from './places';
import { clamp, pointAt, type Trip } from './trip';

/** How far away you would point at one of these through a cab window. */
const SIGHT: Partial<Record<Place['kind'], number>> = { landmark: 130, bridge: 70, park: 90, station: 80, museum: 80, theatre: 55, hospital: 70, market: 70 };
export const sightOf = (p: Place): number => SIGHT[p.kind] ?? 50;
const ROUGH_FOR = 28;
/** Waterloo Bridge is as much Waterloo Bridge at the ends as in the middle, or from the road underneath. */
function outline(world: SimWorld, p: Place): number[] {
  const out = [p.x, p.z, p.stop.x, p.stop.z]; if (p.kind !== 'bridge' && p.kind !== 'street') return out;
  const { edges, names } = world.map.graph, own = streetEdges(world.map, p.id), all = own.length ? own : p.real ? streetEdges(world.map, slug(names[edges[p.stop.edge]?.name] ?? '')) : [];
  for (const id of all) { const e = edges[id]; for (let t = 0; t < e.length; t += 25) { const q = pointAt(e.line ?? e.pts, t); out.push(q.x, q.z); } } return out;
}

export interface SensesOptions {
  luggage?: (word: string) => number;
  day?: boolean; places: Places; trip: Trip; /** Place ids the script talks about. */ watch: string[]; goals: RideGoal[]; dropoff: () => string; month: number; satnav: () => boolean;
  /** Dashboard minutes at which they are late, or null. */ deadline: number | null; /** Real seconds this should take. */ expected: number; /** What the sat-nav said, in the same seconds. */ satnavSeconds: number | null;
  /** Pulled up where they get out; pulled up for a stop on the way. */ atKerb: () => boolean; at: (place: string) => boolean; /** Everybody is out at a stop, and coming back. */ waiting: () => boolean;
  visible?: () => number; send: (t: RideTrigger) => void; aboard: (who: string) => boolean; pence: () => number; winning: (goal: string) => boolean; /** They only want to get out, wherever we next stop. */ anywhere: () => boolean;
}
export interface SensesState {
  brassHeld?: boolean; actions?: Record<string, number>; active?: string[]; noise?: number; inside?: boolean; tunnelTime?: number; jolted?: boolean; hatWait?: number;
  comfort: number; weight: number; roughAt: number; time: number; still: number; smoothFor: number; lateSent: boolean; past: string[]; knocks: number; marks: number[]; topMph: number; slowest: number; lostFor: number; rough: Record<string, number> }

export class Senses implements RideDrive {
  s: SensesState;
  private readonly off: (() => void)[] = []; private readonly places: { id: string; p: Place; r: number; close: boolean; /** Its door, its kerb, and for a bridge or a street all of it: x,z pairs. */ at: number[] }[]; private hands = 0; private road = ''; private ten = 0; private lostSaid = -99; /** How long we had stood still when they were last told so. */ private stuckSaid = -Infinity; private turned = 0; private turnFor = 0; private heading: number;
  constructor(private readonly world: SimWorld, private readonly o: SensesOptions, saved?: SensesState) {
    this.s = saved ?? { comfort: 0, weight: 0, roughAt: -99, time: 0, still: 0, smoothFor: 0, lateSent: false, past: [], knocks: 0, marks: [], topMph: 0, slowest: 99, lostFor: 0, rough: {} };
    this.heading = world.cab.heading;
    this.s.actions ??= {};
    const send = o.send;
    o.send = (t) => {
      if (t.kind === 'street') { this.record('street'); this.record('street-' + slug(t.name)); }
      else if (t.kind === 'near') this.record('near-' + t.place);
      else this.record(t.kind === 'hard-brake' ? 'brake' : t.kind);
      send(t);
    };
    this.places = [...new Set(o.watch)].flatMap((id) => { const p = o.places.get(id); return p ? [{ id, p, r: sightOf(p), close: false, at: outline(world, p) }] : []; });
    const rough = (t: RideTrigger, hands: number, key: string): void => { this.s.roughAt = this.s.time; this.s.smoothFor = 0; this.s.knocks++; this.s.rough[key] = (this.s.rough[key] ?? 0) + 1; this.hands = Math.max(this.hands, hands); o.send(t); };
    const on = <K extends Parameters<SimWorld['on']>[0]>(k: K, fn: Parameters<typeof world.on<K>>[1]): void => void this.off.push(world.on(k, fn));
    on('collision', (e) => { if (e.with === 'kerb') { if (e.impulse > 1500) rough({ kind: 'bump' }, 0.3, 'bump'); } else if (e.impulse > 2600) rough({ kind: 'crash' }, 1.5, 'crash'); else if (e.impulse > 700) rough({ kind: 'bump' }, 0.4, 'bump'); });
    on('nearMiss', (e) => { if (e.speed > 4) rough({ kind: 'near-miss' }, 0.8, 'near-miss'); });
    on('hardBrake', () => rough({ kind: 'hard-brake' }, 0.5, 'hard-brake'));
    on('hardCorner', () => rough({ kind: 'hard-corner' }, 0.5, 'hard-corner'));
    on('bump', (e) => { if (e.g > 0.35) rough({ kind: 'bump' }, 0.3, 'bump'); });
    on('airborne', (e) => { if (e.seconds > 0.25) rough({ kind: 'airborne' }, 0.8, 'airborne'); });
    on('savoyTurn', () => { this.hands = Math.max(this.hands, 0.4); o.send({ kind: 'savoy' }); });
    on('redLight', () => o.send({ kind: 'red-light' })); on('wrongWay', () => o.send({ kind: 'wrong-way' })); on('speedCamera', () => o.send({ kind: 'speeding' })); on('thunder', (e) => { if (e.distance < 3000) o.send({ kind: 'thunder' }); });
    on('street', (e) => { this.road = e.name; if (e.name) o.send({ kind: 'street', name: e.name }); });
  }
  sealed(): void { this.o.send({ kind: 'sealed' }); }
  setExpected(seconds: number): void { this.o.expected = seconds; }
  setDeadline(minutes: number | null): void { this.o.deadline = minutes; this.s.lateSent = false; }
  dispose(): void { for (const f of this.off) f(); this.off.length = 0; }

  /** Every tick. */
  step(dt: number): void {
    const s = this.s, c = this.world.cab, v = Math.abs(c.speed);
    s.time += dt; this.hands = Math.max(0, this.hands - dt);
    if (v > 1) { s.comfort += c.comfort * dt; s.weight += dt; }
    const was = s.still; s.still = v < 0.6 ? s.still + dt : 0; if (s.still === 0) this.stuckSaid = -Infinity; if (s.still > 0.8 && was <= 0.8 && s.time > 5) this.o.send({ kind: 'stop' });
    this.corner(dt, v);
    const kit = cabKit(c);
    if (kit.brassHorn && !s.brassHeld) this.record('brass');
    s.brassHeld = !!kit.brassHorn;
    if (kit.redButton) this.record('button');
    if (kit.brassHorn || c.horn) s.noise = Math.max(s.noise ?? 0, kit.brassHorn ? 120 : 95);
    s.topMph = Math.max(s.topMph, v * 2.237);
    if ((this.ten += dt) >= 0.1) { this.look(this.ten); this.ten = 0; }
  }
  /** A corner is most of a right angle in a few seconds of driving. Spinning round on the spot is not one. */
  private corner(dt: number, v: number): void {
    const h = this.world.cab.heading, d = wrapAngle(h - this.heading); this.heading = h;
    if (Math.abs(d) < 0.002 * (dt * 60) || v < 1.5) { this.turnFor += dt; if (this.turnFor > 0.7) { this.turned = 0; this.turnFor = 0; } return; }
    this.turnFor = 0; this.turned = Math.sign(d) === Math.sign(this.turned) || this.turned === 0 ? this.turned + d : d;
    if (Math.abs(this.turned) > 1.05) { if (!this.world.cab.savoy) this.o.send({ kind: this.turned < 0 ? 'left' : 'right' }); this.turned = 0; }
  }
  private record(action: string): void { this.s.actions![action] = this.times(action) + 1; }
  times(action: string): number {
    if (action.startsWith('item-')) return this.o.luggage?.(action.slice(5)) ?? 0;
    return this.s.actions?.[action] ?? 0;
  }
  did(action: string): boolean {
    const kit = cabKit(this.world.cab);
    switch (action) {
      case 'mirror-up': return !!kit.mirrorUp;
      case 'mirror-down': return !kit.mirrorUp;
      case 'lights-off': return !!kit.lightsOff;
      case 'lights-on': return !kit.lightsOff;
      case 'heat-on': return !!kit.heat;
      case 'heat-off': return !kit.heat;
      case 'taxi-on': return this.world.cab.forHire;
      case 'taxi-off': return !this.world.cab.forHire;
      default: return this.times(action) > 0;
    }
  }
  dayShift(): boolean { return this.o.day ?? !this.dark(); }
  metresLeft(): number { return this.o.trip.metresLeft(); }
  clockMinutes(): number { return this.clock; }
  gentle(): boolean { return (this.s.tunnelTime ?? 0) >= 1 && !this.s.jolted; }
  /** The named road can be a deliberate wrong turn, off the suggested route. */
  junction(street: string): boolean {
    const { trip } = this.o, c = this.world.cab, g = this.world.map.graph, edge = g.edges[c.edge], range = clamp(Math.abs(c.speed) * 8, 32, 95);
    if (trip.route?.turns.some((t) => t.at >= trip.along && t.at - trip.along <= range && slug(t.onto) === street)) return true;
    if (!edge || slug(g.names[edge.name]) === street) return false;
    return [g.nodes[edge.a], g.nodes[edge.b]].some((node) => {
      const dx = node.x - c.x, dz = node.z - c.z;
      return Math.hypot(dx, dz) <= range && dx * Math.sin(c.heading) - dz * Math.cos(c.heading) > -2 && node.edges.some((id) => slug(g.names[g.edges[id].name]) === street);
    });
  }
  private observe(dt: number): void {
    const { cab: c, map, vehicles, peds } = this.world, s = this.s, e = map.graph.edges[c.edge];
    const now = SWITCHES.filter((a) => this.did(a));
    if (c.horn && !cabKit(c).brassHorn) now.push('horn');
    if (c.surface === 2 || (e?.cab && !e.car)) now.push('taxi-lane');
    if (vehicles.some((v) => v.kind === 'police' && Math.hypot(c.x - v.x, c.z - v.z) < 32)) now.push('police');
    for (const p of this.world.streets?.active ?? []) if (Math.hypot(c.x - p.x, c.z - p.z) < 30) {
      now.push('signal-' + p.id);
      if (p.kind === 'hat' || p.id === 'hat') now.push('hat');
    }
    for (const cue of cabKit(c).storySignals ?? []) { now.push(cue); if (!cue.startsWith('signal-')) now.push('signal-' + cue); }
    let child = Infinity;
    for (const p of peds) if (p.underTen) child = Math.min(child, Math.hypot(c.x - p.x, c.z - p.z));
    if (child < 35) now.push('children');
    if ((child < 10 || now.includes('window')) && (this.o.visible?.() ?? 0) > 1) now.push('seen', 'together');
    s.hatWait = now.includes('hat') && this.stopped() ? (s.hatWait ?? 0) + dt : 0;
    if (s.hatWait >= 1) now.push('stopped-for-hat');
    const inTunnel = s.inside ?? !!e?.tunnel;
    cabKit(c).darkTunnel = inTunnel;
    if (inTunnel) {
      now.push('tunnel'); s.tunnelTime = (s.tunnelTime ?? 0) + dt;
      if (this.mph() > 20 || s.time - s.roughAt < dt || Math.abs(c.gLat) > 0.4 || Math.abs(c.gLong) > 0.45) s.jolted = true;
    }
    for (const a of new Set(now)) if (!s.active?.includes(a)) this.record(a);
    s.active = now;
    // Cabin noise is an estimate. A horn or a knock counts even between samples.
    s.noise = Math.max(s.noise ?? 0, s.time - s.roughAt < dt ? 85 : 42 + 24 * c.throttle + 0.55 * this.mph());
  }
  private look(dt: number): void {
    const s = this.s, o = this.o, c = this.world.cab;
    this.observe(dt);
    for (const w of this.places) {
      let close = false; for (let q = 0; q < w.at.length && !close; q += 2) close = Math.hypot(w.at[q] - c.x, w.at[q + 1] - c.z) < w.r;
      if (close && !w.close) { o.send({ kind: 'near', place: w.id }); if (!s.past.includes(w.id)) s.past.push(w.id); }
      w.close = close;
    }
    if (s.still > 22 && s.still - this.stuckSaid > 45 && !o.atKerb()) { this.stuckSaid = s.still; o.send({ kind: 'stuck' }); }
    if (c.comfort > 0.82 && Math.abs(c.speed) > 3) { s.smoothFor += dt; if (s.smoothFor > 60) { s.smoothFor = 0; o.send({ kind: 'smooth' }); } }
    if (!o.trip.lost()) s.lostFor = Math.max(0, s.lostFor - dt); else { s.lostFor += dt; if (s.time - this.lostSaid > 45) { this.lostSaid = s.time; o.send({ kind: 'lost' }); } }
    if (!s.lateSent && this.willBeLate()) { s.lateSent = true; o.send({ kind: 'late' }); }
    const done = o.trip.progress() * 100; for (let k = 10; k < 100; k += 5) if (done >= k && !s.marks.includes(k)) { s.marks.push(k); o.send({ kind: 'progress', at: k }); }
  }
  private get clock(): number { return this.world.clock.minutes; }
  private minutesPast(deadline: number): number { let d = elapsedMinute(this.world.clock) - deadline; if (d < -720) d += 1440; if (d > 720) d -= 1440; return d; }
  /** At this rate they will not make it. */
  private willBeLate(): boolean {
    const { deadline, trip, expected } = this.o; if (deadline === null) return this.s.time > expected * 1.35 + 20;
    // Nobody frets in the first half of the time they have.
    const left = -this.minutesPast(deadline), gone = (this.s.time * this.world.clock.rate) / 60; return gone > left && (trip.secondsLeft() * this.world.clock.rate) / 60 > left + 0.5;
  }

  secondsLeft(): number { return this.o.atKerb() ? 0 : this.o.anywhere() ? 6 : this.o.trip.secondsToStop(); }
  progress(): number { return this.o.trip.progress(); }
  atKerb(): boolean { return this.o.atKerb(); } at(place: string): boolean { return this.o.at(place); } waiting(): boolean { return this.o.waiting(); }
  atNextStop(): boolean {
    const { leg, last_ } = this.o.trip;
    return leg.stop && leg !== last_ && this.at(leg.place);
  }
  near(place: string): boolean { return this.places.some((w) => w.id === place && w.close); }
  ahead(place: string): boolean { return this.secondsTo(place) !== null; }
  secondsTo(place: string): number | null { const w = this.places.find((x) => x.id === place); return !w || w.close ? null : this.o.trip.secondsTo(w.id, w.at, w.r * 0.9); }
  beenPast(place: string): boolean { return this.s.past.includes(place) && !this.near(place); }
  onRoad(name: string): boolean { return slug(this.road) === slug(name); }
  busy(): boolean { const c = this.world.cab; return this.hands > 0 || c.slip > 0.6 || Math.abs(c.yawRate) > 1.25 || c.airborne; }
  stopped(): boolean { return Math.abs(this.world.cab.speed) < 0.5; } stuck(): boolean { return this.s.still > 20; } lost(): boolean { return this.o.trip.lost(); }
  late(): boolean { const { deadline, expected } = this.o; return deadline !== null ? this.minutesPast(deadline) > 0 : this.s.time > expected * 1.5 + 30; }
  mph(): number { return Math.abs(this.world.cab.speed) * 2.237; }
  comfort(): number { const s = this.s; return clamp((s.weight > 5 ? s.comfort / s.weight : 0.9) - Math.min(0.5, (s.knocks / Math.max(1, s.time / 60)) * 0.06), 0, 1); }
  rough(): boolean { return this.s.time - this.s.roughAt < ROUGH_FOR; }
  raining(): boolean { return this.world.weather.rain > 0.12; } snowing(): boolean { return this.world.weather.snow > 0.12; } foggy(): boolean { return this.world.weather.fog > 0.4; } hot(): boolean { return this.world.weather.temperature > 26; }
  dark(): boolean { return sunHeight(this.world.clock) < -0.02; } satnav(): boolean { return this.o.satnav(); }
  /** At this rate, there sooner than the sat-nav said. */
  beatingSatnav(): boolean { const w = this.o.satnavSeconds; return w === null || this.s.time + this.o.trip.secondsLeft() < w; }
  month(): number { return this.o.month; }
  aboard(who: string): boolean { return this.o.aboard(who); } fare(): number { return this.o.pence() / 100; } winning(goal: string): boolean { return this.o.winning(goal); }
  goingTo(place: string): boolean { const id = this.o.dropoff(); return id === place || this.o.places.get(id)?.kind === place; }
}
