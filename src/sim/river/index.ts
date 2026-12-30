import type { Boat, BoatKind, RiverState } from '../../contracts/river';
import type { CabState, Clock, SimEvents, StreetBlast, WeatherState } from '../../contracts';
import { hashString } from '../rng';
import { sunHeight } from '../clock';
import { bodies, gap, HOUR, poseAt, towed, trackOf, type Body, type Pose } from './convoy';
import { Appointment, away, drive, HIDDEN, NEAR } from './meet';
import { SIZE, ships } from './places';
import { departures, guests, lastNight, services, type Service, type When } from './services';
import { standing } from './occasions';
import { tideLevel, tideStream } from './tide';
import type { Track } from './track';

export { tideLevel, tideStream };
interface Hull { boat: Boat; back: number; side: number }
/** One journey under way. `on`: she is there to be seen. A boat only comes or goes where nobody is looking. */
interface Trip { s: Service; key: number; track: Track; more: number; t: number; on: boolean; hulls: Hull[]; stop: number; /** Sails without a timetable. */ guest?: true }
const TUG = ships.find((s) => s.id === 'tug')!;
/** Boats are put on the river or taken off it only this far from the cab, in metres. */
const UNSEEN = 1100;
const fresh = (id: number, kind: BoatKind, variant: number): Boat => { const [length, width] = SIZE[kind]; return { id, kind, x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, speed: 0, turn: 0, length, width, variant, load: 0, berthed: false, party: false, blue: false }; };

/** The Thames: height of the water, the stream, and everything that sails on it. */
export class River implements RiverState {
  level = 0; stream = 0; boats: Boat[] = [];
  private trips = new Map<number, Trip>(); private pose: Pose = { x: 0, z: 0, h: 0, speed: 0, turn: 0 }; private phase: number; /** Out of sight of the water. */ private hidden = true; private ask = 0; private plan: Appointment | null = null; /** By the river's clock: when the cab is expected on the bridge. */ private due = -1; private calls: { s: Service; plan: Appointment; o: number }[] = []; private called = 0; private guest = 0; private look = 0; private want = 1; /** How fast the river's clock goes. */ private pace = 1; private next = 0; private last = -1; private sun: [number, number] = [6, 18]; private day = -1; private anchored: Boat[] = []; private time = 0; private rung = -1; private heard = -1; private replies: { due: number; boat: number; kind: BoatKind; x: number; z: number }[] = [];
  constructor(private readonly host: { clock: Clock; weather: WeatherState; cab: CabState; seed: number; emit?: <K extends keyof SimEvents>(k: K, e: SimEvents[K]) => void; /** The last press of the brass horn. */ blast?: () => StreetBlast | undefined }) {
    const { clock: c, seed } = host; this.phase = hashString(`${c.month}/${c.day}/${Math.floor(c.minutes / 30)}`, seed) % HOUR; this.reset();
  }
  /** The clock was set or the cab was put somewhere else: look at the whole river anew. */
  reset(): void { this.hidden = true; this.plan = null; this.calls = []; this.due = -1; this.pace = 1; this.anew(); this.meet(); }
  private anew(): void { this.trips.clear(); this.next = this.time; this.last = -1; this.update(this.time); }
  step(dt: number): void { this.time += dt; if (this.calls.length) for (let i = 0; i < dt * 60 - 0.5; i++) this.call(); else if (this.plan || this.time >= this.ask) this.meet(Math.ceil(dt * 180 - 0.01)); this.pace += (this.keep() - this.pace) * Math.min(1, dt); this.phase += dt * (this.pace - 1); this.update(this.time); }
  /** The cab may be held up on its way to the bridge, or be quick about it. The river goes a little slower or faster then, so that the two meet all the same. */
  private keep(): number {
    if (this.due < 0) return 1; if (this.time < this.look) return this.want; this.look = this.time + 0.5; const { eta } = drive(this.host.cab), left = this.due - (this.time + this.phase + 3 * HOUR); if (eta < 0.5 || eta > 45 || left < -40) { this.due = -1; return (this.want = 1); } return (this.want = Math.max(0.35, Math.min(1.6, left / eta)));
  }
  /** The cab comes out from behind the houses: see that there is something for it to look at. */
  private meet(few?: number): void {
    const { cab, clock } = this.host; if (this.plan) { const { plan } = this; if (!plan.ask(few)) return; this.plan = null; this.due = plan.due; this.look = 0; if (plan.later) { this.phase += plan.later; this.anew(); } plan.settle(); this.calls = guests.filter((s) => s.sails(this.when())).map((s, i) => ({ s, plan, o: hashString(`${s.id}/${i}`, Math.floor(this.time + this.phase)) })).sort((a, b) => a.o - b.o); this.called = 0; if (few === undefined) while (this.calls.length) this.call(); return; }
    this.ask = this.time + 1; const d = away(cab.x, cab.z); if (d > HIDDEN) this.hidden = true; if (d > NEAR || !this.hidden) return; this.hidden = false; if (lastNight(clock)) return;
    this.plan = new Appointment(cab, this.time + this.phase + 3 * HOUR, this.when(), tideLevel(clock)); if (few === undefined) this.meet();
  }

  /** Asks one more boat without a timetable whether she can come by. Three are enough. */
  private call(): void {
    const next = this.calls.pop(); if (!next || this.called > 2) { this.calls = []; return; } const { s, plan } = next, now = this.time + this.phase + 3 * HOUR, w = this.when();
    for (const { t, accept } of plan.invite(s, now)) {
      const key = 1 << 22 | this.guest++, trip: Trip = { s, key, track: trackOf(s), more: 0, t, on: true, stop: -1, guest: true, hulls: [{ boat: fresh(key * 8, s.kind, s.variants[key % s.variants.length]), back: 0, side: 0 }] }; if (!this.clear(trip)) continue; trip.hulls[0].boat.load = Math.min(1, Math.max(0, s.full(w))); this.trips.set(key, trip); this.called++; accept(); return;
    }
  }
  private when(): When { const { clock, weather } = this.host, day = clock.month * 32 + clock.day; if (day !== this.day) { this.day = day; const up = (m: number): boolean => sunHeight({ ...clock, minutes: m }) > -0.02; let a = 720, b = 720; while (a > 0 && up(a - 5)) a -= 5; while (b < 1435 && up(b + 5)) b += 5; this.sun = [a / 60, b / 60]; } return { clock, weather, stream: this.stream, sun: this.sun }; }
  /** Twice a second is often enough to ask who should be out. */
  private muster(now: number, first: boolean): void {
    const w = this.when(), night = lastNight(w.clock), { cab } = this.host, seen = new Set<number>();
    services.forEach((s, n) => (departures[s.id] ?? []).forEach(([at, more], k) => {
      const track = trackOf(s, more); for (let r = Math.floor((now - at - track.seconds) / HOUR) + 1; at + r * HOUR <= now; r++) {
        const key = (r + 64) * 4096 + n * 16 + k, t = now - at - r * HOUR; seen.add(key); let trip = this.trips.get(key); const isNew = !trip;
        if (!trip) { const variant = s.variants[(((r + k * 3) % s.variants.length) + s.variants.length) % s.variants.length]; trip = { s, key, track, more, t, on: false, stop: -1, hulls: [{ kind: s.kind, back: 0, side: 0 }, ...towed(s)].map((q, i) => ({ boat: fresh(key * 8 + i, q.kind, i ? key + i : variant), back: q.back, side: q.side })) }; this.trips.set(key, trip); }
        const want = !night && s.sails(w); trip.t = t; if (want === trip.on) continue; poseAt(track, t, this.pose);
        if (!(first && isNew) && t > 1 && Math.hypot(this.pose.x - cab.x, this.pose.z - cab.z) < UNSEEN) continue;
        if (want && !this.clear(trip)) continue; trip.on = want; if (want) { const full = Math.min(1, Math.max(0, s.full(w))); for (const h of trip.hulls) Object.assign(h.boat, { load: full * (0.75 + 0.25 * Math.sin(key * 12.9)), party: !!s.party, blue: !!s.blue }); }
      }
    }));
    for (const [key, trip] of this.trips) if (trip.guest ? trip.t > trip.track.seconds || night : !seen.has(key)) this.trips.delete(key);
    this.anchored = standing(w.clock, this.anchored);
  }
  /** Boats of different bands cross in the timetable, and guests are not in it at all. Before one puts out she looks whether such a one is in her way. */
  private clear(a: Trip): boolean {
    const every = 4; for (const b of this.trips.values()) { if (!b.on || b === a || !(a.guest || b.guest || (a.s.band && b.s.band && b.s.band !== a.s.band))) continue; const A = hullsOf(a.s, a.more, every), B = hullsOf(b.s, b.more, every), i0 = Math.ceil(a.t / every), /* where the other one is then falls between two of her places: both count */ j0 = Math.floor((b.t - a.t) / every + i0); for (const p of A) for (const q of B) for (let i = Math.max(i0, i0 - j0), j = Math.max(0, j0); i < p.x.length && j < q.x.length; i++, j++) if (gap(p, i, q, j) < 2 || (j + 1 < q.x.length && gap(p, i, q, j + 1) < 2)) return false; } return true;
  }
  private update(now0: number): void {
    const { clock } = this.host, now = now0 + this.phase + 3 * HOUR, first = this.last < 0; this.level = tideLevel(clock); this.stream = tideStream(clock);
    if (now0 >= this.next || first) { this.next = now0 + 0.5; this.muster(now, first); }
    const list: Boat[] = this.boats; list.length = 0; const dt = first ? 0 : now - this.last; this.last = now;
    for (const trip of this.trips.values()) {
      if (!trip.on) continue; trip.t += dt; if (trip.t > trip.track.seconds) continue; let stop = -1; trip.track.stops.forEach(([a, b], i) => { if (trip.t >= a && trip.t < b) stop = i; });
      if (trip.stop >= 0 && stop < 0 && trip.hulls[0].boat.kind !== 'rib') this.host.emit?.('boatHorn', { boat: trip.hulls[0].boat.id, kind: trip.hulls[0].boat.kind, x: trip.hulls[0].boat.x, z: trip.hulls[0].boat.z, why: 'leaving' }); trip.stop = stop;
      for (const h of trip.hulls) { const p = poseAt(trip.track, trip.t, this.pose, h.back, h.side), b = h.boat; b.x = p.x; b.z = p.z; b.heading = p.h; b.speed = p.speed * this.pace; b.turn = p.turn; b.berthed = stop >= 0; this.float(b, now0); list.push(b); }
    }
    for (const b of this.anchored) { this.float(b, now0); list.push(b); }
    this.answer(list, now0);
    // midnight: everything that has a horn
    const m = clock.minutes; if (clock.month === 1 && clock.day === 1 && m < 1.5 && this.rung !== clock.day && now0 > 0) { this.rung = clock.day; for (const b of list) this.host.emit?.('boatHorn', { boat: b.id, kind: b.kind, x: b.x, z: b.z, why: 'midnight' }); } else if (m > 2) this.rung = -1;
  }
  /** The old tug at Temple Pier knows a brass horn when she hears one, and on the last night of the year the whole river joins in after her. */
  private answer(list: readonly Boat[], now: number): void {
    const b = this.host.blast?.(); if (b && b.time !== this.heard) {
      this.heard = b.time; const near = Math.hypot(b.x - TUG.x, b.z - TUG.z), others = [...list].filter((o) => o.kind !== 'firework' && o.kind !== 'eight' && !o.kind.startsWith('barge') && o.kind !== 'lighter').map((o) => ({ o, d: Math.hypot(o.x - b.x, o.z - b.z) })).sort((p, q) => p.d - q.d);
      if (near < 450) this.replies.push({ due: now + 1.6, boat: 0, kind: 'tug', x: TUG.x, z: TUG.z }); if (lastNight(this.host.clock)) others.slice(0, 14).forEach(({ o }, i) => this.replies.push({ due: now + 7.6 + i * 0.72 + (o.id % 7) * 0.09, boat: o.id, kind: o.kind, x: o.x, z: o.z })); else if (others[0]?.d < 260) this.replies.push({ due: now + 4.2, boat: others[0].o.id, kind: others[0].o.kind, x: others[0].o.x, z: others[0].o.z });
    }
    while (this.replies.length && this.replies[0].due <= now) { const { boat, kind, x, z } = this.replies.shift()!; this.host.emit?.('boatHorn', { boat, kind, x, z, why: 'answer' }); }
  }
  /** Rides the small waves of the river: light boats more than heavy ones, fast boats with the bow up. */
  private float(b: Boat, t: number): void {
    const s = b.id * 1.7, light = Math.min(1, 14 / b.length), gust = 0.6 + this.host.weather.wind * 0.06; b.y = this.level + 0.05 * light * gust * Math.sin(t * 1.1 + s);
    b.pitch = light * gust * 0.012 * Math.sin(t * 0.9 + s * 2) + (b.kind === 'rib' || b.kind === 'lifeboat' ? Math.min(0.09, b.speed * 0.011 * (1.2 - Math.min(1, b.speed / 16))) : 0); b.roll = light * gust * 0.02 * Math.sin(t * 0.8 + s * 3) - Math.max(-0.1, Math.min(0.1, b.turn * b.speed * (light > 0.9 ? 0.25 : 0.06)));
  }
  trail(id: number, step: number, out: Float32Array): number {
    const trip = this.trips.get(Math.floor(id / 8)), n = out.length / 2; if (!trip?.on) return 0; const h = trip.hulls[id % 8], p: Pose = { x: 0, z: 0, h: 0, speed: 0, turn: 0 }, start = h.back + h.boat.length / 2, sailed = trip.track.s[Math.floor(trip.t)] ?? 0; let k = 0;
    for (; k < n && sailed - start - k * step > 0; k++) { poseAt(trip.track, trip.t, p, start + k * step || 0.01, h.side); out[k * 2] = p.x; out[k * 2 + 1] = p.z; } return k;
  }
}
const cache = new Map<string, Body[]>();
function hullsOf(s: Service, more: number, every: number): Body[] { const k = `${s.id}/${more}`; let b = cache.get(k); if (!b) cache.set(k, (b = bodies(s, every, more))); return b; }
