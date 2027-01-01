import { forwardX, forwardZ, streetLook, wrapAngle, type GroundHit, type Ped, type PedAnim, type PeopleSystem, type SystemHost, type TrafficSystem } from '../../contracts';
import { createRng, type Rng } from '../rng';
import { footDemand, schoolTrips, type Area, type FootDemand } from '../traffic/demand';
import { clamp } from '../traffic/geom';
import { Grid } from '../traffic/grid';
import { around } from '../traffic/rng';
import { Dodge, leap } from './dodge';
import { FOOT, Feet, type Level } from './feet';
import { Kerbside } from './kerbside';
import { Pave } from './pave';
import { Do, Job, Person } from './person';
import { Road } from './road';
import { LIVELY, Sites } from './sites';
import { THINK, Walk, type Scene, type Stray } from './walk';
import { spot, type Way } from './way';

/** People in the live area at density 1, and the most of them who may be standing about at sites. */ const MOST = 300, AT_SITES = 0.42;
/** Nothing appears or vanishes in plain sight nearer than this. */ const SIGHT = 110;
/** Length of the pieces that pavements are counted in, metres. */ const PLOT = 25;
/** People on a pavement in view, against what the demand says for an ordinary one: a street seen from a cab looks emptier than it is. */ const THICK = 1.7;
/** What an umbrella replaces when someone is standing still. */ const UNDER = new Set<PedAnim>(['idle', 'talk', 'wait', 'smoke', 'phone']);
/** What people take pictures of: where it is, how high, and from how far. */ const SIGHTS = [{ x: 268, z: 356, up: 60, from: 430 }, { x: 2054, z: -1149, up: 80, from: 260 }];
/** Where schools take their classes. */ const TRIPS = new Set<Area>(['westminster', 'south-bank', 'bloomsbury', 'city']);
const BUSY: Record<string, number> = { motorway: 0, trunk: 1, primary: 1.25, secondary: 1.15, tertiary: 1, unclassified: 0.75, residential: 0.55, living_street: 0.35, service: 0.12, pedestrian: 1.6 };

/** A piece of pavement and how many people belong on it. */
interface Plot { way: Way; s0: number; s1: number; x: number; z: number; want: number; have: number }
const sp = spot();

/** Everyone on foot around the player: who is there, where they came from and where they go when nobody is looking. */
export class Crowd implements PeopleSystem, Scene {
  readonly people: Person[] = []; readonly rng: Rng; readonly feet: Feet; readonly grid = new Grid(4, 96, 1024); readonly buf = new Int32Array(256); readonly vbuf = new Int32Array(64);
  road!: Road; pave!: Pave; readonly walk: Walk; readonly dodge: Dodge; readonly sites: Sites; readonly kerbside: Kerbside;
  demand: FootDemand; /** What sort of street the cab is in. */ area: Area = 'west-end'; indoors = 0.06; readonly strays: Stray[] = [];
  private readonly byId = new Map<number, Person>(); private next = 1; private tick = 0; private fresh = true; private minutes = -1; private gone = 0;
  private plots: Plot[] = []; private readonly live: Way[] = []; private readonly areas = new Map<Area, FootDemand>(); private total = 0; private passing = 0; /** How many people short the pavements are, not counting those that have too many. */ private gaps = 0; private standing = 0; /** People the game looks after. */ private held = 0; private sweep = 0; private lastDoor = 0; /** There is something worth a picture near by, it is light and it is dry. */ private photogenic = false;
  /** Where the player is looking from and which way they are going. */ private lx = 0; private lz = 0; private fx = 0; private fz = -1;
  private readonly hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, edge: -1 };

  constructor(readonly host: SystemHost) {
    this.rng = createRng(host.seed).fork('people'); this.feet = new Feet(host.map); this.demand = footDemand(host.clock, host.weather, 'west-end');
    this.walk = new Walk(this); this.dodge = new Dodge(this, this.walk); this.sites = new Sites(this); this.kerbside = new Kerbside(this);
  }
  get peds(): readonly Ped[] { return this.people; }
  get time(): number { return this.host.time; }

  // ---- One tick ----

  step(dt: number, traffic: TrafficSystem): void {
    const { host, people, dodge } = this, { cab, clock } = host; if (!this.road) { this.road = new Road(host, traffic); this.pave = new Pave(host.map, this.road.net, this.feet); }
    this.tick++; this.road.tick(traffic); this.look();
    const late = this.minutes < 0 ? 0 : Math.abs(((clock.minutes - this.minutes + 2160) % 1440) - 720); this.minutes = clock.minutes; if (late > 10) this.fresh = true; // the clock was changed: a different crowd
    if (this.fresh) this.fill(); else { this.feet.warm(cab.x + this.fx * 30, cab.z + this.fz * 30, 160); this.pave.tend(cab.x + this.fx * 40, cab.z + this.fz * 40, 185); if (this.tick % 30 === 0) this.survey(); }
    this.index(); if (this.tick % 12 === 0) this.findStrays(); dodge.look(dt); if (cab.horn && this.tick % 6 === 0) this.hoot();
    for (let i = 0; i < people.length; i++) { const p = people[i]; if (!p.live) continue; if (p.scared) dodge.recover(p); else if ((this.tick + p.turn) % THINK === 0) this.think(p); }
    this.kerbside.tick(dt); if (this.tick % 4 === 0) this.sites.tick(false);
    for (let i = 0; i < people.length; i++) this.move(people[i], dt);
    this.populate(); dodge.settle(); if (this.gone) this.sweepUp();
  }

  private look(): void { const c = this.host.cab, v = Math.hypot(c.vx, c.vz); if (v > 2) { this.fx = c.vx / v; this.fz = c.vz / v; } else { this.fx = forwardX(c.heading); this.fz = forwardZ(c.heading); } this.lx = c.x - forwardX(c.heading) * 7; this.lz = c.z - forwardZ(c.heading) * 7; }
  private index(): void { const { grid, people, host: { cab } } = this; grid.begin(cab.x, cab.z); for (let i = 0; i < people.length; i++) grid.add(i, people[i].x, people[i].z); }

  /** Lists what is standing where people walk: the player's cab, or something that has been shunted. */
  private findStrays(): void {
    const { cab } = this.host, { strays, feet } = this; strays.length = 0;
    const ashore = (x: number, z: number, h: number, l: number, w: number): boolean => { const s = Math.sin(h), c = -Math.cos(h); for (const a of [0, l, -l]) for (const b of [w, -w]) if (feet.under(x + s * a - c * b, z + c * a + s * b, 0) === FOOT) return true; return false; };
    if (Math.hypot(cab.vx, cab.vz) < 2.5 && ashore(cab.x, cab.z, cab.heading, 2.3, 0.8)) strays.push({ x: cab.x, y: cab.y, z: cab.z, heading: cab.heading, hl: 2.5, hw: 0.98 });
    for (const v of this.road.vehicles) if (v.speed < 1 && ashore(v.x, v.z, v.heading, v.length / 2 - 0.3, v.width / 2 - 0.35)) strays.push({ x: v.x, y: v.y, z: v.z, heading: v.heading, hl: v.length / 2, hw: v.width / 2 });
  }

  /** The player leans on the horn: people in the road get a move on, people standing in front of the cab turn round to look. */
  private hoot(): void {
    const { cab } = this.host, x = cab.x + forwardX(cab.heading) * 9, z = cab.z + forwardZ(cab.heading) * 9, n = this.grid.near(x, z, 12, this.buf);
    for (let i = 0; i < n; i++) { const p = this.people[this.buf[i]]; if (!p.live || p.scared || Math.abs(p.y - cab.y) > 2.5) continue; if (p.doing === Do.Cross) p.hustle = 2; else if (p.doing === Do.Stand && p.job !== Job.Game && p.act !== 'sit' && p.temper > 0.35) p.face = Math.atan2(cab.x - p.x, p.z - cab.z); }
  }

  /** The way to look at what everybody comes to see, or null if it cannot be seen from here. */
  view(x: number, z: number, y: number): number | null {
    if (!this.photogenic) return null; for (const s of SIGHTS) { const dx = s.x - x, dz = s.z - z, d = Math.hypot(dx, dz); if (d < 45 || d > s.from || this.road.sight.blocked(x, z, s.x - (dx / d) * 28, s.z - (dz / d) * 28, y + 1.6, y + s.up)) continue; return Math.atan2(dx, -dz); } return null;
  }

  private think(p: Person): void {
    if (p.doing === Do.Door) { if (p.t > p.left) { if (p.anim === 'enter') { this.kerbside.boarded(p); this.drop(p); return; } p.begin(p.bound ? Do.Go : Do.Walk); p.bound = p.planned = false; } return; }
    if (p.job === Job.Game) { if (p.doing === Do.Stand && Math.hypot(p.x - p.tx, p.z - p.tz) > 0.3 && !this.dodge.covered(p.tx, p.tz)) { p.begin(Do.Go); p.then = Do.Stand; } if (p.doing === Do.Go) this.walk.think(p); else p.wx = p.wz = 0; this.dress(p); return; }
    if (p.ride) { if (this.kerbside.board(p)) this.walk.think(p); } else {
      this.walk.think(p);
      if (p.doing === Do.Stand) { if (p.job === Job.Site || p.job === Job.Bus) this.sites.loiter(p); else if (p.job === Job.Hail) this.kerbside.wait(p); else if ((p.left -= THINK / 60) <= 0) { p.begin(Do.Walk); p.planned = false; } }
      else if (p.doing === Do.Walk && !p.lead && !p.led && !p.late && this.rng() < (p.drunk ? 0.004 : this.photogenic ? 0.0024 : 0.0011)) this.pause(p);
    }
    this.dress(p);
  }

  /** Stops someone for a moment: a phone, a shop window, or a wall for those who need one. */
  private pause(p: Person): void {
    const w = p.way; if (!w || w.kind !== 'side' || w.typ < 1.2 || p.exit || p.door >= 0) return; const s = p.s + p.dir * 1.3; if (s < w.s0 + 2 || s > w.s1 - 2) return;
    const r = this.rng(), wall = p.drunk || r < 0.75, a = w.at(s, 0, sp), v = wall ? Math.max(0, a.w - 0.05) : 0.05, x = a.x + a.ux * v, z = a.z + a.uz * v; if (this.feet.at(x, z, w.level) || this.occupied(x, z, 0.5)) return;
    const out = Math.atan2(-a.ux, a.uz); p.tx = x; p.tz = z; p.begin(Do.Go); p.then = Do.Stand;
    const look = p.drunk || p.underTen ? null : this.view(x, z, p.y); if (look !== null && this.rng() < 0.62) { p.act = this.rng() < 0.75 ? 'photo' : 'idle'; p.th = look; p.left = 4 + 9 * this.rng(); return; }
    if (p.drunk) { p.act = r < 0.5 ? 'idle' : 'drunk'; p.th = out; p.left = 12 + 40 * this.rng(); } else if (r < 0.55 || !wall) { p.act = 'phone'; p.th = out + 1.2 * (this.rng() - 0.5); p.left = 4 + 12 * this.rng(); } else { p.act = 'idle'; p.th = wrapAngle(out + Math.PI + 0.5 * (this.rng() - 0.5)); p.left = 3 + 6 * this.rng(); }
  }

  /** Works out what they should be seen doing. */
  dress(p: Person): void {
    if (p.scared || p.doing === Do.Door) return; const w = this.host.weather, going = p.anim === 'walk' || p.anim === 'run' || p.anim === 'umbrella' || p.anim === 'drunk';
    p.up = (w.rain > 0.06 || w.snow > 0.4) && !p.drunk && p.brolly < this.demand.umbrellas + (p.up ? 0.03 : -0.02);
    if (p.hailing) p.show('hail'); else if (p.speed > (going ? 0.1 : 0.22)) p.show(p.drunk ? 'drunk' : p.up ? 'umbrella' : p.speed > 2.15 ? 'run' : 'walk');
    else if (p.job === Job.Game) p.show(p.act);
    else { const a = p.doing === Do.Stand || p.doing === Do.Kerb || p.paused > 0 ? p.act : p.drunk ? 'drunk' : 'idle'; p.show(p.up && UNDER.has(a) ? 'umbrella' : a); }
  }

  /** Feet, for one tick: smooth, never into anything solid, and never quite on top of anyone. */
  private move(p: Person, dt: number): void {
    const { feet, grid, people, buf } = this; p.ox = p.x; p.oz = p.z; p.t += dt; p.shown += dt; if (p.calm > 0) p.calm -= dt; if (p.hustle > 0) p.hustle -= dt; let dx: number, dz: number;
    if (p.doing === Do.Dive || p.doing === Do.Flinch) { const at = p.jump * leap(p.t / p.jumpFor), d = at - p.jumped; p.jumped = at; dx = p.jx * d; dz = p.jz * d; p.vx = dx / dt; p.vz = dz / dt; if (d && (this.tick + p.turn) % 3 === 0) { this.host.map.ground(p.x, p.z, p.y, this.hit); p.ground = this.hit.y; } }
    else {
      p.vx += (p.wx - p.vx) * p.quick; p.vz += (p.wz - p.vz) * p.quick; if (!p.wx && !p.wz && Math.abs(p.vx) < 0.03 && Math.abs(p.vz) < 0.03) p.vx = p.vz = 0; dx = p.vx * dt; dz = p.vz * dt;
      if (dx || dz) { const n = grid.near(p.x, p.z, 0.44, buf); if (n > 1) for (let i = 0; i < n; i++) { const q = people[buf[i]]; if (q === p || Math.abs(q.y - p.y) > 1.5) continue; let ex = p.x - q.x, ez = p.z - q.z; const d = Math.hypot(ex, ez); if (d > 0.44) continue; if (d < 0.01) { ex = p.id > q.id ? 0.01 : -0.01; ez = 0; } const k = Math.min(0.012, (0.44 - d) * 0.15) / Math.max(0.01, d); dx += ex * k; dz += ez * k; } }
    }
    if (dx || dz) {
      let x = p.x + dx, z = p.z + dz;
      if (p.through > 0) p.through -= dt; else if (feet.at(x, z, p.level) && !feet.at(p.x, p.z, p.level)) { if (!feet.at(x, p.z, p.level)) { z = p.z; p.vz *= 0.7; } else if (!feet.at(p.x, z, p.level)) { x = p.x; p.vx *= 0.7; } else { x = p.x; z = p.z; p.vx *= 0.5; p.vz *= 0.5; } }
      dx = x - p.x; dz = z - p.z; p.x = x; p.z = z;
    }
    const v = Math.sqrt(dx * dx + dz * dz) / dt; p.speed = v < 0.02 ? (p.anim === 'walk' || p.anim === 'run' ? 0.01 : 0) : v; p.phase += v > 0.02 ? (v * dt * 2 * Math.PI) / 1.4 : dt;
    const turn = wrapAngle(p.face - p.heading), most = (p.scared ? 11 : 4.2) * dt; if (turn > 1e-3 || turn < -1e-3) p.heading = wrapAngle(p.heading + clamp(turn * (p.scared ? 0.25 : 0.11), -most, most)); p.y += (p.ground - p.y) * 0.18;
  }

  // ---- Who is about ----

  /** What a part of town is like now. Looked up once per survey. */
  demandAt(a: Area): FootDemand { let d = this.areas.get(a); if (!d) this.areas.set(a, (d = footDemand(this.host.clock, this.host.weather, a))); return d; }
  private get trips(): boolean { return this.host.weather.rain < 0.1 && schoolTrips(this.host.clock); }
  /** How many more there is room for. */ private get room(): number { return Math.min(1000, MOST * this.host.density.people) + this.held - this.people.length + this.gone; }
  /** No room for more people standing about. */ get full(): boolean { return this.room < 1 || this.standing >= MOST * AT_SITES * this.host.density.people; }
  /** Could someone appear or vanish here without the player noticing? */
  hidden(x: number, z: number, y: number): boolean { const c = this.host.cab, { sight } = this.road, d = Math.hypot(x - c.x, z - c.z); return d > SIGHT || (d > 14 && sight.blocked(c.x, c.z, x, z, c.y + 1.7, y + 1.5) && sight.blocked(this.lx, this.lz, x, z, c.y + 3.2, y + 1.5)); }
  /** Height of the ground on a level. */ private floor(x: number, z: number, level: Level): number { return level ? this.host.map.ground(x, z, 1e3, this.hit).y : this.host.map.terrain(x, z); }
  occupied(x: number, z: number, r: number): boolean { const n = this.grid.near(x, z, r, this.buf); for (let i = 0; i < n; i++) if (this.people[this.buf[i]]?.live) return true; return false; }

  /** How much a place matters: ahead of the player more than behind, and not at all far away. */
  private keen(x: number, z: number): number { const c = this.host.cab, dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), on = d > 1 ? (dx * this.fx + dz * this.fz) / d : 1, far = on > 0 ? 128 + Math.min(30, Math.hypot(c.vx, c.vz)) * (0.3 + on) : 128 + 34 * on; return d > far ? 0 : (on > 0.25 ? 1.15 : on > -0.3 ? 1 : 0.7) * this.worth(x, z); }
  /** There can only be so many people. Most of them belong where the player can see them, some round the next corner, and few in the streets behind that: those fill up before anybody gets there. */
  worth(x: number, z: number): number { const c = this.host.cab, d = Math.hypot(x - c.x, z - c.z); return d < 25 || !this.road.sight.blocked(c.x, c.z, x, z, c.y + 1.7, c.y + 1.5) ? 1.7 : d < 55 ? 0.95 : 0.35; }

  /** Counts who is where, and works out how many there should be. */
  private survey(): void {
    const { cab } = this.host, { live, plots } = this; this.areas.clear(); this.pave.near(cab.x + this.fx * 20, cab.z + this.fz * 20, 165, live); plots.length = 0; let sum = 0, near = Infinity, here: Way | null = null;
    for (const w of live) {
      w.plot = -1; if (w.kind !== 'side') continue; const area = this.road.net.areaOf(w.edge);
      if (w.busy < 0) { const base = w.edge.id < this.host.map.graph.edges.length ? BUSY[w.edge.cls] ?? 0.5 : 0.9, wide = w.typ; w.busy = base > 0 && base > 0.2 ? (base + (1 - base) * 0.65 * Math.min(1, LIVELY[area])) * (wide < 0.7 ? 0.5 : wide < 1.3 ? 0.8 : wide > 4.5 ? 1.5 : wide > 3 ? 1.25 : 1) * (!w.ends[0] && !w.ends[1] && !w.exits.length && w.edge.id < this.host.map.graph.edges.length ? 0.1 : 1) : base; }
      const walkers = this.demandAt(area).walkers; w.plot = plots.length;
      for (let s = w.s0; s < w.s1; s += PLOT) { const e = Math.min(w.s1, s + PLOT), m = w.at((s + e) / 2, 1, sp), k = this.keen(m.x, m.z) * (w.edge.id < this.host.map.graph.edges.length || this.worth(m.x, m.z) > 1 ? 1 : 0.12) /* hardly anybody is spared for a square that cannot be seen from here */, want = ((e - s) / 100) * THICK * walkers * w.busy * k; plots.push({ way: w, s0: s, s1: e, x: m.x, z: m.z, want, have: 0 }); sum += want; const d = Math.hypot(m.x - cab.x, m.z - cab.z); if (d < near) { near = d; here = w; } }
    }
    if (here) this.area = this.road.net.areaOf(here.edge); this.demand = this.demandAt(this.area); this.count();
    const most = MOST * this.host.density.people - this.standing, scale = Math.min(this.host.density.people, sum > 0 ? most / sum : 0); for (const p of plots) p.want *= Math.max(0, scale); this.total = sum * Math.max(0, scale); const { minutes, month } = this.host.clock, short = 2.4 * Math.cos(((month - 0.5) * Math.PI) / 6), { weather: sky } = this.host; this.photogenic = minutes > 420 + 45 * short && minutes < 1170 - 75 * short && sky.rain < 0.06 && sky.fog < 0.4 && SIGHTS.some((s) => Math.hypot(s.x - cab.x, s.z - cab.z) < s.from + 170);
    this.sites.survey(cab.x + this.fx * 20, cab.z + this.fz * 20, 165, live); this.indoors = clamp(0.06 + (this.passing - this.total) / Math.max(40, this.total), 0.03, 0.45);
  }
  private count(): void {
    this.passing = this.standing = this.held = 0; for (const p of this.people) { if (!p.live) continue; if (p.job === Job.Game) { this.held++; continue; } if (p.job === Job.Site || p.job === Job.Bus) { this.standing++; continue; } this.passing++; const w = p.way; if (w && w.plot >= 0) { const q = this.plots[w.plot + Math.floor(clamp(p.s - w.s0, 0, w.s1 - w.s0 - 0.01) / PLOT)]; if (q && q.way === w) q.have++; } }
    this.gaps = 0; for (const q of this.plots) this.gaps += Math.max(0, q.want - q.have);
  }
  /** The piece of pavement someone is on. */
  private plotOf(p: Person): Plot | null { const w = p.way; if (!w || w.plot < 0) return null; const q = this.plots[w.plot + Math.floor(clamp(p.s - w.s0, 0, w.s1 - w.s0 - 0.01) / PLOT)]; return q && q.way === w ? q : null; }

  /** Lets people in and out of the live area, a few a tick, and only where nobody is looking. */
  private populate(): void {
    const { people, plots, rng, host: { cab } } = this;
    for (let k = 0; k < 6 && people.length; k++) {
      const p = people[(this.sweep = (this.sweep + 1) % people.length)]; if (!p.live || p.job === Job.Game || p.lead || p.scared || p.ride) continue; const dx = p.x - cab.x, dz = p.z - cab.z, d = Math.hypot(dx, dz), on = (dx * this.fx + dz * this.fz) / Math.max(1, d), far = on > 0 ? 142 + 30 * on : 142 + 24 * on;
      if (d > far && d > SIGHT) { this.leaveWith(p); continue; } if (p.job !== Job.Pass ? this.room >= -4 : d < 30 && this.room >= -4) continue;
      // Round the corner and out of sight, where there are enough already: they have gone home.
      const q = p.job === Job.Pass ? this.plotOf(p) : null; if ((this.room < -4 || (q ? q.have > 1.3 * q.want + 2.2 : this.passing > this.total * 1.12 + 6)) && this.away(p.x, p.z, p.y)) { this.leaveWith(p); this.passing--; if (q) q.have--; }
    }
    const short = Math.min(Math.max(this.total - this.passing, 0.7 * this.gaps), this.room); if (short < 1 || !plots.length) return;
    for (let n = short > 40 ? 3 : short > 8 ? 2 : 1; n > 0; n--) { let best: Plot | null = null, gap = 0.4; for (let k = 0; k < 9; k++) { const q = plots[(rng() * plots.length) | 0]; if (q.want - q.have > gap) { gap = q.want - q.have; best = q; } } if (best) this.arrive(best, false); }
  }
  private leaveWith(p: Person): void { if (p.led) for (const q of this.people) if (q.lead === p) this.drop(q); this.drop(p); }

  /** Out of sight by a good margin: not even a shoulder shows, now or half a second from now. */
  away(x: number, z: number, y: number): boolean { const { cab } = this.host, dx = x - cab.x, dz = z - cab.z, d = Math.hypot(dx, dz) || 1, ex = (dz / d) * 1.3, ez = (-dx / d) * 1.3; return this.hidden(x, z, y) && (d > SIGHT + 6 || (this.hidden(x + ex, z + ez, y) && this.hidden(x - ex, z - ez, y))); }

  /** Brings someone new on to a piece of pavement: out of sight, or through a door. */
  private arrive(q: Plot, anywhere: boolean): void {
    if (this.room < 1) return; const { rng } = this, w = q.way, s = rng.range(q.s0, q.s1), a = w.at(s, 0, sp), v = rng() * a.w, x = a.x + a.ux * v, z = a.z + a.uz * v; let dir: 1 | -1 = rng() < 0.5 ? 1 : -1;
    if (!anywhere && !this.away(x, z, this.floor(x, z, w.level))) {
      if (this.tick - this.lastDoor < 11 || !w.doors.length) return; const s1 = w.doors[(rng() * w.doors.length) | 0], b = w.at(s1, 0, sp), X = b.x + b.ux * b.w, Z = b.z + b.uz * b.w; if (s1 < q.s0 || s1 > q.s1 || this.occupied(X, Z, 0.9) || this.dodge.inPath(X, Z)) return;
      const p = this.born(X, Z, Math.atan2(-b.ux, b.uz), w.level, this.road.net.areaOf(w.edge)); if (!p) return; this.lastDoor = this.tick; p.way = w; p.s = s1; p.v = b.w; p.dir = dir; this.walk.aim(p, w, dir); p.begin(Do.Door); p.left = 0.7; p.show('exit', true); q.have++; this.passing++; return;
    }
    if (this.feet.at(x, z, w.level) || this.occupied(x, z, 0.7) || this.dodge.inPath(x, z)) return;
    if (!anywhere && rng() < 0.7) dir = (this.host.cab.x - x) * a.fx + (this.host.cab.z - z) * a.fz > 0 ? 1 : -1; // most of them walk into view, not out of it
    const p = this.stroll(w, s, v, dir, x, z); if (!p) return; if (anywhere && this.photogenic && !p.led && rng() < 0.1) this.pause(p); q.have += 1 + p.led; this.passing += 1 + p.led;
  }

  /** Out of a wide door into the street, alone or with somebody. False when there is no room on the step. */
  pour(w: Way, door: number): boolean {
    if (this.room < -36) return false; const { rng } = this, area = this.road.net.areaOf(w.edge), dir: 1 | -1 = rng() < 0.5 ? 1 : -1, at = (off: number): { x: number; z: number; s: number; v: number; h: number } | null => { const s = door + off, a = w.at(s, 0, sp), v = Math.min(a.w - 0.1, w.porch.get(door) ?? 99), x = a.x + a.ux * v, z = a.z + a.uz * v; return s < w.s0 + 0.5 || s > w.s1 - 0.5 || this.feet.at(x, z, w.level) || this.occupied(x, z, 0.5) || this.dodge.inPath(x, z) ? null : { x, z, s, v, h: Math.atan2(-a.ux, a.uz) }; };
    let spot = null; for (let k = 0; k < 4 && !spot; k++) spot = at((rng() - 0.5) * (w.porch.has(door) ? 2.4 : 6)); if (!spot) return false; let first: Person | null = null;
    for (let k = rng() < 0.62 ? 2 : 1; k > 0; k--) {
      const q = first ? at(spot.s - door + (first.dir > 0 ? -0.7 : 0.7)) : spot; if (!q) break; const p = this.born(q.x, q.z, q.h, w.level, area); if (!p) break; p.way = w; p.s = q.s; p.v = q.v; p.dir = dir; p.pace = first ? first.pace : Math.min(p.pace, 1.45); p.late = false; if (first) { p.lead = first; p.beside = 0.62; p.rank = 1; first.led++; } else this.walk.aim(p, w, dir);
      p.begin(Do.Door); p.left = 0.5 + 0.3 * k; p.show('exit', true); this.passing++; first ??= p;
    }
    return true;
  }

  /** Someone on their way along a strip, perhaps with company. */
  private stroll(w: Way, s: number, v: number, dir: 1 | -1, x: number, z: number): Person | null {
    const { rng } = this, area = this.road.net.areaOf(w.edge), a = w.at(s, v, sp), h = Math.atan2(a.fx * dir, -a.fz * dir), ux = a.ux, uz = a.uz, fx = a.fx * dir, fz = a.fz * dir, room = a.w, p = this.born(x, z, h, w.level, area); if (!p) return null;
    const set = (q: Person, sv: number): void => { q.way = w; q.s = s; q.v = sv; q.dir = dir; q.vx = q.wx = fx * q.pace; q.vz = q.wz = fz * q.pace; q.speed = q.pace; q.begin(Do.Walk); this.dress(q); q.shown = 9; this.dress(q); }; this.walk.aim(p, w, dir);
    if (TRIPS.has(area) && this.trips && rng() < 0.012 && this.room > 12 && w.typ > 1.6 && !this.people.some((q) => q.live && q.school)) {
      // Two by two behind the teacher, and another grown-up at the end.
      p.pace = 1.02; p.late = p.drunk = false; p.school = true; for (let k = 1, n = 5 + 2 * Math.floor(2 * rng()); k <= n; k++) { const last = k === n, row = (k + 1) >> 1, beside = last ? 0 : k & 1 ? 0.34 : -0.34, sv = clamp(v + beside, 0, room), X = x + ux * (sv - v) - fx * 0.8 * row, Z = z + uz * (sv - v) - fz * 0.8 * row; if (this.feet.at(X, Z, w.level) || !this.feet.clear(x, z, X, Z, w.level)) continue; const q = this.born(X, Z, h, w.level, area); if (!q) break; q.lead = p; q.beside = beside; q.rank = row; q.school = true; q.underTen = !last; q.drunk = q.late = false; q.pace = p.pace; p.led++; set(q, sv); }
    } else if (rng() < this.demandAt(area).pairs * 0.55) {
      p.pace = Math.min(p.pace, 1.08 + 0.16 * rng()); p.late = false; const small = !p.drunk && rng() < this.demandAt(area).families, n = Math.min(this.room, rng() < 0.74 ? 1 : rng() < 0.75 ? 2 : 3), first = v + 0.62 <= room ? 1 : -1;
      for (let k = 1; k <= n; k++) { const beside = k === 3 ? 0 : (k === 1 ? first : -first) * 0.62, sv = clamp(v + beside, 0, room), side = Math.abs(sv - v) > 0.42, X = x + ux * (side ? sv - v : 0) - fx * (side ? 0 : 0.8 * k), Z = z + uz * (side ? sv - v : 0) - fz * (side ? 0 : 0.8 * k); if (this.feet.at(X, Z, w.level) || !this.feet.clear(x, z, X, Z, w.level)) continue; const q = this.born(X, Z, h, w.level, area); if (!q) break; q.lead = p; q.beside = beside; q.rank = k; q.drunk = p.drunk; if (k === 1 && small) { q.underTen = true; p.pace = Math.min(p.pace, 1.02); } q.pace = p.pace; q.late = false; p.led++; set(q, side ? sv : v); }
    }
    set(p, v); return p;
  }

  /** There are a dozen bodies and a dozen dyes to go round. Out of a few faces this takes the one least like the people standing nearby: twins side by side give the game away. */
  private unlike(x: number, z: number, first: number): number {
    const n = this.grid.near(x, z, 14, this.buf); let best = first, least = Infinity;
    for (let k = 0; k < 6 && least > 0; k++) { const look = k ? (Math.imul(first ^ (k * 0x9e3779b1), 0x5bd1e995) >>> 1) : first, m = streetLook(look); let same = 0; for (let i = 0; i < n; i++) { const q = this.people[this.buf[i]]; if (!q?.live || q.character) continue; const o = streetLook(q.look); if (o.body === m.body) same += (o.dye === m.dye ? 6 : 1) * ((q.x - x) ** 2 + (q.z - z) ** 2 < 16 ? 3 : 1); } if (same < least) { least = same; best = look; } }
    return best;
  }

  /** Makes a new person with a nature that suits the time and place. */
  born(x: number, z: number, h: number, level: Level, area: Area): Person | null {
    if (this.people.length >= 1020) return null; const { rng, host: { map } } = this, d = this.demandAt(area), p = new Person(this.next++, this.unlike(x, z, (rng() * 0x7fffffff) | 0));
    map.ground(x, z, level ? 1e3 : map.terrain(x, z), this.hit); p.x = x; p.z = z; p.y = p.ground = this.hit.y; p.heading = p.face = p.th = h; p.level = level; p.phase = rng() * 6.283;
    p.drunk = rng() < d.drunk; p.pace = p.drunk ? rng.range(0.75, 1.1) : clamp(around(rng, 1.32, 0.16), 0.8, 1.75) + (rng() < d.hurry * 0.7 ? 0.22 : 0); p.nerve = clamp(around(rng, 0.42, 0.2), 0, 1); p.temper = rng(); p.habit = 0.1 + 0.8 * rng(); p.brolly = rng(); p.dash = rng(); p.late = !p.drunk && rng() < 0.012 + 0.02 * d.hurry;
    this.people.push(p); this.byId.set(p.id, p); this.grid.add(this.people.length - 1, x, z); return p;
  }

  /** Takes someone out at the end of this tick. */
  drop(p: Person): void { if (!p.live) return; this.walk.leaveRoad(p); this.sites.free(p); this.walk.part(p); p.live = false; p.ride = null; this.gone++; }
  private sweepUp(): void { const { people } = this; for (let i = people.length - 1; i >= 0; i--) if (!people[i].live) { this.byId.delete(people[i].id); people[i] = people[people.length - 1]; people.pop(); } this.gone = 0; }

  /** Fills the streets at once. */
  private fill(): void {
    const { cab } = this.host; this.fresh = false; for (const p of this.people) if (p.job !== Job.Game) this.drop(p); this.sweepUp(); this.look(); this.areas.clear();
    this.pave.fill(cab.x + this.fx * 40, cab.z + this.fz * 40, 185); this.index(); this.survey(); for (let k = 0; k < 4 && !this.pave.done; k++) { this.pave.fill(cab.x + this.fx * 40, cab.z + this.fz * 40, 185); this.survey(); } /* ground laid before the doors of stations */ this.sites.tick(true); this.survey(); this.kerbside.reset();
    const near = (q: Plot): number => (q.x - cab.x) ** 2 + (q.z - cab.z) ** 2; for (const q of [...this.plots].sort((a, b) => near(a) - near(b))) for (let n = Math.floor(q.want + this.rng()), tries = 0; q.have < n && tries < n * 3; tries++) this.arrive(q, true);
  }

  // ---- What the game asks for ----

  reset(): void { this.minutes = this.host.clock.minutes; if (this.road) this.fill(); else this.fresh = true; }
  get(id: number): Person | undefined { return this.byId.get(id); }

  spawn(o: Parameters<PeopleSystem['spawn']>[0]): number {
    const { map, cab } = this.host, p = new Person(this.next++, (this.rng() * 0x7fffffff) | 0), here = map.arrived?.here(o.x, o.z, 1) ?? true; if (here) map.ground(o.x, o.z, cab.y, this.hit); else this.hit.y = cab.y; /* somebody at the other end of town, where no ground has arrived: whoever put them there puts them right (`setPed`) */
    p.x = p.tx = o.x; p.z = p.tz = o.z; p.y = p.ground = this.hit.y; p.level = here && this.hit.y - map.terrain(o.x, o.z) > 1.4 ? 1 : 0; p.heading = p.face = p.th = o.heading; p.anim = p.act = o.anim; p.character = o.character ?? ''; p.hailing = o.hailing ?? false; p.temper = 0.6; p.job = Job.Game; p.begin(Do.Stand);
    this.people.push(p); this.byId.set(p.id, p); return p.id;
  }

  set(id: number, o: Parameters<PeopleSystem['set']>[1]): void {
    const p = this.byId.get(id); if (!p) return;
    if (p.job !== Job.Game) { this.walk.leaveRoad(p); this.sites.free(p); this.walk.part(p); if (p.led) for (const q of this.people) if (q.lead === p) { q.lead = null; q.planned = false; } p.led = 0; p.ride = null; p.job = Job.Game; p.way = null; p.exit = null; p.tx = p.x; p.tz = p.z; p.th = p.face; p.act = p.anim === 'walk' || p.anim === 'run' ? 'idle' : p.anim; if (!p.scared) p.begin(Do.Stand); else { p.was = Do.Stand; p.bx = p.x; p.bz = p.z; p.bh = p.th; } }
    if (o.x !== undefined || o.z !== undefined) { p.x = p.tx = p.bx = o.x ?? p.x; p.z = p.tz = p.bz = o.z ?? p.z; this.host.map.ground(p.x, p.z, p.y, this.hit); p.y = p.ground = this.hit.y; p.vx = p.vz = p.wx = p.wz = 0; if (p.scared) { p.hailing = (p.flags & 1) !== 0; } p.begin(Do.Stand); }
    if (o.heading !== undefined) p.heading = p.face = p.th = p.bh = o.heading;
    if (o.anim !== undefined) { p.act = o.anim; if (!p.scared) p.show(o.anim, true); }
    if (o.hailing !== undefined) { if (p.scared) p.flags = (p.flags & 2) | (o.hailing ? 1 : 0); else p.hailing = o.hailing; }
  }

  remove(id: number): void { const p = this.byId.get(id); if (!p) return; if (p.led) for (const q of this.people) if (q.lead === p) { q.lead = null; q.planned = false; } this.drop(p); this.sweepUp(); }
}
