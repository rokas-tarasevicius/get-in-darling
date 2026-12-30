import { NO_INPUT, wrapAngle, type CabInput, type LaneLink, type PedAnim, type Place, type SimWorld, type VehicleKind } from '../src/contracts';
import { createRng, type Rng } from '../src/sim/rng';
import { Path, clamp, pathPoint, pointBox } from '../src/sim/traffic/geom';
import { CAB, TURNING_CIRCLE, lockFor } from '../src/sim/vehicle/spec';
import { TICK } from '../src/sim/world';
import { beside, lightFor } from './traffic-map';

/** Something that drives the player's cab. `why` and `route` are for showing. */
export interface AutoDriver { input(): CabInput; why: string; route: ArrayLike<number> | null; goal: string; reset(): void }

const NOSE = CAB.length / 2, G = { brake: 2.2, side: 2.3 };

/**
 * A plain, careful driver for the cab: takes a route to a random place, steers by aiming at a point a little way ahead,
 * and stops for red lights and for whatever is in the way. Good enough to tour the streets with, not meant for the game.
 * Where something solid blocks the lane it tries a few times and then asks for a `tow` to another place.
 */
export class Pilot implements AutoDriver {
  why = ''; goal = ''; route: number[] | null = null;
  private readonly rng: Rng; private path: Path | null = null; private s = 0; private hint = 0; private rest = 0; private still = 0; private lost = 0; private wall = 0; private back = 0; private tries = 0; private readonly triedAt = { x: 0, z: 0 }; private readonly avoid = new Set<number>();
  private lights: { s: number; links: LaneLink[] }[] = []; private turns: { at: number; turn: string }[] = []; private readonly pt = pathPoint();
  constructor(private readonly w: SimWorld, seed: number, private readonly tow: (to: Place) => void) { this.rng = createRng(seed).fork('viewer pilot'); }

  reset(): void { this.path = null; this.route = null; this.rest = this.still = this.wall = this.back = 0; }

  /** A new place to go. False when nothing can be reached. */
  private plan(): boolean {
    const { w } = this, { graph, places } = w.map, cab = w.cab, near = graph.nearestEdge(cab.x, cab.z, { hintY: cab.y, profile: 'cab' }); // the height tells a bridge from the road under it
    for (let tries = 0; tries < 8; tries++) {
      const p: Place = this.rng.pick(places); if (Math.hypot(p.stop.x - cab.x, p.stop.z - cab.z) < 60) continue;
      const r = graph.route(near ?? { x: cab.x, z: cab.z }, { edge: p.stop.edge, t: p.stop.t }, 'cab', { heading: cab.heading, avoid: this.avoid }); if (!r || r.length < 40) continue;
      this.path = new Path(r.pts); this.goal = p.name; this.s = 0; this.hint = 0; this.lights = []; this.turns = r.turns; this.route = []; for (let i = 0; i < r.pts.length; i += 3) this.route.push(r.pts[i], r.pts[i + 2]);
      // Every light on the way, where the route meets its stop line.
      let from = 0;
      for (let i = 0; i + 1 < r.steps.length; i++) {
        const a = r.steps[i], b = r.steps[i + 1]; let best = Infinity, at = 0; const links: LaneLink[] = [];
        for (const id of graph.edges[a.edge].lanes) for (const k of graph.lanes[id].links) {
          const to = graph.lanes[k.to]; if (k.signal < 0 || !k.cab || graph.lanes[id].dir !== a.dir || to.edge !== b.edge || to.dir !== b.dir) continue;
          const s = this.path.project(k.pts[0], k.pts[2], from, 0, this.path.len); this.path.at(s, this.pt); const d = Math.hypot(this.pt.x - k.pts[0], this.pt.z - k.pts[2]); links.push(k); if (d < best) { best = d; at = s; }
        }
        if (links.length && best < 8) { this.lights.push({ s: at, links }); from = at; }
      }
      return true;
    }
    this.why = 'nowhere to go'; return false;
  }

  input(): CabInput {
    const { w, pt } = this, cab = w.cab, v = cab.speed; if (this.rest > 0) { this.rest -= TICK; return { ...NO_INPUT, brake: 0.6 }; }
    if (!this.path && !this.plan()) { this.rest = 2; return { ...NO_INPUT, brake: 0.6 }; }
    const p = this.path!; this.s = p.project(cab.x, cab.z, this.s, 3, 7, this.hint); this.hint = p.seg(this.s, this.hint); const s = this.s, left = p.len - s;
    if (left < 1.2 && Math.abs(v) < 0.6) { this.why = 'dropping off'; this.rest = 3 + 4 * this.rng(); this.path = null; this.route = null; return { ...NO_INPUT, brake: 0.6 }; }
    this.lost = Math.abs(p.lateral(cab.x, cab.z, s, this.hint)) > 9 ? this.lost + TICK : 0; if (this.lost > 1) { this.reset(); return { ...NO_INPUT, brake: 0.5 }; }

    // How fast: the limit, then the bends, the end, the lights and everybody else.
    let want = (w.map.graph.edges[cab.edge]?.limitMph ?? 20) * 0.447 * 0.95; this.why = 'driving';
    const stop = (gap: number, why: string, then = 0): void => { const q = Math.sqrt(Math.max(0, then * Math.abs(then) + 2 * G.brake * Math.max(0, gap))); if (q < want) { want = gap <= 0.1 && then <= 0 ? 0 : q; this.why = why; } };
    stop(left - 0.4, 'arriving');
    p.at(s, pt, this.hint); let h = pt.h; const askew = Math.abs(wrapAngle(h - cab.heading));
    for (let d = 3; d < 32; d += 3) { p.at(s + d, pt, this.hint); const k = Math.abs(wrapAngle(pt.h - h)) / 3; h = pt.h; if (k > 0.02) stop(d - 3, 'bend', Math.max(2.2, Math.sqrt(G.side / k))); }
    for (const l of this.lights) {
      const gap = l.s - s - NOSE - 0.8; if (gap < -1.5 || gap > 60) continue;
      const seen = l.links.map((k) => lightFor(w, k)); if (seen.includes('green') || (seen.includes('amber') && (v * v) / 7 > gap)) continue;
      stop(gap, 'red light');
    }
    this.others(p, s, v, stop);

    // Steering: aim the middle of the back axle at a point on the line ahead.
    const sin = Math.sin(cab.heading), cos = Math.cos(cab.heading), rx = cab.x + sin * CAB.rear, rz = cab.z - cos * CAB.rear, reach = clamp(3.6 + 0.42 * v, 3.6, 11); p.at(s + CAB.rear + reach, pt, this.hint);
    const off = wrapAngle(Math.atan2(pt.x - rx, rz - pt.z) - cab.heading), dist = Math.max(2, Math.hypot(pt.x - rx, pt.z - rz)), round = Math.max(askew, Math.abs(off)) > 1.2;
    const lock = Math.min(lockFor(round ? TURNING_CIRCLE.savoy : TURNING_CIRCLE.normal), Math.atan((CAB.wheelbase * 8.5) / Math.max(1, v * v)));
    if ((round || askew > 0.7) && want > 2.4) { want = 2.4; if (round) this.why = 'turning round'; }
    // Nose against a wall: back off with the wheels the other way, then have another go.
    this.wall = want > 1 && Math.abs(v) < 0.12 ? this.wall + TICK : 0; if (this.wall > 0.8) {
      this.wall = 0; this.back = 1.5; this.tries = Math.hypot(cab.x - this.triedAt.x, cab.z - this.triedAt.z) < 15 ? this.tries + 1 : 1; this.triedAt.x = cab.x; this.triedAt.z = cab.z;
      if (this.tries > 3) { const e = w.map.graph.nearestEdge(cab.x + Math.sin(cab.heading) * 4, cab.z - Math.cos(cab.heading) * 4, { hintY: cab.y }); if (e) this.avoid.add(e.edge); this.tries = 0; this.reset(); this.tow(this.rng.pick(w.map.places)); return { ...NO_INPUT, brake: 1 }; }
    }
    if (this.back > 0) { this.back -= TICK; this.why = 'backing off'; return { ...NO_INPUT, reverse: true, throttle: v > -1.6 ? 0.45 : 0, steer: -Math.sign(off), savoy: true }; }
    const next = this.turns.find((t) => t.at > s - 6 && t.at < s + 28 && t.turn !== 'straight'), err = want - v;
    this.still = Math.abs(v) < 0.1 && this.why !== 'red light' ? this.still + TICK : 0; if (this.still > 45) this.reset();
    return { ...NO_INPUT, steer: round ? Math.sign(off) : clamp(Math.atan((2 * CAB.wheelbase * Math.sin(off)) / dist) / lock, -1, 1), savoy: round, throttle: want <= 0 ? 0 : clamp(err * 0.45, 0, 0.75), brake: want <= 0 ? 0.6 : err < -0.4 ? clamp(-err * 0.22, 0, 1) : 0, indicator: next ? (next.turn === 'left' ? -1 : 1) : 0 };
  }

  /** Anything on my strip of road now, or about to cross it when I get there. */
  private others(p: Path, s: number, v: number, stop: (gap: number, why: string, then?: number) => void): void {
    const { w, pt } = this, half = CAB.width / 2, far = clamp((v * v) / (2 * G.brake) + 12, 14, 48);
    const near = w.vehicles.filter((o) => Math.hypot(o.x - w.cab.x, o.z - w.cab.z) < far + 12 && Math.abs(o.y - w.cab.y) < 3), people = w.peds.filter((o) => Math.hypot(o.x - w.cab.x, o.z - w.cab.z) < far && Math.abs(o.y - w.cab.y) < 2.5);
    for (let d = NOSE; d < far; d += 1) {
      p.at(s + d, pt, this.hint); const { x, z, h } = pt, t = Math.min(3, (d - NOSE) / Math.max(1.5, v)), gap = d - NOSE - 1.6;
      for (const o of near) {
        const side = half + 0.22; if (pointBox(x, z, o.x, o.z, o.heading, o.length / 2, o.width / 2) < side) { stop(gap, 'traffic', Math.max(0, o.speed * Math.cos(o.heading - h))); return; }
        if (o.speed > 1 && Math.abs(Math.sin(o.heading - h)) > 0.3 && d < 26 && pointBox(x, z, o.x + Math.sin(o.heading) * o.speed * t, o.z - Math.cos(o.heading) * o.speed * t, o.heading, o.length / 2 + 0.8, o.width / 2 + 0.4) < side) { stop(gap - 1, 'giving way'); return; }
      }
      for (const q of people) if (Math.hypot(q.x - x, q.z - z) < half + 0.5 || (q.speed > 0.3 && Math.hypot(q.x + Math.sin(q.heading) * q.speed * t - x, q.z - Math.cos(q.heading) * q.speed * t - z) < half + 0.5)) { stop(gap - 0.8, 'person'); return; }
    }
  }
}

const DRIVERS = import.meta.glob('/src/sim/driver.ts');
/** The part of the game's own driver that the viewer needs. */
interface Cabbie { readonly status: 'idle' | 'driving' | 'waiting' | 'arrived' | 'stuck'; readonly why: string; readonly route: { pts: ArrayLike<number> } | null; goTo(to: Place): boolean; drive(): CabInput }

/** Sends the game's own driver from one random place to the next. */
class Chauffeur implements AutoDriver {
  why = ''; goal = ''; route: number[] | null = null; private from: unknown = null; private rest = 0; private stuck = 0; private readonly rng: Rng; private d: Cabbie;
  constructor(private readonly make: () => Cabbie, private readonly w: SimWorld, seed: number, private readonly tow: (to: Place) => void) { this.rng = createRng(seed).fork('viewer chauffeur'); this.d = make(); }
  reset(): void { this.d = this.make(); this.goal = ''; this.route = null; this.from = null; this.rest = this.stuck = 0; }
  input(): CabInput {
    const { d, w } = this; if (this.rest > 0) { this.rest -= TICK; if (this.rest <= 0) this.goal = ''; return d.drive(); }
    if (!this.goal) for (let k = 0; k < 8 && !this.goal; k++) { const p = this.rng.pick(w.map.places); if (Math.hypot(p.stop.x - w.cab.x, p.stop.z - w.cab.z) > 60 && d.goTo(p)) this.goal = p.name; }
    if (!this.goal) { this.why = 'nowhere to go'; this.rest = 2; return { ...NO_INPUT, brake: 0.6 }; }
    if (d.status === 'arrived') this.rest = 3 + 4 * this.rng();
    this.stuck = d.status === 'stuck' ? this.stuck + TICK : 0; if (this.stuck > 25) { this.reset(); this.tow(this.rng.pick(w.map.places)); return { ...NO_INPUT, brake: 1 }; }
    const i = d.drive(); this.why = d.why || d.status; if (d.route !== this.from) { this.from = d.route; const p = d.route?.pts; this.route = p ? Array.from({ length: Math.floor(p.length / 3) * 2 }, (_, k) => p[(k >> 1) * 3 + (k & 1) * 2]) : null; }
    return i;
  }
}

/** The game's own driver once `src/sim/driver.ts` is there, or null. */
export async function gameDriver(w: SimWorld, seed: number, tow: (to: Place) => void): Promise<AutoDriver | null> {
  for (const load of Object.values(DRIVERS)) { const make = ((await load()) as { createDriver?: (w: SimWorld) => Cabbie }).createDriver; if (typeof make === 'function') return new Chauffeur(() => make(w), w, seed, tow); }
  return null;
}

const KINDS: VehicleKind[] = ['car', 'car', 'suv', 'van', 'cab', 'cab', 'bus', 'cycle', 'ebike', 'moped', 'luton', 'lorry', 'police', 'ambulance', 'fire', 'bin-lorry'], MOODS: PedAnim[] = ['walk', 'walk', 'walk', 'walk', 'idle', 'talk', 'phone', 'hail', 'umbrella', 'smoke', 'drunk', 'dance', 'run', 'fist', 'dive', 'sit', 'wait'];
/** Somebody to look at while the real drivers or people do not exist: vehicles that follow routes blindly, and people strolling along the kerb. */
export class StandIns {
  private readonly rng: Rng; private readonly runs = new Map<number, number>(); private readonly strolls: { id: number; path: Path; s: number; v: number }[] = [];
  constructor(private readonly w: SimWorld, seed: number, readonly vehicles: boolean, readonly people: boolean) {
    this.rng = createRng(seed).fork('viewer stand-ins'); if (vehicles) for (let i = 0; i < 30; i++) this.launch(KINDS[i % KINDS.length]); if (people) for (let i = 0; i < 90; i++) this.stroll(MOODS[i % MOODS.length]);
  }
  private launch(kind: VehicleKind): void {
    const { rng, w } = this, g = w.map.graph; for (let k = 0; k < 6; k++) {
      const a = rng.pick(g.edges), b = rng.pick(g.edges), r = g.route({ edge: a.id, t: a.length * rng() }, { edge: b.id, t: b.length * rng() }, 'car'); if (!r || r.length < 60) continue;
      const p = r.pts, id = w.spawnVehicle({ kind, x: p[0], z: p[2], heading: Math.atan2(p[3] - p[0], p[2] - p[5]), route: p, pace: rng.range(4, 10) }), v = w.vehicles.find((o) => o.id === id); this.runs.set(id, r.length / 4 + 5);
      if (v) { if (kind === 'bus') v.label = '321'; v.occupied = rng.chance(0.5); v.siren = kind === 'police' || kind === 'ambulance' || kind === 'fire'; v.indicator = rng.pick([0, 0, 0, -1, 1, 2] as const); } return;
    }
  }
  private stroll(anim: PedAnim): void {
    const { rng, w } = this, e = rng.pick(w.map.graph.edges), path = new Path(beside(e.pts, (e.width / 2 + rng.range(0.7, 2.4)) * (rng.chance(0.5) ? 1 : -1)).flatMap((v, i, all) => (i & 1 ? [] : [v, 0, all[i + 1]]))), s = rng.range(Math.min(12, path.len / 3), Math.max(path.len - 12, (path.len * 2) / 3)), pt = path.at(s, pathPoint());
    const id = w.spawnPed({ x: pt.x, z: pt.z, heading: pt.h, anim, hailing: anim === 'hail' }), moves = ['walk', 'run', 'umbrella', 'drunk'].includes(anim); this.strolls.push({ id, path, s, v: moves ? rng.range(0.9, 1.6) * (rng.chance(0.5) ? 1 : -1) * (anim === 'run' ? 2 : 1) : 0 });
  }
  tick(): void {
    for (const [id, left] of this.runs) { if (left > 0) { this.runs.set(id, left - TICK); continue; } const kind = this.w.vehicles.find((v) => v.id === id)?.kind ?? 'car'; this.w.removeVehicle(id); this.runs.delete(id); this.launch(kind); }
    const pt = pathPoint(); for (const k of this.strolls) { if (!k.v) continue; k.s += k.v * TICK; if ((k.s < 12 && k.v < 0) || (k.s > k.path.len - 12 && k.v > 0)) k.v = -k.v; // back before the corner: nobody told them about roads
      k.path.at(k.s, pt); this.w.setPed(k.id, { x: pt.x, z: pt.z, heading: k.v > 0 ? pt.h : pt.h + Math.PI }); }
  }
}
