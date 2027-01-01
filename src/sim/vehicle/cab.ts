import { cabKit, NO_INPUT, Surface, forwardX, forwardZ, wrapAngle, type CabAssists, type CabInput, type CabState, type CabTuning, type GroundHit, type SimMap, type Solid, type TrafficSystem, type Vehicle, type WeatherState } from '../../contracts';
import type { EventQueue } from '../events';
import { brakeHelp, laneHelp, pickup, type Moving } from './assist';
import { crossesBox, crossings, insideRing, newContact, squareUp, touchOutline, windingOf } from './collide';
import { MapEdge } from './edge';
import { clearToJump, launchSpeed } from './jump';
import { Comfort } from './comfort';
import { easeOut, type Stand } from './ease';
import { gripAt, type Grip } from './grip';
import { humpHeight, rumble } from './relief';
import { THROW, rails, type Push, type SavoyOrders } from './rails';
import { SavoyTurn, type SavoyView } from './savoy';
import { Yard } from './yard';
import { CAB } from './spec';
import { NORMAL_LOCK, steerLock } from './steering';

export interface CabEnv { map: SimMap; weather: WeatherState; tuning: CabTuning; assists: CabAssists; events: EventQueue; traffic: () => TrafficSystem }

export const newCabState = (): CabState => {
  let automatic = false;
  return {
    x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, susp: [0, 0, 0, 0], vx: 0, vy: 0, vz: 0, speed: 0, yawRate: 0, steerAngle: 0, wheelSpin: [0, 0, 0, 0], slip: 0, throttle: 0, brake: 0, handbrake: false, gear: 'D',
    surface: Surface.Road, airborne: false, edge: -1, forHire: true, indicator: 0, hazards: false,
    // The watcher sets the automatic lamp request each tick. The switch overrides it until released.
    get headlights() { return automatic && !cabKit(this).lightsOff; }, set headlights(on: boolean) { automatic = on; },
    horn: false, savoy: false, boost: 0, battery: 1, damage: 0, dirt: 0, doorsOpen: 0, comfort: 1, gLong: 0, gLat: 0,
  };
};

/** Steps inside each 1/60 s tick. */
const SUB = 4;
const G = 9.81, M = CAB.mass, W = M * G, F0 = W / 4, HL = CAB.length / 2, HW = CAB.width / 2;
/** Yaw, pitch and roll inertia. Yaw is a little below the real thing: the cab should feel heavy in a straight line and quick on its feet. */
const IZ = 4300, IP = 4200, IR = 1050;
const AX = [CAB.front, CAB.front, CAB.rear, CAB.rear], BX = [-CAB.track / 2, CAB.track / 2, -CAB.track / 2, CAB.track / 2];

/** Springs and dampers per wheel, anti-roll bars per axle. Soft enough to see the weight move. */
const SPRING = 40000, DAMP_IN = 2900, DAMP_OUT = 4600, BAR = [15000, 9000], BUMP_AT = 0.085, BUMP = 260000, DROOP = 0.12;
const TYRE_K = 230000, TYRE_C = 700, HUB = 46;

/** Tyres: slip at which each axle grips best, and how much is left once it slides. The front lets go first, a touch. */
const PEAK_F = 0.15, PEAK_R = 0.13, PEAK_LONG = 0.12, FRONT_MU = 0.985, REAR_MU = 1.03, SLIDE = 0.84, SLOW = 1.5;

/** Motor: all its shove from standstill until power runs out. Newtons, watts, metres per second. */
const PULL = 0.62 * W, POWER = 122000, TOP = 38.5, REVERSE_TOP = 9.5, REGEN = 0.16 * W;
/** How far behind the middle the passenger sits. */
const SEAT = 0.9;
const BRAKE = 0.9 * W, HAND_GRIP = 0.74, AXLE_MASS = 95, DRAG = 0.65;

/** The highest step a wheel will climb, metres. */
const STEP = 0.5;

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
const step01 = (v: number, lo: number, hi: number): number => { const t = clamp((v - lo) / (hi - lo), 0, 1); return t * t * (3 - 2 * t); };
/** Grip used at a slip of `s` times the best slip: rises to 1, then eases off to the sliding value. No cliff, so slides can be caught. */
const curve = (s: number): number => (s < 1 ? s * (2 - s) : SLIDE + (1 - SLIDE) * Math.exp((1 - s) * 0.55));
const good = (v: number): number => (Number.isFinite(v) ? v : 0);

interface Spot { x: number; y: number; z: number; h: number }
const isRoad = (s: Surface): boolean => (s >= Surface.Road && s <= Surface.Crossing) || s === Surface.Setts;
/** A vehicle's outline, counter-clockwise from above. */
const boxOf = (v: Vehicle): Float64Array => { const fx = forwardX(v.heading), fz = forwardZ(v.heading), l = v.length / 2, b = v.width / 2, r = new Float64Array(8); for (let c = 0; c < 4; c++) { const a = c === 0 || c === 3 ? l : -l, s = c < 2 ? -b : b; r[c * 2] = v.x + fx * a - fz * s; r[c * 2 + 1] = v.z + fz * a + fx * s; } return r; };

/** The player's cab: tyres, springs, motor, brakes and everything it can hit. */
export class Cab {
  readonly state = newCabState();
  private x = 0; private z = 0; private h = 0; private vx = 0; private vz = 0; private w = 0;
  private y = 0; private vy = 0; private p = 0; private vp = 0; private r = 0; private vr = 0;
  /** Per wheel: filtered ground, hub height, hub speed, load, slip relative to best, and the road under it. */
  private readonly gy = new Float64Array(4); private readonly wy = new Float64Array(4); private readonly wv = new Float64Array(4); private readonly load = new Float64Array(4).fill(F0); private readonly rho = new Float64Array(4);
  private readonly grips: Grip[] = [0, 1, 2, 3].map(() => ({ mu: 1, drag: 0.011, rough: 0.001, water: 0 }));
  private readonly spinAngle = new Float64Array(4);
  private steer = 0; private kappa = 0; private thr = 0; private brk = 0; private hand = 0; private loose = 0; private charge = 1; private air = 0; private lightHeld = false;
  private readonly hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: Surface.Road, edge: -1 };
  private readonly under: { surface: Surface; edge: number; /** Nowhere for a wheel: water, or a step it cannot climb. */ wall: boolean }[] = [0, 1, 2, 3].map(() => ({ surface: Surface.Road, edge: -1, wall: false }));
  private readonly touch = newContact();
  private solids: Solid[] = []; private others: { v: Vehicle; ring: Float64Array; mass: number; vx: number; vz: number }[] = [];
  private readonly winding = new WeakMap<ArrayLike<number>, number>(); private readonly lastSeen = new Map<number, { x: number; z: number; tick: number }>(); private readonly quiet = new Map<string, number>();
  private readonly fence: Float64Array; private readonly fenceSide: number; private nearFence = false; private readonly limit: MapEdge; /** The tick it was last held at the edge of the map, or ran into it. */ private limited = -9999; private ticks = 0;
  /** Where it last fitted, and where it was at the end of the last good tick. */ private readonly safe = { x: 0, z: 0, h: 0 }; private readonly sound = { x: 0, y: 0, z: 0, h: 0 }; private readonly savoy = new SavoyTurn();
  /** Seconds of trying in vain since it last got two metres on, seconds since the last try, seconds of it round here, and where all that began. */ private jam = 0; private idle = 9; private held = 0; /** Seconds since it was last asked to go forwards. */ private ahead = 9; private jamX = 0; private jamZ = 0; private heldX = 0; private heldZ = 0; /** Being eased free: the places it is still to be shifted to, and how fast it is going there. */ private easing: Stand[] | null = null; private pace = 0; /** Which way the driver wanted to go when it began, and seconds of wanting to go the other way since. */ private easeGear = 1; private flip = 0; private touched = -999; private nudged = -999; private ghost = 0;

  private readonly kit = cabKit(this.state);
  private jumpHeld = false;
  private ready = 0;
  private mirrorHeld = false;
  private lampsHeld = false;

  private readonly comfort: Comfort;
  constructor(private readonly env: CabEnv) {
    this.comfort = new Comfort(env.events);
    const p = env.map.playable; this.fence = new Float64Array(p.length * 2); p.forEach((q, i) => { this.fence[i * 2] = q.x; this.fence[i * 2 + 1] = q.z; });
    this.fenceSide = p.length > 2 ? -windingOf(this.fence) : 0; // the solid side is outside
    this.limit = new MapEdge(env.map, this.fence);
  }

  // --- Placing ---------------------------------------------------------------------------------------------------------------

  /** Puts the cab down at rest: right there if it fits and can pull away, or else on the nearest road where it can. `y` says on which level, where one road runs below another. */
  place(x: number, z: number, heading: number, y?: number): void {
    const { map } = this.env, level = Number.isFinite(y) ? y : undefined; x = good(x); z = good(z); heading = wrapAngle(good(heading)); this.above.clear();
    const out = this.fenceSide !== 0 && !insideRing(this.fence, x, z), road = this.laneSpot(x, z, heading, 14, undefined, level), base = road ? road.y : map.terrain(x, z), first = map.ground(x, z, base, this.hit).surface;
    const near = (room: number): Spot | null => {
      const sh = Math.sin(heading), ch = Math.cos(heading);
      for (let ring = 0; ring < 7; ring++) for (let k = 0; k < (ring ? 12 : 1); k++) {
        const a = (k * Math.PI) / 6, px = x + Math.cos(a) * ring * 0.8, pz = z + Math.sin(a) * ring * 0.8, y = map.ground(px, pz, base, this.hit).y, on = this.hit.surface;
        if (on === Surface.Water || (ring && on !== first && !isRoad(on)) || Math.abs(y - base) > 1.6) continue; // on the same level: not over the side of a bridge
        this.y = y; if (this.clear(px, pz, heading) && this.level(px, pz, heading, y) && (!room || this.clear(px + sh * room, pz - ch * room, heading, 0.1))) return { x: px, y, z: pz, h: heading };
      }
      return null;
    };
    const ok = (s: Spot): boolean => this.fits(s); let at = out ? null : near(3); at ??= this.laneSpot(x, z, heading, 60, ok, level) ?? (out ? null : near(0)) ?? this.laneSpot(x, z, heading, 900, ok, level);
    if (!at) { const p = out ? this.inland(x, z) : { x, z }; at = { ...p, y: base, h: heading }; }
    this.state.comfort = 1; this.set(at.x, at.z, at.h, map.ground(at.x, at.z, at.y, this.hit).y);
  }
  /** Whether the cab can stand there and pull away: level enough, with nothing in the way or just ahead. */
  private fits(s: Spot): boolean { const was = this.y; this.y = s.y; const ok = this.clear(s.x, s.z, s.h, 0.05) && this.clear(s.x + Math.sin(s.h) * 4, s.z - Math.cos(s.h) * 4, s.h, 0.05) && this.level(s.x, s.z, s.h, s.y); this.y = was; return ok; }
  /** All four wheels on much the same ground, not half over the side of something. */
  private level(x: number, z: number, h: number, y: number): boolean { const sh = Math.sin(h), ch = Math.cos(h); let lo = Infinity, hi = -Infinity; for (let i = 0; i < 4; i++) { const g = this.env.map.ground(x + sh * AX[i] + ch * BX[i], z - ch * AX[i] + sh * BX[i], y, this.hit).y; lo = Math.min(lo, g); hi = Math.max(hi, g); } return hi - lo < 0.9; }
  /** The nearest spot in the middle of a lane a cab may use, facing along it, that is `ok`. `level` prefers the deck the cab is on, `from` is how far away it has to be. */
  private laneSpot(x: number, z: number, h: number, reach: number, ok?: (s: Spot) => boolean, level?: number, from = 0): Spot | null {
    const g = this.env.map.graph, all: (Spot & { score: number })[] = [];
    for (const l of g.lanes) {
      const at = l.line ?? l.pts, e = g.edges[l.edge]; if (!(l.dir === 1 ? e.cab : e.cabBack) || Math.abs(at[0] - x) > reach + l.length || Math.abs(at[2] - z) > reach + l.length) continue; const p = l.pts;
      for (let i = 3; i < p.length; i += 3) {
        const dx = p[i] - p[i - 3], dz = p[i + 2] - p[i - 1], n = Math.hypot(dx, dz); if (n < 0.01) continue; const lh = Math.atan2(dx, -dz), turn = 2.5 * (1 - Math.cos(lh - h)), close = clamp(((x - p[i - 3]) * dx + (z - p[i - 1]) * dz) / (n * n), 0, 1);
        for (let k = 0, s = close; k <= Math.ceil(n / 5) && s <= 1; s = k++ / Math.ceil(n / 5)) { const px = p[i - 3] + dx * s, pz = p[i - 1] + dz * s, d = Math.hypot(px - x, pz - z); if (d < reach && d >= from) { const y = p[i - 2] + (p[i + 1] - p[i - 2]) * s; all.push({ x: px, y, z: pz, h: lh, score: d + turn + (level === undefined ? 0 : 1.5 * Math.abs(y - level)) }); } if (!ok) break; }
      }
    }
    all.sort((a, b) => a.score - b.score); return (ok ? all.slice(0, 4000).find(ok) : all[0]) ?? null;
  }
  /** Where to put a cab that cannot get out by itself: the nearest free piece of road, and further off every time that did not help. */
  private rescueSpot(): Spot | null {
    const { x, z } = this, t = this.env.traffic(), again = Math.min(75, this.inVain() * 25), busy = new Yard(x, z, 60 + again);
    for (const v of t.vehicles) if (t.mass(v.id) > 0 && Math.abs(v.x - x) < 64 + again && Math.abs(v.z - z) < 64 + again) busy.add(boxOf(v));
    const ok = (s: Spot): boolean => this.fits(s) && busy.clear(s.x, s.z, s.h, 0.4); return this.laneSpot(x, z, this.h, 60 + again, ok, this.y, again) ?? this.laneSpot(x, z, this.h, 900, ok, this.y, again);
  }
  /** Where it was last put down, when, and how many times running that has been no help. */ private readonly lastRescue = { x: 0, z: 0, tick: -99999, times: 0 };
  /** How many rescues in a row have not helped: it is still where the last one put it down. Whoever has driven off since and is stuck somewhere else begins again. */
  private inVain(): number { const r = this.lastRescue; return this.ticks - r.tick < 5400 && Math.hypot(this.x - r.x, this.z - r.z) < 8 ? r.times : 0; }
  private set(x: number, z: number, h: number, y: number): void {
    const { map } = this.env, sh = Math.sin(h), ch = Math.cos(h);
    this.air = this.flight = 0; this.kit.jumping = false; this.ready = this.ticks;
    this.x = x; this.z = z; this.h = h; this.y = y; this.vx = this.vz = this.w = this.vy = this.vp = this.vr = 0; this.steer = this.kappa = this.thr = this.brk = this.hand = this.loose = 0; this.jam = this.held = 0; this.easing = null; this.savoy.reset();
    for (let i = 0; i < 4; i++) { const g = map.ground(x + sh * AX[i] + ch * BX[i], z - ch * AX[i] + sh * BX[i], y, this.hit); this.gy[i] = this.wy[i] = g.y; this.wv[i] = 0; this.load[i] = F0; this.rho[i] = 0; this.under[i].surface = g.surface; this.under[i].edge = g.edge; this.under[i].wall = false; }
    this.y = (this.gy[0] + this.gy[1] + this.gy[2] + this.gy[3]) / 4; this.p = (this.gy[0] + this.gy[1] - this.gy[2] - this.gy[3]) / (2 * CAB.wheelbase); this.r = (this.gy[0] + this.gy[2] - this.gy[1] - this.gy[3]) / (2 * CAB.track);
    this.safe.x = this.sound.x = x; this.safe.z = this.sound.z = z; this.safe.h = this.sound.h = h; this.sound.y = y; this.flight = 0; this.bangs.clear(); this.above.clear(); this.comfort.reset(); this.publish(0, 0, NO_INPUT);
  }
  /** The nearest point well inside the playable area. */
  private inland(x: number, z: number): { x: number; z: number } {
    const f = this.fence, s = -this.fenceSide; let best = Infinity, out = { x, z };
    for (let i = 0, k = f.length - 2; i < f.length; k = i, i += 2) { const dx = f[i] - f[k], dz = f[i + 1] - f[k + 1], l = Math.hypot(dx, dz) || 1, t = clamp(((x - f[k]) * dx + (z - f[k + 1]) * dz) / (l * l), 0, 1), px = f[k] + dx * t, pz = f[k + 1] + dz * t, d = Math.hypot(x - px, z - pz); if (d < best) { best = d; const m = clamp(t * l, 9, Math.max(9, l - 9)) / l; out = { x: f[k] + dx * m + ((dz * s) / l) * 9, z: f[k + 1] + dz * m - ((dx * s) / l) * 9 }; } }
    return out;
  }
  private roadHeading(): number | null {
    const g = this.env.map.graph, n = g.nearestEdge(this.x, this.z, { hintY: this.y, maxDist: 14 }); if (!n) return null;
    const p = g.edges[n.edge].pts; let left = n.t; for (let i = 3; i < p.length; i += 3) { const dx = p[i] - p[i - 3], dz = p[i + 2] - p[i - 1], l = Math.hypot(dx, dz); if (left <= l || i + 3 >= p.length) return Math.atan2(dx, -dz); left -= l; }
    return null;
  }
  /** Whether the cab fits here without touching anything that does not move. */
  private clear(x: number, z: number, h: number, pad = -0.01): boolean {
    const sh = Math.sin(h), ch = Math.cos(h);
    for (const o of this.env.map.solidsNear(x, z, 2.7 + pad)) if (this.blocks(o) && (crossesBox(o.ring, x, z, sh, ch, pad) || insideRing(o.ring, x, z))) return false;
    return !this.fenceSide || (insideRing(this.fence, x, z) && !crossesBox(this.fence, x, z, sh, ch, pad));
  }
  /** Walls, posts, parked cars and anything else standing still within reach of a turn. */
  private yard(): Yard {
    const y = new Yard(this.x, this.z, 22); for (const o of this.env.map.solidsNear(this.x, this.z, 24)) if (this.blocks(o)) y.add(o.ring); if (this.fenceSide) y.add(this.fence);
    for (const v of this.traffic(26)) if (Math.abs(v.speed) < 0.5) y.add(boxOf(v));
    return y;
  }
  /** Vehicles you could hit within so many metres. */
  private traffic(reach: number): Vehicle[] { const t = this.env.traffic(); return t.vehicles.filter((v) => Math.abs(v.x - this.x) < reach && Math.abs(v.z - this.z) < reach && Math.abs(v.y - this.y) < 2.2 && t.mass(v.id) > 0); }
  /** Whether the cab is shut in, front and back, by walls or vehicles. */
  private boxedIn(): boolean {
    const y = new Yard(this.x, this.z, 8); for (const v of this.traffic(16)) y.add(boxOf(v)); const free = (d: number): boolean => { const x = this.x + Math.sin(this.h) * d, z = this.z - Math.cos(this.h) * d; return this.clear(x, z, this.h) && y.clear(x, z, this.h, 0); };
    return !free(1.3) && !free(-1.3);
  }
  private side(ring: ArrayLike<number>): number { let s = this.winding.get(ring); if (s === undefined) this.winding.set(ring, (s = windingOf(ring))); return s; }
  /** Whether it is at the height of the cab, and not something the cab is already under or over. */
  private blocks(o: Solid): boolean { return this.tall(o) && !(this.above.size && this.above.has(o.id)); }
  private tall(o: Solid): boolean { return o.maxY > this.y + 0.3 && o.minY < this.y + 1.55; }
  /** What the cab may pass under or through until it is clear of it again. */ private readonly above = new Set<number>();
  /**
   * A street that runs through a building runs through it, whatever the building's outline says: nobody gets stopped dead by an arch the
   * map forgot to open. Only for a cab that is in the lane and going along it.
   */
  private archway(o: Solid): boolean {
    if (o.kind !== 'building' && o.kind !== 'wall') return false;
    let edge = -1; for (const q of this.under) if (q.edge >= 0) { edge = q.edge; break; } if (edge < 0) return false;
    if (edge !== this.archEdge) { // everything that stands across the lanes of this road and the ones it leads to
      const g = this.env.map.graph, e = g.edges[edge], near = new Set([edge, ...g.nodes[e.a].edges, ...g.nodes[e.b].edges]); this.archEdge = edge; this.across.clear();
      for (const id of near) { let list = this.arches.get(id); if (!list) this.arches.set(id, (list = this.findArches(id))); for (const a of list) this.across.set(a.id, [...(this.across.get(a.id) ?? []), ...a.lanes]); }
    }
    for (const p of this.across.get(o.id) ?? []) for (let i = 3; i < p.length; i += 3) {
      const dx = p[i] - p[i - 3], dz = p[i + 2] - p[i - 1], n = Math.hypot(dx, dz); if (n < 0.01) continue; const t = ((this.x - p[i - 3]) * dx + (this.z - p[i - 1]) * dz) / n, side = ((this.x - p[i - 3]) * dz - (this.z - p[i - 1]) * dx) / n;
      if (t > -1 && t < n + 1 && Math.abs(side) < 1.5 && Math.abs(Math.sin(this.h) * dx - Math.cos(this.h) * dz) > 0.8 * n) return true;
    }
    return false;
  }
  private archEdge = -1; private readonly across = new Map<number, Float32Array[]>(); private readonly arches = new Map<number, { id: number; lanes: Float32Array[] }[]>();
  private findArches(edge: number): { id: number; lanes: Float32Array[] }[] {
    const { map } = this.env, g = map.graph, found = new Map<number, Float32Array[]>();
    for (const l of g.edges[edge].lanes) for (const p of [g.lanes[l].pts, ...g.lanes[l].links.filter((k) => k.turn === 'straight').map((k) => k.pts)]) for (let i = 3; i < p.length; i += 3) {
      const ax = p[i - 3], ay = p[i - 2], az = p[i - 1], bx = p[i], by = p[i + 1], bz = p[i + 2];
      for (const o of map.solidsNear((ax + bx) / 2, (az + bz) / 2, Math.hypot(bx - ax, bz - az) / 2 + 0.05)) {
        if ((o.kind !== 'building' && o.kind !== 'wall') || found.get(o.id)?.includes(p) || !crossings(o.ring, ax, az, bx, bz).some((f) => { const y = ay + (by - ay) * f; return o.maxY > y + 0.3 && o.minY < y + 1.55; })) continue;
        const q = found.get(o.id); if (q) q.push(p); else found.set(o.id, [p]);
      }
    }
    return [...found].map(([id, lanes]) => ({ id, lanes }));
  }

  // --- One tick --------------------------------------------------------------------------------------------------------------

  step(dt: number, input: CabInput): void {
    this.ticks++;
    this.switches(input);
    const asked = input; if (this.kit.jumping || this.easing) input = { ...NO_INPUT, horn: input.horn, indicator: input.indicator };
    const h = dt / SUB, sh0 = Math.sin(this.h), ch0 = Math.cos(this.h), vx0 = this.vx, vz0 = this.vz, vy0 = this.vy, seat0 = this.vy - SEAT * this.vp;
    this.feelRoad(); this.controls(dt, input, this.vx * sh0 - this.vz * ch0, this.vx * ch0 + this.vz * sh0); this.lookAround(dt);
    if (this.easing) this.vx = this.vz = this.w = 0; // it is carried, see `shift`
    this.dipped = this.leant = 0; for (let i = 0; i < SUB; i++) this.substep(h);
    for (const b of this.bangs.values()) this.report(b.impulse, b.what, b.id, b.x, b.z); this.bangs.clear();
    this.unjam(dt, asked);
    const k = this.sound; if (Number.isFinite(this.x + this.z + this.h + this.vx + this.vz + this.w + this.y + this.vy + this.p + this.vp + this.r + this.vr + this.kappa + this.steer + this.thr + this.brk) && Math.abs(this.y) < 1e4) { k.x = this.x; k.z = this.z; k.h = this.h; k.y = this.y; } else { this.charge = good(this.charge); this.spinAngle.fill(0); this.set(k.x, k.z, k.h, this.env.map.ground(k.x, k.z, k.y, this.hit).y); }
    const gl = ((this.vx - vx0) * sh0 - (this.vz - vz0) * ch0) / (G * dt), gt = ((this.vx - vx0) * ch0 + (this.vz - vz0) * sh0) / (G * dt);
    this.publish(gl, gt, input, dt);
    const s = this.state, landed = this.flight > 0 && !s.airborne; if (s.airborne) this.flight += dt; else { if (this.flight > 0.25) this.env.events.emit('airborne', { seconds: this.flight }); this.flight = 0; }
    if (this.kit.jumping && landed) {
      this.kit.jumping = false; this.ready = this.ticks + 42;
      this.env.events.emit('cabAction', { action: 'jump', active: false });
    }
    const open = s.doorsOpen > 0.02; if (this.doorsWereOpen && !open) { s.comfort = 1; this.comfort.reset(); } this.doorsWereOpen = open; // whoever has just got in was not there for the last minute
    this.comfort.score = good(s.comfort);
    s.comfort = this.comfort.step(dt, s.gLong, s.gLat, (this.vy - SEAT * (this.vp - this.dipped) - seat0) / (G * dt), (this.vy - vy0) / (G * dt), this.knocked, s.slip, s.savoy, Math.abs(s.speed) > 1); this.knocked = 0;
  }
  private flight = 0; private doorsWereOpen = false;

  private switches(input: CabInput): void {
    const kit = this.kit, f = kit.fittings, { events } = this.env;
    kit.cameraTraffic = this.env.traffic().vehicles;
    // One button edge per launch. Keep the ordinary collision and ground solver running throughout.
    if ((f?.jump ?? this.env.tuning.boost > 1) && input.jump && !this.jumpHeld && !this.kit.jumping && this.ticks >= this.ready
      && !input.savoy && !input.reverse && clearToJump(this.env.map, this.state, kit, this.fence, kit.people ?? this.env.traffic().peds)) {
      this.vy = launchSpeed(this.env.map, this.state);
      this.vp = 0.53; this.vr = this.w = 0;
      this.wv.fill(this.vy); this.load.fill(0); this.kappa = 0;
      kit.jumping = true; events.emit('cabAction', { action: 'jump', active: true });
    }
    this.jumpHeld = !!input.jump;
    const brass = !!(f?.brassHorn && input.brassHorn);
    if (brass !== !!kit.brassHorn) events.emit('cabAction', { action: 'brassHorn', active: brass });
    kit.brassHorn = brass;
    if (!f?.mirror) kit.mirrorUp = false;
    else if (input.toggleMirror && !this.mirrorHeld) events.emit('cabAction', { action: 'mirror', active: kit.mirrorUp = !kit.mirrorUp });
    if (!f?.lights) kit.lightsOff = false;
    else if (input.toggleHeadlights && !this.lampsHeld) events.emit('cabAction', { action: 'lights', active: kit.lightsOff = !kit.lightsOff });
    this.mirrorHeld = !!input.toggleMirror;
    this.lampsHeld = !!input.toggleHeadlights;
  }

  /** What is under each tyre this tick. */
  private feelRoad(): void { for (let i = 0; i < 4; i++) { const g = this.grips[i], sh = Math.sin(this.h), ch = Math.cos(this.h); gripAt(this.under[i].surface, this.env.weather, this.x + sh * AX[i] + ch * BX[i], this.z - ch * AX[i] + sh * BX[i], g); if (g.water > 0) g.mu *= 1 - 0.45 * g.water * step01(Math.hypot(this.vx, this.vz), 13, 27); } }

  private readonly savoyView: SavoyView = { u: 0, v: 0, yaw: 0, steer: 0, mu: 1, help: 1, x: 0, z: 0, heading: 0, blocked: false, road: () => this.roadHeading(), yard: () => this.yard() };
  private readonly moving: Moving = { x: 0, y: 0, z: 0, heading: 0, u: 0, yawRate: 0, mu: 1, edge: -1 };
  private steerTo = 0; private steerRate = 3; private drive = 0; private brakeForce = 0; private thrust = 0; private gear = 1; /** What the Savoy turn asks for, while it is in charge. */ private asks: Readonly<SavoyOrders> | null = null; private railed = false; private readonly push: Push = { along: 0, across: 0, swing: 0 };
  private controls(dt: number, input: CabInput, u: number, v: number): void {
    const { tuning, assists } = this.env, speed = Math.abs(u), mu = ((this.grips[0].mu + this.grips[1].mu + this.grips[2].mu + this.grips[3].mu) / 4) * tuning.grip;
    let thr = clamp(good(input.throttle), 0, 1), brk = clamp(good(input.brake), 0, 1), steer = clamp(good(input.steer), -1, 1); const dir = input.reverse ? -1 : 1;
    const laneAssist = input.cruise ? Math.max(0.8, assists.lane) : assists.lane, braking = input.cruise ? 1 : assists.braking;
    if (laneAssist > 0 || braking > 0) { // the optional help, for people who find driving games hard
      const m = this.moving; m.x = this.x; m.y = this.y; m.z = this.z; m.heading = this.h; m.u = u; m.yawRate = this.w; m.mu = mu; m.edge = this.state.edge; const own = 1 - step01(Math.abs(steer), 0.08, 0.3);
      const lane = laneHelp(this.env.map, m); if (laneAssist > 0 && own > 0 && !input.savoy && !input.handbrake) steer += lane.steer * own * laneAssist;
      if (braking > 0 && !input.reverse && !input.savoy) {
        const b = brakeHelp((x, z, h) => this.clear(x, z, h), this.env.traffic().vehicles, m, lane.found ? Math.tan(lane.follow * steerLock(speed, mu)) / CAB.wheelbase : null) * braking;
        if (b > 0.1) { brk = Math.max(brk, b); thr *= 1 - Math.min(1, b * 1.5); }
        let stop = 0;
        if (Math.abs(steer) < 0.4) {
          if (this.kit.passenger) stop = pickup(m, this.kit.passenger);
          else if (this.state.forHire && this.kit.passenger === undefined) {
            for (const p of this.kit.people ?? this.env.traffic().peds ?? []) if (p.hailing) stop = Math.max(stop, pickup(m, p));
          }
        }
        if (stop > 0) { thr = 0; brk = Math.max(brk, stop); }
      }
    }
    const edge = input.reverse || input.savoy ? 0 : this.limit.brake(this.x, this.y, this.z, this.h, u, steer); if (edge > 0) { thr = 0; brk = Math.max(brk, edge); this.atLimit(); }
    if (this.ghost > 0 && speed > 1.6) { thr = 0; brk = Math.max(brk, 0.3); }
    if (dir * u < -0.8) { brk = Math.max(brk, thr); thr = 0; } else this.gear = dir; // asked to go the other way: stop first
    // How far the back has stepped out, and steering into it.
    const back = Math.atan2(v + this.w * CAB.rear, Math.max(speed, 1.5)), out = Math.abs(back) > 0.08 ? back - Math.sign(back) * 0.08 : 0;
    this.loose = Math.max(input.handbrake ? 1 : 0, this.loose - dt / 0.7);
    const view = this.savoyView; view.u = u; view.v = v; view.yaw = this.w; view.mu = mu; view.help = assists.steering; view.steer = this.steer; view.x = this.x; view.z = this.z; view.heading = this.h; view.blocked = this.ticks - this.touched < 8; const s = this.savoy.update(dt, input, view);
    if (this.savoy.finished) this.env.events.emit('savoyTurn', { seconds: this.savoy.finished });
    this.railed = s.active; this.asks = s;
    if (s.active) { this.gear = s.speed < 0 ? -1 : 1; this.steerTo = s.steer; this.steerRate = THROW; thr = u * this.gear < Math.abs(s.speed) ? 0.35 : 0; brk = clamp((speed - Math.abs(s.speed) - 0.4) * 0.4, 0, 1); }
    else {
      const lock = steerLock(speed, 1 + (Math.min(1.8, mu) - 1) * (mu > 1 ? 1 : assists.steering));
      this.steerTo = clamp(steer * lock + (u > 2 ? out * assists.steering * 1.25 * (1 - 0.7 * this.loose) : 0), -NORMAL_LOCK, NORMAL_LOCK);
      this.steerRate = s.releasing ? 6 : 3.6 - 1.5 * step01(speed, 5, 30);
    }
    const lag = 1 - Math.exp(-dt / 0.045); this.thr += (thr - this.thr) * lag; this.brk += (brk - this.brk) * lag; this.hand += ((input.handbrake ? 1 : 0) - this.hand) * (1 - Math.exp(-dt / 0.05));
    // Motor. A flat battery still limps home.
    const top = this.gear < 0 ? REVERSE_TOP : TOP * Math.pow(Math.max(0.2, tuning.power), 0.42), life = this.state.battery > 0 ? 1 : 0.5, slipSpeed = speed + Math.max(0, this.kappa * this.gear);
    const pull = Math.min(PULL * tuning.power * (this.gear < 0 ? 0.55 : 1), (POWER * tuning.power) / Math.max(1, slipSpeed)) * life * clamp((top - speed) / 3 + 0.05, 0, 1);
    const wide = step01((this.rho[0] + this.rho[1]) / 2, 0.7, 1.05), tidy = 1 - this.loose; // stability help also lifts off when the front runs wide, for everyone who keeps their foot in through a bend
    this.drive = this.gear * pull * this.thr * (1 - assists.stability * 0.75 * step01(Math.abs(back), 0.12, 0.4) * tidy) * (1 - Math.min(1, assists.stability * 1.3) * 0.95 * wide * tidy);
    if (!s.active) this.drive -= Math.sign(u) * REGEN * clamp(speed / 3, 0, 1) * clamp(1 - this.thr / 0.1, 0, 1) * (1 - this.brk);
    this.brakeForce = this.brk * BRAKE * tuning.brakes;
    // The button you should not press.
    const fitted = tuning.boost > 1; this.thrust = 0;
    if (fitted && input.boost && this.charge > 0 && !edge) { this.thrust = (tuning.boost - 1) * 0.55 * W * Math.min(1, this.charge * 6); this.charge = Math.max(0, this.charge - dt / 3); }
    else this.charge = Math.min(1, this.charge + dt / 16 + (this.brk > 0.2 && speed > 4 ? dt / 9 : 0));
  }

  // --- Physics ---------------------------------------------------------------------------------------------------------------

  private substep(dt: number): void {
    const { map, tuning, assists } = this.env, sh = Math.sin(this.h), ch = Math.cos(this.h), u = this.vx * sh - this.vz * ch, v = this.vx * ch + this.vz * sh, w = this.w, sus = tuning.suspension;
    const dTo = this.steerTo - this.steer, most = this.steerRate * dt; this.steer += clamp(dTo * (1 - Math.exp(-dt / 0.028)), -most, most);
    // Each front wheel points along its own circle, or the tight turn would scrub.
    const tan = Math.tan(clamp(this.steer, -1.35, 1.35)), k = (CAB.track / 2 / CAB.wheelbase) * tan;

    // Springs, hubs and tyres, up and down.
    let up = 0, mp = 0, mr = 0, total = 0, slopeX = 0, slopeZ = 0; const fs = this.fs, yb = this.yb;
    for (let i = 0; i < 4; i++) yb[i] = this.y + AX[i] * this.p - BX[i] * this.r;
    for (let i = 0; i < 4; i++) {
      const px = this.x + sh * AX[i] + ch * BX[i], pz = this.z - ch * AX[i] + sh * BX[i], g = map.ground(px, pz, this.wy[i], this.hit); let was = this.gy[i];
      const travel = Math.hypot(u - w * BX[i], v + w * AX[i]) * dt; let top = g.y + rumble(px, pz, this.grips[i].rough) + humpHeight(map, g.edge, px, pz);
      // The deck moves underneath even when the tyre hasn't travelled at all.
      if (g.moving) was = this.gy[i] = top;
      if (top > was && this.wy[i] > was) was = Math.min(top, this.wy[i]); // it was hanging over a drop, not standing at the bottom of it
      this.under[i].wall = g.surface === Surface.Water || top - was > STEP; if (top - was > STEP) top = was; // no wheel climbs that: it is a wall
      this.gy[i] = was + (top - was) * (1 - Math.exp(-travel / 0.07 - dt * 3)); if (!this.under[i].wall || g.surface === Surface.Water) { this.under[i].surface = g.surface; this.under[i].edge = g.edge; }
      const rise = clamp((this.gy[i] - was) / dt, -6, 6), vb = this.vy + AX[i] * this.vp - BX[i] * this.vr;
      let s = this.wy[i] - yb[i]; if (s < -DROOP) { s = -DROOP; this.wy[i] = yb[i] - DROOP; if (this.wv[i] < vb) this.wv[i] = vb; }
      const sv = this.wv[i] - vb, j = i ^ 1, bar = BAR[i >> 1] * (s - (this.wy[j] - yb[j]));
      let f = F0 + SPRING * sus * s + (sv > 0 ? DAMP_IN : DAMP_OUT) * Math.sqrt(sus) * sv + bar * sus; if (s > BUMP_AT) f += BUMP * (s - BUMP_AT) * (sv > 0 ? 1 : 0.3); // rubber: soaks up a bang, does not give it back
      f = clamp(f, 0, F0 * 7);
      const n = clamp(F0 + TYRE_K * (this.gy[i] - this.wy[i]) + TYRE_C * (rise - this.wv[i]), 0, F0 * 4.5);
      // Internal spring tension cannot accelerate the centre of mass in free fall.
      if (this.kit.jumping && n === 0 && s <= -DROOP) f = 0;
      this.wv[i] = clamp(this.wv[i] + ((n - f) / HUB - (n > 0 ? 0 : G)) * dt, -12, 12); this.wy[i] += this.wv[i] * dt;
      if (this.wy[i] < this.gy[i] - 0.09) { this.wy[i] = this.gy[i] - 0.09; if (this.wv[i] < rise) this.wv[i] = rise; }
      fs[i] = f; this.load[i] += (n - this.load[i]) * 0.5; total += this.load[i]; up += f; mp += f * AX[i]; mr -= f * BX[i];
      slopeX += (this.load[i] * g.nx) / g.ny; slopeZ += (this.load[i] * g.nz) / g.ny;
    }

    // Tyres along and across. Everything a tyre does comes out of one budget: load times grip.
    let fx = 0, fr = 0, yaw = 0; const share = total > 1 ? 1 / total : 0, brakes = this.brakeForce, cap = this.cap, rolled = this.rolled;
    for (let i = 0; i < 4; i++) { const n = this.load[i]; cap[i] = this.grips[i].mu * tuning.grip * (i < 2 ? FRONT_MU : REAR_MU) * n * clamp(1.05 - 0.05 * (n / F0), 0.85, 1.05); }
    for (let i = 0; i < 2; i++) { // front: steers and brakes
      const a = AX[i], b = BX[i], d = Math.atan(tan / (1 + (b < 0 ? 1 : -1) * k)), cs = Math.cos(d), sn = Math.sin(d), vl = u - w * b, vt = v + w * a, along = vl * cs + vt * sn, across = vt * cs - vl * sn;
      const s = Math.abs(across) / Math.max(Math.abs(along), SLOW) / PEAK_F, most = Math.min(0.94, Math.sqrt(1 - (0.8 * curve(Math.min(1, s))) ** 2)); // anti-lock: the brakes only get what the steering is not using
      const stop = Math.min(brakes * this.load[i] * share, most * cap[i]) + this.grips[i].drag * this.load[i], fl = -Math.sign(along) * Math.min(stop, (Math.abs(along) * M * 0.12) / dt);
      const side = Math.min(cap[i] * curve(s) * Math.sqrt(Math.max(0, 1 - (fl / (cap[i] + 1)) ** 2)), (Math.abs(across) * M * 0.16) / dt), ft = -Math.sign(across) * side, f = fl * cs - ft * sn, r = fl * sn + ft * cs;
      this.rho[i] = s; rolled[i] = along; fx += f; fr += r; yaw += a * r - b * f;
    }
    // Rear: one motor on an open axle. `kappa` is how much faster the tyres turn than the road goes by.
    let stiff = 0, spare = 0, brakeRear = 0; const rl = this.rl, rt = this.rt;
    for (let i = 2; i < 4; i++) {
      const vl = u - w * BX[i], vt = v + w * AX[i], ref = Math.max(Math.abs(vl), SLOW), sx = this.kappa / ref / PEAK_LONG, sy = vt / ref / PEAK_R, rho = Math.sqrt(sx * sx + sy * sy), c = cap[i] * (1 + (HAND_GRIP - 1) * this.hand) * (rho > 1e-4 ? curve(rho) / rho : 2);
      rl[i] = vl; rt[i] = vt; stiff += c / (ref * PEAK_LONG); spare += Math.sqrt(Math.max(0, cap[i] * cap[i] * 0.98 - (c * sy) ** 2)); brakeRear += Math.min(brakes * this.load[i] * share, 0.88 * cap[i]);
    }
    let push = this.drive; const want = Math.abs(push);
    if (assists.stability > 0) { // traction control: keep the tyres just short of letting go, and back right off once they have
      const gone = Math.max(this.rho[2], this.rho[3]) > 1.15 ? 1 - 0.55 * assists.stability : 1;
      push = Math.sign(push) * Math.min(want, spare * gone * (0.9 + (0.35 * (1 - assists.stability)) / assists.stability));
    }
    const roll = (rl[2] + rl[3]) / 2, omega = roll + this.kappa, held = brakeRear * clamp(omega / 0.3, -1, 1);
    let kap = (this.kappa + (dt / AXLE_MASS) * (push - held)) / (1 + (dt / AXLE_MASS) * stiff);
    if (brakeRear > want && Math.sign(roll + kap) !== Math.sign(roll)) kap = -roll; // braked to a stop: the wheels do not start turning backwards
    kap += (-roll - kap) * this.hand * (1 - Math.exp(-dt / 0.02)); this.kappa = clamp(kap, -90, 90);
    for (let i = 2; i < 4; i++) {
      const ref = Math.max(Math.abs(rl[i]), SLOW), lim = (Math.abs(rl[i]) * M * 0.16) / dt, sx = this.kappa / ref / PEAK_LONG, sy = rt[i] / ref / PEAK_R, rho = Math.sqrt(sx * sx + sy * sy);
      const c = cap[i] * (1 + (HAND_GRIP - 1) * this.hand) * (rho > 1e-4 ? curve(rho) / rho : 2); this.rho[i] = rho; // from the new slip, so it never comes to more than the tyre has
      let f = c * sx; if (this.hand > 0.05 || (brakeRear > want && f * rl[i] < 0)) f = clamp(f, -lim, lim);
      f -= Math.sign(rl[i]) * Math.min(this.grips[i].drag * this.load[i], lim); const r = -Math.sign(rt[i]) * Math.min(c * Math.abs(sy), (Math.abs(rt[i]) * M * 0.16) / dt);
      rolled[i] = rl[i] + this.kappa; fx += f; fr += r; yaw += AX[i] * r - BX[i] * f;
    }

    // Body.
    const speed = Math.hypot(this.vx, this.vz), air = DRAG * speed; let lean = fr, tip = fx; fx += this.thrust;
    let ax = (fx * sh + fr * ch + slopeX - air * this.vx) / M, az = (-fx * ch + fr * sh + slopeZ - air * this.vz) / M;
    if (total < W * 0.1) { this.vp -= (this.vp * 2.5 + this.p * 3) * dt; this.vr -= (this.vr * 3.5 + this.r * 6) * dt; } // lands the right way up
    if (this.kit.jumping && total < W * 0.1) this.vp -= 7 * this.p * dt;
    // Stability help: takes the spin out of a slide, unless the handbrake says it is on purpose.
    const back = Math.abs(Math.atan2(v + w * CAB.rear, Math.max(Math.abs(u), 2))), most2 = (1.06 * 9.6 * this.grips[2].mu * tuning.grip) / Math.max(4, speed), calm = assists.stability * (1 - 0.85 * this.loose) * (this.savoy.active ? 0 : 1);
    let aw = (yaw - (900 + 230 * speed * (1 - 0.8 * this.loose)) * w) / IZ - calm * 2.4 * w * step01(back, 0.12, 0.45); if (Math.abs(w) > most2) aw -= calm * 11 * (w - Math.sign(w) * most2);
    if (u < -1 && !this.railed) aw -= calm * 7 * Math.min(1, -u / 5) * (w - (u * tan) / CAB.wheelbase); // backwards, the axle that steers is at the back: without this it keeps swinging
    if (this.railed) { // the Savoy turn: hold the cab to the circle its front wheels point along, with no more force than the road would give
      const p = rails(u, v, w, this.steer, this.asks!, ((this.grips[0].mu + this.grips[1].mu + this.grips[2].mu + this.grips[3].mu) / 4) * tuning.grip * Math.min(1, total / W), this.push); aw = p.swing;
      tip = M * p.along; lean = M * p.across; ax = p.along * sh + p.across * ch + slopeX / M; az = -p.along * ch + p.across * sh + slopeZ / M; this.kappa = 0;
    }
    this.vx += ax * dt; this.vz += az * dt; this.w = clamp(w + aw * dt, -7, 7);
    this.vy += (up / M - G) * dt; this.vp += ((mp + tip * CAB.cg * 1.25 * this.tilt(this.p * tip)) / IP) * dt; this.vr += ((mr - lean * CAB.cg * 0.92 * this.tilt(-this.r * lean)) / IR) * dt;
    this.y += this.vy * dt; this.p = clamp(this.p + this.vp * dt, -0.5, 0.5); this.r = clamp(this.r + this.vr * dt, -0.4, 0.4);
    if (speed < 0.18 && Math.abs(this.w) < 0.12 && Math.abs(this.drive + this.thrust) < Math.hypot(slopeX, slopeZ) + 0.012 * W && total > W * 0.3 && !this.savoy.active) { this.vx = this.vz = this.w = 0; this.kappa = 0; } // parked: hold still, even on a hill
    const v2 = Math.hypot(this.vx, this.vz); if (v2 > 110) { this.vx *= 110 / v2; this.vz *= 110 / v2; }
    this.air = total < W * 0.02 ? this.air + dt : 0;

    this.safe.x = this.x; this.safe.z = this.z; this.safe.h = this.h;
    this.x += this.vx * dt; this.z += this.vz * dt; this.h += this.w * dt;
    for (let i = 0; i < 4; i++) if (this.under[i].wall) this.bank(i);
    if (this.solids.length || this.others.length || this.nearFence) this.collide();
    for (let i = 0; i < 4; i++) this.spinAngle[i] += (rolled[i] / CAB.wheel) * dt;
  }
  /** With silly grip the cab lifts its inside wheels. Good. This stops it going any further than that. `m` is the lean times the force causing it. */
  private tilt(m: number): number { return m > 0 ? 1 - 0.9 * step01(m > 0 ? Math.max(Math.abs(this.p), Math.abs(this.r)) : 0, 0.1, 0.21) : 1; }
  private readonly fs = new Float64Array(4); private readonly yb = new Float64Array(4); private readonly cap = new Float64Array(4); private readonly rolled = new Float64Array(4); private readonly rl = new Float64Array(4); private readonly rt = new Float64Array(4);

  // --- Hitting things --------------------------------------------------------------------------------------------------------

  /** Collects what could be touched this tick. */
  private lookAround(dt: number): void {
    const { map } = this.env, speed = Math.hypot(this.vx, this.vz), reach = 2.7 + speed * dt + 0.5; this.solids.length = 0; this.others.length = 0;
    const sh = Math.sin(this.h), ch = Math.cos(this.h);
    for (const o of map.solidsNear(this.x, this.z, reach)) {
      const known = this.above.has(o.id), tall = this.tall(o);
      if (tall && this.archway(o)) this.above.add(o.id);
      else if (known || !tall) { // an arch it is under, or a low wall it is over: the cab bobbing up or down must not turn that into a wall round it
        const there = crossesBox(o.ring, this.x, this.z, sh, ch) || insideRing(o.ring, this.x, this.z); if (there && !tall) this.above.add(o.id); else if (!there && known) this.above.delete(o.id);
      }
      if (this.blocks(o)) this.solids.push(o);
    }
    this.nearFence = false; const f = this.fence;
    if (this.fenceSide) for (let i = 0, k = f.length - 2; i < f.length && !this.nearFence; k = i, i += 2) { const x0 = f[k], z0 = f[k + 1], dx = f[i] - x0, dz = f[i + 1] - z0, t = clamp(((this.x - x0) * dx + (this.z - z0) * dz) / (dx * dx + dz * dz || 1), 0, 1); if (Math.hypot(this.x - x0 - dx * t, this.z - z0 - dz * t) < reach) this.nearFence = true; }
    if (this.ghost > 0) return;
    const traffic = this.env.traffic();
    for (const v of traffic.vehicles) {
      const far = reach + v.length / 2 + 1, dx = v.x - this.x, dz = v.z - this.z; if (dx > far || dx < -far || dz > far || dz < -far || Math.abs(v.y - this.y) > 2.2) continue;
      const mass = traffic.mass(v.id); if (!(mass > 0)) continue;
      const fx = forwardX(v.heading), fz = forwardZ(v.heading), ring = boxOf(v), was = this.lastSeen.get(v.id), fresh = was && was.tick === this.ticks - 1;
      this.others.push({ v, ring, mass, vx: fresh ? clamp((v.x - was.x) / dt, -60, 60) : fx * v.speed, vz: fresh ? clamp((v.z - was.z) / dt, -60, 60) : fz * v.speed });
      this.lastSeen.set(v.id, { x: v.x, z: v.z, tick: this.ticks });
    }
    if (this.lastSeen.size > 200) for (const [id, s] of this.lastSeen) if (s.tick < this.ticks) this.lastSeen.delete(id);
  }

  private collide(): void {
    const c = this.touch; let solved = false; c.limit = 0.35 + Math.hypot(this.vx, this.vz) * 0.0065 + Math.abs(this.w) * 0.02;
    for (let round = 0; round < 20; round++) {
      const sh = Math.sin(this.h), ch = Math.cos(this.h), ex = HL * Math.abs(sh) + HW * Math.abs(ch), ez = HL * Math.abs(ch) + HW * Math.abs(sh); c.depth = 0.0004; c.far = false;
      let solid: Solid | null = null, other: (typeof this.others)[number] | null = null, any = false;
      for (const o of this.solids) { if (o.maxX < this.x - ex || o.minX > this.x + ex || o.maxZ < this.z - ez || o.minZ > this.z + ez) continue; if (touchOutline(o.ring, this.side(o.ring), true, this.x, this.z, sh, ch, c)) { solid = o; any = true; } }
      if (this.nearFence && touchOutline(this.fence, this.fenceSide, true, this.x, this.z, sh, ch, c)) { solid = null; any = true; this.atLimit(); }
      if (!any && c.far) break; // inside something with no sensible way out
      // Walls win over cars: another vehicle may overlap for a moment, a building never.
      if (!any && round < 6) for (const o of this.others) if (touchOutline(o.ring, 1, true, this.x, this.z, sh, ch, c)) { other = o; any = true; }
      if (!any) { solved = true; break; }
      const box = other?.ring ?? (solid?.kind === 'parked' ? solid.ring : null); if (box) squareUp(box, this.x, this.z, sh, ch, c);
      this.bounce(solid, other);
      // Push where it touches, so walls turn the cab as well as move it: that is what straightens it up in an alley.
      const arm = (c.px - this.x) * c.nz - (c.pz - this.z) * c.nx, give = (c.depth + 0.0006) / (1 / M + (arm * arm) / IZ);
      this.x += (c.nx * give) / M; this.z += (c.nz * give) / M; this.h += clamp((arm * give) / IZ, -0.03, 0.03);
    }
    if (!solved) { // wedged: stay where it last fitted and lose the speed that got it here
      this.x = this.safe.x; this.z = this.safe.z; this.h = this.safe.h; this.vx *= -0.05; this.vz *= -0.05; this.w *= -0.05; this.wedged++; this.touched = this.ticks;
    }
  }

  /** As far as the map goes. Says so once, and again only when the cab has been away from there for a few seconds. */
  private atLimit(): void { if (this.ticks - this.limited > 180) this.env.events.emit('mapEdge', { x: this.x, z: this.z }); this.limited = this.ticks; }
  /** Water and high steps are walls you cannot see on the plan: a wheel over the edge is turned back. */
  private bank(i: number): void {
    const sh = Math.sin(this.h), ch = Math.cos(this.h), px = this.x + sh * AX[i] + ch * BX[i], pz = this.z - ch * AX[i] + sh * BX[i], c = this.touch; let nx = 0, nz = 0;
    for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4, dx = Math.cos(a), dz = Math.sin(a); const g = this.env.map.ground(px + dx * 1.2, pz + dz * 1.2, this.wy[i], this.hit); if (g.surface !== Surface.Water && g.y - this.gy[i] < STEP) { nx += dx; nz += dz; } }
    if (Math.abs(nx) + Math.abs(nz) < 1e-6) { nx = this.safe.x - this.x; nz = this.safe.z - this.z; } const n = Math.hypot(nx, nz); if (n < 1e-9) return;
    c.nx = nx / n; c.nz = nz / n; c.px = px; c.pz = pz; this.x += c.nx * 0.03; this.z += c.nz * 0.03; this.bounce(null, null);
  }
  /** Substeps that found no way to fit, for tests. */ wedged = 0;
  private bounce(solid: Solid | null, other: (typeof this.others)[number] | null): void {
    if (other) this.nudged = this.ticks; else this.touched = this.ticks;
    const { nx, nz, px, pz } = this.touch, rx = px - this.x, rz = pz - this.z, m2 = other ? 1 / other.mass : 0, o = other?.v, qx = o ? px - o.x : 0, qz = o ? pz - o.z : 0, i2 = o ? 12 / (other!.mass * (o.length * o.length + o.width * o.width)) : 0;
    const rvx = this.vx - this.w * rz - (other?.vx ?? 0), rvz = this.vz + this.w * rx - (other?.vz ?? 0), vn = rvx * nx + rvz * nz; if (vn >= 0) return;
    const rn = rx * nz - rz * nx, qn = qx * nz - qz * nx, soft = -vn < 1 ? 0 : 0.16, j = (-(1 + soft) * vn) / (1 / M + (rn * rn) / IZ + m2 + qn * qn * i2);
    // Paint is slippery enough to slide on: walls take speed off you, they do not hold you.
    const tx = -nz, tz = nx, vt = rvx * tx + rvz * tz, rt = rx * tz - rz * tx, jt = clamp(-vt / (1 / M + (rt * rt) / IZ + m2), -0.1 * j, 0.1 * j), jx = nx * j + tx * jt, jz = nz * j + tz * jt;
    this.vx += jx / M; this.vz += jz / M; this.w += (rx * jz - rz * jx) / IZ;
    // The bumpers are lower than most of the weight: a shunt dips the nose, a blow from behind lifts it, and one from the side leans the cab over it.
    const sh = Math.sin(this.h), ch = Math.cos(this.h), dip = clamp(((jx * sh - jz * ch) / M) * 0.055, -0.5 - this.dipped, 0.5 - this.dipped), lean = clamp(((jx * ch + jz * sh) / M) * -0.045, -0.4 - this.leant, 0.4 - this.leant); this.vp += dip; this.vr += lean; this.dipped += dip; this.leant += lean;
    if (other) { other.vx -= jx / other.mass; other.vz -= jz / other.mass; this.env.traffic().knock(other.v.id, -jx, -jz, px, pz); }
    const what = other ? 'vehicle' : 'solid', id = other ? other.v.id : solid ? solid.id : -1, key = what + id, b = this.bangs.get(key); if (b) b.impulse += j; else this.bangs.set(key, { impulse: j, what, id, x: px, z: pz });
  }
  /** What crashes have added to its pitching and rolling this tick, which is not a bump in the road. */ private dipped = 0; private leant = 0;
  /** Everything hit this tick, with its whole impulse. */ private readonly bangs = new Map<string, { impulse: number; what: 'solid' | 'vehicle'; id: number; x: number; z: number }>();
  /** One bang per bang: a scrape along a wall is not a hundred crashes. */
  private report(impulse: number, what: 'solid' | 'vehicle', id: number, x: number, z: number): void {
    if (impulse < 700) return; const key = what + id, last = this.quiet.get(key); if (last !== undefined && this.ticks - last < 18) return;
    if (this.quiet.size > 60) this.quiet.clear(); this.quiet.set(key, this.ticks); this.env.events.emit('collision', { impulse, with: what, id, x, z });
    this.state.damage = Math.min(1, this.state.damage + impulse / 900000); this.knocked = Math.max(this.knocked, impulse / (M * 3));
  }
  /** Size of the last crash, about 1 for a 7 mph shunt, until the passenger has felt it. */ private knocked = 0;

  /**
   * Always a way out. A second of trying in vain against something solid, forwards, backwards or both in turn, and it is eased free: a couple of lads shift it to
   * where it can drive off by itself. If that is not to be had, or did not help, then after four seconds it is put on the road. Boxed in by traffic: squeeze past.
   */
  private unjam(dt: number, input: CabInput): void {
    const pushes = input.throttle > 0.3 && input.brake < 0.3 && !input.handbrake, { map } = this.env; if (this.ghost > 0 && (this.ghost -= dt) <= 0) { this.ghost = 0; if (this.squeezed < 8 && this.traffic(8).some((v) => crossesBox(boxOf(v), this.x, this.z, Math.sin(this.h), Math.cos(this.h)))) { this.ghost = 0.1; this.squeezed += 0.1; } }
    // Between one press and the next, and while the pedal that stops the cab is about to send it the other way, it is still trying.
    this.idle = pushes || input.savoy ? 0 : this.idle + dt; this.ahead = pushes && !input.reverse ? 0 : this.ahead + dt; const trying = this.idle < 0.8 && !input.handbrake; if (this.easing) { this.shift(dt, trying, pushes ? (input.reverse ? -1 : 1) : 0); return; }
    if (!this.held || Math.hypot(this.x - this.heldX, this.z - this.heldZ) > 4) { this.held = 0; this.heldX = this.x; this.heldZ = this.z; }
    if (Math.hypot(this.x - this.jamX, this.z - this.jamZ) > 2) { this.jam = 0; this.jamX = this.x; this.jamZ = this.z; return; }
    if (this.ticks - this.limited < 5 && this.ticks - this.touched > 90) { this.jam = 0; return; } // held at the edge of the map: it only has to turn round
    if (!trying) { this.jam = Math.max(0, this.jam - dt * 0.15); this.held = Math.max(0, this.held - dt * 0.15); return; }
    const against = this.ticks - this.touched < 90, gear = this.ahead < 1.5 ? 1 : -1, slow = input.savoy ? 3 : 1; this.jam += dt; if (against) this.held += dt; const lost = against && this.held > (input.savoy ? 8 : 4.5); if (this.jam < slow && !lost) return;
    if (!against && this.ticks - this.nudged < 90) { // shut in by traffic: lean on whoever is in the way, bumper to bumper, and only if nobody can budge squeeze past at a crawl
      if (this.jam > 5 && this.ticks % 24 === 0 && this.boxedIn()) { if (this.jam > 11) { this.ghost = 2; this.squeezed = 0; } else this.lean(gear); } return;
    }
    if (!against && (this.env.assists.braking > 0 || this.jam < 12 || (input.throttle < 0.9 && !input.savoy))) return; // nothing in the way: held by the brakes, or not enough throttle for the hill
    if (against && !lost) { if (this.ticks % 30 === 0 && Math.hypot(this.vx, this.vz) < 0.7 && !(gear < 0 && this.jam < 2 && this.canGo(1))) { this.easing = this.wayFree(gear); this.easeGear = gear; this.pace = this.flip = 0; } return; } // backwards up to a wall is how one turns round, so that gets another second
    if (this.ticks % 30) return; const to = this.rescueSpot(); if (!to) return;
    const r = this.lastRescue; r.times = this.inVain() + 1; r.tick = this.ticks;
    this.set(to.x, to.z, to.h, map.ground(to.x, to.z, to.y, this.hit).y); r.x = this.x; r.z = this.z; this.env.events.emit('rescued', { x: this.x, z: this.z });
  }
  /** Shifts whoever stands right against that end of the cab by a hand or two. */
  private lean(way: number): void {
    const t = this.env.traffic(), sh = Math.sin(this.h), ch = Math.cos(this.h), x = this.x + sh * 0.4 * way, z = this.z - ch * 0.4 * way;
    for (const v of this.traffic(16)) if (crossesBox(boxOf(v), x, z, sh, ch)) { const j = t.mass(v.id) * 2.3 * way; t.knock(v.id, sh * j, -ch * j, v.x, v.z); }
  }
  /** Seconds past its time that squeezing by has taken: nobody stops half way through somebody. */ private squeezed = 0;
  /** Two metres of room that way. */
  private canGo(way: number): boolean { return [0.7, 1.4, 2.1].every((d) => this.clear(this.x + Math.sin(this.h) * d * way, this.z - Math.cos(this.h) * d * way, this.h, 0.02)); }
  private wayFree(gear: 1 | -1): Stand[] | null {
    const { map } = this.env, y = this.y, ground = (x: number, z: number): boolean => { const g = map.ground(x, z, y, this.hit); return g.surface !== Surface.Water && Math.abs(g.y - y) < 1; };
    return easeOut(this.yard(), { x: this.x, z: this.z, h: this.h }, gear, this.roadHeading(), ground, (x, z) => isRoad(map.ground(x, z, y, this.hit).surface));
  }
  /** One tick of being eased free, at the pace of people pushing: gently off, gently to a stop. */
  private shift(dt: number, trying: boolean, gear: number): void {
    this.flip = gear === -this.easeGear ? this.flip + dt : gear ? 0 : this.flip; const off = this.flip > 0.4 && this.canGo(gear); if (off) trying = false; // off the other way, and nothing to stop it
    this.held += dt; const way = this.easing!, x = this.x, z = this.z, h = this.h, size = (p: Stand, q: Stand): number => Math.max(Math.hypot(q.x - p.x, q.z - p.z), Math.abs(wrapAngle(q.h - p.h)) * 1.3); let all = 0, last: Stand = { x, z, h }; for (const q of way) { all += size(last, q); last = q; }
    this.pace = Math.min(this.pace + 4 * dt, 1.7, Math.sqrt(6 * all) + 0.1); let left = this.pace * dt;
    while (left > 0 && way.length) { const to = way[0], far = size({ x: this.x, z: this.z, h: this.h }, to), k = far > left ? left / far : 1; this.x += (to.x - this.x) * k; this.z += (to.z - this.z) * k; this.h += wrapAngle(to.h - this.h) * k; left -= far; if (k === 1) way.shift(); }
    this.vx = (this.x - x) / dt; this.vz = (this.z - z) / dt; this.w = wrapAngle(this.h - h) / dt; const on = (this.x - x) * Math.sin(this.h) - (this.z - z) * Math.cos(this.h); for (let i = 0; i < 4; i++) this.spinAngle[i] += on / CAB.wheel;
    this.safe.x = this.x; this.safe.z = this.z; this.safe.h = this.h;
    if (!way.length || !trying) { this.easing = null; this.jam = off ? 0.8 : 0; this.vx = this.vz = this.w = 0; this.jamX = this.x; this.jamZ = this.z; }
  }

  // --- Telling the world ------------------------------------------------------------------------------------------------------

  private publish(gl: number, gt: number, input: CabInput, dt = 0): void {
    const s = this.state, sh = Math.sin(this.h), ch = Math.cos(this.h), u = this.vx * sh - this.vz * ch, ease = dt ? 1 - Math.exp(-dt / 0.06) : 1;
    s.x = this.x; s.y = this.y; s.z = this.z; s.heading = this.h = wrapAngle(this.h); s.pitch = this.p; s.roll = this.r; s.vx = this.vx; s.vy = this.vy; s.vz = this.vz; s.speed = u; s.yawRate = this.w; s.steerAngle = this.steer;
    for (let i = 0; i < 4; i++) { s.susp[i] = clamp(this.wy[i] - (this.y + AX[i] * this.p - BX[i] * this.r), -0.14, 0.13); s.wheelSpin[i] = this.spinAngle[i]; }
    s.gLong += (clamp(gl, -4, 4) - s.gLong) * ease; s.gLat += (clamp(gt, -4, 4) - s.gLat) * ease; // a crash is a jolt, not a rocket launch, to whoever is watching
    const slide = Math.max((this.rho[2] + this.rho[3]) / 2, (this.rho[0] + this.rho[1]) / 2) * (this.air > 0 || Math.hypot(this.vx, this.vz) + Math.abs(this.kappa) < 1.2 ? 0 : 1); s.slip += (clamp((slide - 0.9) / 2.2, 0, 1) - s.slip) * (dt ? 1 - Math.exp(-dt / 0.05) : 1);
    s.throttle = this.thr; s.brake = this.brk; s.handbrake = input.handbrake; s.gear = this.gear < 0 ? 'R' : 'D'; s.airborne = this.air > 0.06; s.savoy = this.savoy.active; s.boost = this.env.tuning.boost > 1 ? this.charge : 0; s.horn = input.horn || !!this.kit.brassHorn;
    s.surface = this.under[0].surface; s.edge = -1; for (const q of this.under) if (q.edge >= 0) { s.edge = q.edge; break; }
    if (input.indicator !== null) s.indicator = input.indicator; if (input.toggleLight && !this.lightHeld) s.forHire = !s.forHire; this.lightHeld = input.toggleLight;
  }
}
