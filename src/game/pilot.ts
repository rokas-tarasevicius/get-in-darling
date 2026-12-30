/** Drives the cab along a route with the same controls a player has: for the autopilot test hook, demos, and the bots that play whole shifts. */
import { NO_INPUT, headingOf, wrapAngle, type CabInput, type EdgePos, type P2, type Route, type SimWorld } from '../contracts';
import { SWITCHES, waitsIn, type RideScript } from '../story';
import type { Fare } from './fare';
import { createDriver, type Driver } from '../sim/driver';
import { clipsFront } from '../sim/driver/traffic';
import { steerLock } from '../sim/vehicle/steering';

export interface Temper { /** m/s on a clear road. */ top: number; /** Sideways, braking and pulling away, m/s². */ side: number; brake: number; go: number; lights: boolean }
export const TEMPERS = { /** Somebody's grandmother is in the back. */ calm: { top: 11.2, side: 1.9, brake: 1.7, go: 1.5, lights: true }, /** A cabbie getting on with it. */ brisk: { top: 14, side: 3.2, brake: 3, go: 2.6, lights: true }, /** Somebody is chasing. */ wild: { top: 23, side: 7, brake: 8, go: 6, lights: false } } satisfies Record<string, Temper>;


/** The full cab has a route planner, signals and a turning circle. The lightweight story simulator has none of those. */
export class Pilot {
  private revision = 0;
  private readonly basic: SimplePilot;
  private readonly driver: Driver | null;
  private using = false;
  private aim: P2 = { x: 0, z: 0 };
  private to: EdgePos | P2 | null = null;
  private arrive: number | undefined;
  private last = Infinity;
  private idle = 0;
  constructor(private readonly world: SimWorld, public temper: Temper = TEMPERS.calm, solid = true) {
    this.basic = new SimplePilot(world, temper, solid);
    this.driver = solid ? createDriver(world, { hurry: temper.lights ? (temper.go < 2 ? 0.51 : 0.62) : 1, signals: temper.lights }) : null;
  }
  get busy(): boolean { return this.to !== null; }
  get far(): number { return Math.hypot(this.world.cab.x - this.aim.x, this.world.cab.z - this.aim.z); }
  get route(): Route | null { return this.using ? this.driver!.route : this.basic.route; }
  get stalled(): number { return this.using ? 0 : this.basic.stalled; }
  stop(): void { this.driver?.cancel(); this.to = null; this.basic.stop(); this.using = false; }
  /** Go to `to` and pull up at `aim`, facing `heading` if there is a way round to it. */
  go(to: EdgePos | P2, aim: P2, heading?: number): void {
    this.arrive = heading; this.revision = this.world.streets?.revision ?? 0;
    this.basic.temper = this.temper; this.aim = aim; this.to = to; this.idle = 0; this.last = Infinity;
    this.using = this.driver?.goTo(to) ?? false;
    if (!this.using) this.basic.go(to, aim, heading);
  }
  lift(metres?: number): P2 { this.followLocally(); return this.basic.lift(metres); }
  debug(): string { return this.using ? this.driver!.why + ' ' + this.driver!.remaining.toFixed(1) : this.basic.debug(); }
  // A blocked road or an occupied stop beyond the fare radius can leave no solution. Keep the old local
  // manoeuvres for that last stretch and for the fast story tests. Waiting at a light never costs patience.
  followLocally(): void {
    if (this.using && this.to) { this.driver!.cancel(); this.using = false; this.basic.go(this.to, this.aim, this.arrive); }
  }
  drive(dt: number): CabInput {
    if (this.to && this.revision !== (this.world.streets?.revision ?? 0)) this.go(this.to, this.aim, this.arrive);
    if (this.using) {
      const d = this.driver!, i = d.drive();
      if (d.remaining < this.last - 4) { this.last = d.remaining; this.idle = 0; }
      else if (d.why !== 'red light') this.idle += dt;
      if ((d.status === 'arrived' && this.far < 3) || this.idle < (d.status === 'arrived' ? 3 : 65)) return i;
      this.followLocally();
    }
    return this.basic.drive(dt);
  }
}

const STEP = 1, REAR = 1.5, NOSE = 2.44, ROOM = 1.72, DRIFT = 1.9, TIGHT = 1 / 4.9; /** How long to wait for somebody standing in the road. */ const MANNERS = 5;
interface Light { /** Point on the line where the stop line is. */ at: number; x: number; z: number; links: { signal: number; phase: number }[] }

class SimplePilot {
  route: Route | null = null; private x = new Float32Array(0); private z = new Float32Array(0); private limit = new Float32Array(0); private lights: Light[] = []; private i = 0; private to: EdgePos | P2 | null = null; private aim: P2 = { x: 0, z: 0 }; private since = 99; private off = 0; private stuck = 0; private back = 0; private turn = 0; private pedal = 0; private goes = 0; private replan = false; private spot: P2 = { x: 0, z: 0 }; /** Streets that would not let us through. */ private readonly shut = new Set<number>(); private bestFar = Infinity; /** Seconds without getting anywhere, not counting red lights and queues. */ stalled = 0; private held = false; /** Seconds behind something that is not moving, and how long to keep looking for a way round it. */ private behind = 0; private round = 0; private tries = 0; private atRed = false; private readonly input: CabInput = { ...NO_INPUT };
  /** `solid` false when there is nothing to bump into, which saves looking. */
  constructor(private readonly world: SimWorld, public temper: Temper = TEMPERS.calm, private readonly solid = true) {}
  /** Go to `to`, and pull up exactly at `aim`, facing `heading` if there is a way round to it. */
  go(to: EdgePos | P2, aim: P2, heading?: number): void { this.to = to; this.aim = aim; this.arrive = heading; this.stuck = this.back = this.goes = this.behind = this.round = this.tries = 0; this.shut.clear(); this.stalled = 0; this.bestFar = Infinity; this.plan(); }
  private arrive: number | undefined;
  stop(): void { this.to = null; this.route = null; }
  get busy(): boolean { return this.to !== null; }
  /** Metres to where we are pulling up, in a straight line. */
  get far(): number { const c = this.world.cab; return Math.hypot(c.x - this.aim.x, c.z - this.aim.z); }

  private plan(): void {
    const c = this.world.cab, g = this.world.map.graph; this.since = 0; this.off = 0; this.i = 0;
    const avoid = { ...(this.shut.size ? { avoid: this.shut } : {}), ...(this.arrive === undefined ? {} : { arrive: this.arrive, wrongSide: 150 }) }, here = { x: c.x, y: c.y, z: c.z };
    this.route = this.to ? g.route(here, this.to, 'cab', { heading: c.heading, ...avoid }) ?? g.route(here, this.to, 'cab', avoid) ?? g.route(here, this.to, 'cab') : null;
    if (this.route) { this.smooth(this.route.pts); this.speeds(); this.findLights(); }
  }
  /** The line on the map turns corners a cab cannot. Round them off, and keep a door's width from anything solid. */
  private smooth(p: Float32Array): void {
    const xs: number[] = [], zs: number[] = [], ys: number[] = [], n0 = p.length / 3; let left = 0;
    for (let k = 1; k < n0; k++) { const ax = p[k * 3 - 3], az = p[k * 3 - 1], dx = p[k * 3] - ax, dz = p[k * 3 + 2] - az, l = Math.hypot(dx, dz); while (left <= l && l > 1e-6) { xs.push(ax + (dx * left) / l); zs.push(az + (dz * left) / l); ys.push(p[k * 3 - 2] + ((p[k * 3 + 1] - p[k * 3 - 2]) * left) / l); left += STEP; } left -= l; }
    // The last few metres slide over to the kerb.
    const n = xs.length, ox = Float32Array.from(xs), oz = Float32Array.from(zs); if (n > 3) { const ex = this.aim.x - xs[n - 1], ez = this.aim.z - zs[n - 1], d = Math.hypot(ex, ez); if (d < 8) for (let k = Math.max(1, n - 13); k < n; k++) { const f = (k - (n - 13)) / 12, s = f * f * (3 - 2 * f); ox[k] += ex * s; oz[k] += ez * s; } }
    const x = Float32Array.from(ox), z = Float32Array.from(oz), { map } = this.world, c0 = this.world.cab, drift = this.round > 0 ? 4.6 : DRIFT;
    const still = this.round > 0 ? this.world.vehicles.filter((v) => Math.abs(v.speed) < 0.7 && Math.abs(v.y - c0.y) < 3 && (v.x - c0.x) ** 2 + (v.z - c0.z) ** 2 < 2500) : [];
    for (let pass = 0; pass < (this.solid ? 26 : 10); pass++) {
      for (let k = 2; k < n - 2; k++) { // only bends tighter than a cab can take need more than a touch
        const bend = this.bendAt(x, z, k), f = bend > TIGHT ? 0.5 : pass < 6 ? 0.25 : 0; if (!f) continue;
        x[k] += ((x[k - 1] + x[k + 1]) / 2 - x[k]) * f; z[k] += ((z[k - 1] + z[k + 1]) / 2 - z[k]) * f;
      }
      if (still.length && pass % 3 === 2) for (let k = 2; k < Math.min(n - 1, 55); k++) for (const v of still) {
        const g = gapTo(v, x[k], z[k]); if (g.d >= 1.3) continue; const push = (1.3 - g.d) * 0.7; x[k] += g.x * push; z[k] += g.z * push;
      }
      if (this.solid && pass % 5 === 4) for (let k = 2; k < n - 1; k++) {
        const near = map.solidsNear(x[k], z[k], ROOM); if (!near.length) continue; let px = 0, pz = 0;
        for (const s of near) { if (s.minY > ys[k] + 1.7 || s.maxY < ys[k] + 0.25) continue; const r = s.ring, clearance = s.kind === 'parked' ? 1.46 : ROOM; let best = clearance, bx = 0, bz = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const dx = r[i] - r[j], dz = r[i + 1] - r[j + 1], t = Math.max(0, Math.min(1, ((x[k] - r[j]) * dx + (z[k] - r[j + 1]) * dz) / (dx * dx + dz * dz || 1))), ex = x[k] - r[j] - dx * t, ez = z[k] - r[j + 1] - dz * t, d = Math.hypot(ex, ez); if (d < best) { best = d; bx = ex; bz = ez; } } if (best > 1e-3 && clearance - best > Math.hypot(px, pz)) { px = (bx / best) * (clearance - best); pz = (bz / best) * (clearance - best); } }
        // Each metre needs the clearance once. The next smoothing pass rounds the approach.
        x[k] += px; z[k] += pz;
      }
      for (let k = 1; k < n; k++) { const dx = x[k] - ox[k], dz = z[k] - oz[k], d = Math.hypot(dx, dz); if (d > drift) { x[k] = ox[k] + (dx * drift) / d; z[k] = oz[k] + (dz * drift) / d; } }
    }
    this.x = x; this.z = z;
  }
  /** One over the radius, from three points a few metres apart. */
  private bendAt(x: Float32Array, z: Float32Array, k: number): number { const a = Math.max(0, k - 2), b = Math.min(x.length - 1, k + 2), ux = x[k] - x[a], uz = z[k] - z[a], vx = x[b] - x[k], vz = z[b] - z[k], wx = x[b] - x[a], wz = z[b] - z[a], m = Math.hypot(ux, uz) * Math.hypot(vx, vz) * Math.hypot(wx, wz); return m < 1e-6 ? 0 : (2 * Math.abs(ux * vz - uz * vx)) / m; }
  /** How fast each metre can be taken, looking back from every bend and from the end. */
  private speeds(): void {
    const n = this.x.length, v = new Float32Array(n), t = this.temper, slip = Math.max(0.45, 1 - this.world.weather.wet * 0.25 - this.world.weather.snowCover * 0.5);
    for (let k = 0; k < n; k++) v[k] = Math.min(t.top, Math.sqrt((t.side * slip) / Math.max(1e-4, this.bendAt(this.x, this.z, k))));
    v[n - 1] = 0; for (let k = n - 2; k >= 0; k--) v[k] = Math.min(v[k], Math.sqrt(v[k + 1] ** 2 + 2 * t.brake * slip * 0.82 * Math.hypot(this.x[k + 1] - this.x[k], this.z[k + 1] - this.z[k])));
    this.limit = v;
  }
  private findLights(): void {
    const r = this.route!, g = this.world.map.graph; this.lights = []; let from = 0;
    for (const s of r.steps) {
      const e = g.edges[s.edge], node = g.nodes[s.dir === 1 ? e.b : e.a]; if (node.signal < 0) continue;
      const lanes = e.lanes.map((l) => g.lanes[l]).filter((l) => l.dir === s.dir), links = lanes.flatMap((l) => l.links).flatMap((l) => (l.signal >= 0 ? l.phases.map((phase) => ({ signal: l.signal, phase })) : [])); if (!lanes.length || !links.length) continue;
      const p = lanes[0].pts, x = p[p.length - 3], z = p[p.length - 1]; let best = Infinity, at = -1;
      for (let k = from; k < this.x.length; k++) { const d = Math.hypot(this.x[k] - x, this.z[k] - z); if (d < best) { best = d; at = k; } }
      if (at >= 0 && best < 14) { this.lights.push({ at, x, z, links }); from = at; }
    }
  }

  /** A hand from the tow truck: a few metres further along the line, for when the street itself is blocked. */
  lift(metres = 14): P2 { const c = this.world.cab, from = { x: c.x, z: c.z }, n = this.x.length, k = Math.min(n - 2, this.i + metres); if (k > 0) this.world.placeCab(this.x[k], this.z[k], headingOf(this.x[k + 1] - this.x[k], this.z[k + 1] - this.z[k])); this.stalled = this.stuck = this.back = this.goes = 0; this.shut.clear(); this.bestFar = Infinity; this.plan(); return from; }
  /** What it is trying to do, for logs. */
  debug(): string { const l = this.lights.find((x) => (x.at - this.i) * STEP - REAR - NOSE > -2.5); return `metre ${this.i} of ${this.x.length}, limit ${this.limit[this.i]?.toFixed(1)}, back ${this.back.toFixed(1)}, goes ${this.goes}, shut ${this.shut.size}, light ${l ? `${((l.at - this.i) * STEP - REAR - NOSE).toFixed(1)} m ${l.links.map((k) => this.world.signal(k.signal, k.phase)).join('/')}` : 'none'}`; }

  drive(dt: number): CabInput {
    const i = Object.assign(this.input, NO_INPUT), { world, temper: t } = this, c = world.cab, v = c.speed; this.since += dt;
    if (!this.to || !this.route || this.x.length < 2) { i.brake = 1; i.handbrake = Math.abs(v) < 1; if (this.to && this.since > 2) this.plan(); return i; }
    const fx = Math.sin(c.heading), fz = -Math.cos(c.heading), rx = c.x - fx * REAR, rz = c.z - fz * REAR, n = this.x.length;
    let best = Infinity, at = this.i; for (let k = Math.max(0, this.i - 3); k < Math.min(n, this.i + 30); k++) { const d = Math.hypot(this.x[k] - rx, this.z[k] - rz); if (d < best) { best = d; at = k; } } this.i = at;
    this.off = best > 7 ? this.off + dt : 0; if (this.off > 0.8 && this.since > 1.5) { this.plan(); return this.drive(0); }
    // Steer the back wheels onto the line: the front follows, and the back does not cut the corner.
    const look = Math.max(3.4, Math.min(15, 2.8 + Math.abs(v) * 0.62)), k = Math.min(n - 1, at + Math.round(look / STEP)); let tx = this.x[k], tz = this.z[k];
    const end = Math.hypot(this.x[n - 1] - rx, this.z[n - 1] - rz); if (at + look > n - 1 && n > 3) { const hx = this.x[n - 1] - this.x[n - 4], hz = this.z[n - 1] - this.z[n - 4], h = Math.hypot(hx, hz) || 1, over = look - (n - 1 - at) * STEP; tx = this.x[n - 1] + (hx / h) * over; tz = this.z[n - 1] + (hz / h) * over; }
    const a = wrapAngle(headingOf(tx - rx, tz - rz) - c.heading), d = Math.max(2.4, Math.hypot(tx - rx, tz - rz)), lock = Math.atan((2 * 2.99 * Math.sin(Math.max(-1.57, Math.min(1.57, a)))) / d); this.turn += (Math.max(-1, Math.min(1, lock / steerLock(Math.abs(v), 1))) - this.turn) * Math.min(1, dt * 18); i.steer = this.turn;
    if (this.back > 0) { this.back -= dt; i.reverse = true; i.throttle = 0.45; i.steer = -Math.sign(a || 1) * 0.9; if (this.back <= 0 && this.replan) { this.replan = false; this.plan(); } return i; }
    // As fast as the next few metres allow, minus lights and whoever is in front.
    let want = this.limit[Math.min(n - 1, at + Math.round(1 + Math.abs(v) * 0.25))]; const wayLeft = Math.min((n - 1 - at) * STEP - REAR, Math.max(0, end - REAR)); if (at > n - 14) want = Math.min(want, Math.sqrt(2 * t.brake * 0.7 * Math.max(0, wayLeft - 0.3)));
    const road = want; if (t.lights) want = Math.min(want, this.red(v)); want = Math.min(want, this.ahead(want, dt)); i.horn = this.onFoot > MANNERS && this.onFoot < MANNERS + 0.5; this.held = want < 0.3 && road > 0.3; this.patience(dt);
    const left = n - 1 - at; if (left < this.bestFar - 4 || want < 0.05 && !this.held) { this.bestFar = left; this.stalled = 0; } else if (!this.held) this.stalled += dt;
    if (wayLeft < 0.45 || (at >= n - 3 && Math.abs(a) > 1.2)) want = 0;
    const e = want - v, push = e > 0 ? Math.min(t.go, e * 1.3) : Math.max(-t.brake * 1.25, e * 1.6); this.pedal += (push - this.pedal) * Math.min(1, dt * (Math.abs(push) > 5 ? 14 : 6));
    if (want < 0.05 && Math.abs(v) < 0.5) { i.brake = 0.6; i.handbrake = Math.abs(v) < 0.2; } else if (this.pedal > 0.05) i.throttle = Math.min(1, 0.06 + this.pedal / 6.5); else if (this.pedal < -0.55) i.brake = Math.min(1, (-this.pedal - 0.4) / 8.5);
    // Nose against something: back off and look again. The sim lifts out anybody who is truly wedged.
    this.stuck = want > 1 && Math.abs(v) < 0.3 ? this.stuck + dt : Math.abs(v) > 1.5 ? 0 : this.stuck; if (this.stuck > 2.2) {
      this.stuck = 0; this.back = 1.5; this.goes = Math.hypot(c.x - this.spot.x, c.z - this.spot.z) < 14 ? this.goes + 1 : 1; this.spot = { x: c.x, z: c.z };
      // Tried twice in the same place: that street is shut to us, so go round.
      if (this.goes >= 3) { this.goes = 0; const s = this.route.steps, e = c.edge, on = s.findIndex((x) => x.edge === e); if (e >= 0) this.shut.add(e); if (on >= 0 && s[on + 1]) this.shut.add(s[on + 1].edge); this.back = 3.2; this.replan = true; }
    }
    return i;
  }
  private red(v: number): number {
    this.atRed = false;
    const c = this.world.cab, t = this.temper, stop = (v * v) / (2 * t.brake * 1.2);
    for (const l of this.lights) {
      const d = (l.at - this.i) * STEP - REAR - NOSE; if (d < -2.5) continue; if (d > stop + 30) return 99;
      const lit = l.links.map((k) => this.world.signal(k.signal, k.phase)), go = lit.includes('green') || (lit.includes('amber') && d < stop * 0.8); void c;
      this.atRed = !go && d < 60; if (!go) return d < 0.9 ? 0 : Math.sqrt(2 * t.brake * 0.72 * (d - 0.7));
    }
    return 99;
  }
  /** Not into the back of anything, and not over anybody: whatever is on our line, not whatever is in front of the bonnet. */
  private ahead(want: number, dt: number): number {
    const c = this.world.cab, t = this.temper, n = this.x.length, from = this.i + Math.round((REAR + NOSE) / STEP) - 1, look = this.solid ? Math.max(30, 12 + c.speed * c.speed / (1.4 * t.brake)) : 30, to = Math.min(n, from + look); let speed = want, blocked = false;
    for (const o of this.world.vehicles) {
      if ((o.x - c.x) ** 2 + (o.z - c.z) ** 2 > (look + 10) ** 2 || Math.abs(o.y - c.y) > 3) continue;
      if (this.solid && clipsFront(c, o)) { blocked = true; speed = 0; this.pedal = -8; break; }
      for (let k = from; k < to; k++) {
        if (gapTo(o, this.x[k], this.z[k]).d > 1.12) continue;
        // Allow half a second for the pedal to settle and assume the leader can brake at 6 m/s².
        const gap = Math.max(0, (k - from) * STEP - (this.solid ? 2.6 : 1.1)), b = t.brake * 0.7;
        const along = Math.max(0, o.speed * Math.cos(o.heading - headingOf(this.x[Math.min(n - 1, k + 1)] - this.x[k - 1], this.z[Math.min(n - 1, k + 1)] - this.z[k - 1])));
        const leaderStop = along * along / (2 * Math.max(6, b));
        // In the lightweight story simulation the scripted van runs at a fixed pace and has no body.
        const v = this.solid ? Math.sqrt(2 * b * (leaderStop + gap) + (0.5 * b) ** 2) - 0.5 * b : along + Math.sqrt(2 * b * gap);
        if (v < speed) { speed = v; blocked = gap < 3.5 && Math.abs(o.speed) < 0.5; } break;
      }
    }
    let feet = 99; if (t.lights) for (const p of this.world.peds) { if ((p.x - c.x) ** 2 + (p.z - c.z) ** 2 > 400) continue; for (let k = from; k < Math.min(to, from + 16); k++) if (Math.hypot(this.x[k] - p.x, this.z[k] - p.z) < 1.35) { feet = Math.min(feet, Math.sqrt(2 * t.brake * 0.7 * Math.max(0, (k - from) * STEP - 0.8))); break; } }
    // They are waiting for us and we are waiting for them. Somebody has to go first: a touch of the horn, then a crawl, and people step aside.
    this.onFoot = feet < 0.6 && !this.atRed ? this.onFoot + dt : Math.max(0, this.onFoot - dt * 0.4); if (this.onFoot > MANNERS) feet = Math.max(feet, 1.2);
    this.blocked = blocked; return Math.min(speed, feet);
  }
  private blocked = false; /** Seconds held up by people on foot. */ private onFoot = 0;
  /** Waits its turn in a queue; goes round anything that is not one. */
  private patience(dt: number): void {
    this.round = Math.max(0, this.round - dt); this.behind = this.blocked && !this.atRed ? this.behind + dt : Math.max(0, this.behind - dt * 2);
    if (this.behind < (this.temper.lights ? 9 : 4)) return;
    this.behind = 0; this.round = 14; if (++this.tries > 3) { this.tries = 0; const e = this.world.cab.edge; if (e >= 0) this.shut.add(e); this.back = 2.4; this.replan = true; } else this.plan();
  }
}
/** From a point to the side of a vehicle, and which way is away from it. */
function gapTo(o: { x: number; z: number; heading: number; length: number; width: number }, x: number, z: number): { d: number; x: number; z: number } {
  const fx = Math.sin(o.heading), fz = -Math.cos(o.heading), half = Math.max(0, (o.length - o.width) / 2), dx = x - o.x, dz = z - o.z, t = Math.max(-half, Math.min(half, dx * fx + dz * fz)), ex = dx - fx * t, ez = dz - fz * t, d = Math.hypot(ex, ez) || 1e-3; return { d: d - o.width / 2, x: ex / d, z: ez / d };
}

/** Both pilots use the live request and the same switches as the person at the wheel.
 * A bad turn or a missed request must leave the wheel free for the next one. */
export class PassengerRequests {
  private passenger: Fare | null = null;
  private script?: RideScript;
  private readonly timed = new Set<string>();
  private next = 0;
  private last = '';
  private since = 0;
  private count = 0;
  drive(f: Fare | null, i: CabInput, style: 'oblige' | 'early' | 'ignore' = 'oblige'): CabInput {
    if (f !== this.passenger) { this.passenger = f; this.next = 0; this.last = ''; }
    if (style === 'ignore' || !f?.senses || !f.story || f.phase !== 'riding') return i;
    const q = f.senses, t = q.s.time, wait = f.story.waitingFor;
    // A goal can describe the whole trip. When the passenger calls each turn,
    // wait for the call instead of doing them all in the station forecourt.
    if (this.script !== f.story.script) {
      this.script = f.story.script;
      this.timed.clear();
      for (const pause of waitsIn(this.script)) if (pause.kind === 'action') this.timed.add(pause.action);
    }
    // At the last kerb they can still ask for a switch, especially the brass horn.
    if (f.arrived && wait?.kind !== 'action') return i;
    if (style === 'early') {
      if (t < 2 && !this.next) { this.next = t + 1; return { ...i, toggleMirror: true, toggleHeadlights: true, jump: true, heat: true, brassHorn: true }; }
      return i;
    }
    let request = wait?.kind === 'action' ? wait.action : wait?.kind === 'stopped' || wait?.kind === 'pull-over' ? 'stop' : '';
    for (const g of f.goals?.goals ?? []) {
      if (g.kind === 'slow') {
        const mph = Math.abs(q.mph()), cap = g.mph ?? 26;
        // Ease off before the limit. At walking pace a full pedal stroke
        // can carry us over it even after the throttle has been released.
        const spare = cap * 0.91 - mph;
        i = { ...i, throttle: Math.min(i.throttle, Math.max(0, spare * 0.45)), brake: Math.max(i.brake, spare < -0.08 ? 0.2 : 0) };
      }
      if (!request && g.kind === 'do' && !this.timed.has(g.action) && !f.goals?.winning(g.action)) request = g.action;
    }
    const count = q.times(request);
    if (request !== this.last) { this.last = request; this.since = t; this.count = count; }
    // The Savoy turn latches until release. A crossing needs a stretch of moving road before the next stop.
    if (count !== this.count) {
      this.count = count; this.since = t;
      if (request === 'savoy' || request === 'stop') this.next = t + (request === 'stop' ? 4 : 0.3);
    }
    if (t - this.since > 12) return i;
    if (request === 'savoy' && t < this.next) return { ...i, savoy: false };
    if (request === 'stop' && (t < this.next || (wait?.kind !== 'stopped' && wait?.kind !== 'pull-over' && t < 5))) return i;
    if (request === 'stop' || request === 'brake' || (request === 'stopped-for-hat' && q.did('hat'))) return { ...i, throttle: 0, brake: 1 };
    if (request === 'savoy') return { ...i, throttle: 0, steer: 0, handbrake: false, reverse: false, brake: Math.abs(q.mph()) > 4 ? 1 : 0, savoy: true };
    if (!request || t < this.next || (SWITCHES.includes(request) && q.did(request))) return i;
    this.next = t + 0.35;
    switch (request) {
      case 'mirror-up': case 'mirror-down': return { ...i, toggleMirror: true };
      case 'lights-off': case 'lights-on': return { ...i, toggleHeadlights: true };
      case 'heat-on': case 'heat-off': return { ...i, heat: true };
      case 'taxi-on': case 'taxi-off': return { ...i, toggleLight: true };
      case 'brass': return { ...i, brassHorn: true };
      case 'airborne': case 'button': return { ...i, jump: true };
      case 'horn': this.next = t; return { ...i, horn: true };
      default: return i;
    }
  }
}
