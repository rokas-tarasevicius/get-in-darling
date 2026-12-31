import { wrapAngle, type Vehicle, type VehicleKind } from '../../contracts';
import { clamp, pathPoint } from './geom';
import { BIG, PRIVILEGED, TWO_WHEELS, bodyOf, type Body, type Temper } from './kinds';
import type { Seg } from './net';
import type { Hop } from './rider';

/** A stop at the kerb: a bus stop, a fare, a delivery. */
export interface Halt { seg: Seg; /** Where the front bumper stops. */ s: number; /** Seconds to stay once stopped. */ stay: number; kind: 'bus' | 'pickup' | 'dropoff' | 'delivery' | 'think' | 'rank'; /** Person or bus stop it is for. */ ref: number; stopped: boolean; /** Seconds it has stood there. */ stood?: number; /** Seconds of shuffling about a few metres short of it. */ tried?: number }

/** Anything with a position and a speed that can be in the way: another vehicle or the player's cab. */
export interface Mover { x: number; z: number; heading: number; speed: number }

const pt = pathPoint();

/**
 * A vehicle and the state of mind of its driver. It is a real two-axle body: the front axle is steered along the line of the
 * lane and the back follows, so long vehicles swing and cut corners by themselves.
 */
export class Car implements Vehicle {
  x = 0; y = 0; z = 0; heading = 0; pitch = 0; speed = 0; steer = 0; length = 4; width = 1.8; colour = 0; variant = 0; braking = false; indicator: -1 | 0 | 1 | 2 = 0; siren = false; label = ''; edge = -1; lane = -1; occupied = false;

  readonly body: Body; readonly two: boolean; readonly big: boolean; /** May use bus lanes and taxi turns. */ readonly priv: boolean;
  /** Half length and half width. */ readonly hl: number; readonly hw: number; /** Front bumper ahead of the front axle. */ readonly nose: number;

  /** Front axle on the ground. */ fx = 0; fz = 0;
  /** What it is driving on now, then what comes next. */ plan: Seg[] = []; /** Front axle along `plan[0]`. */ s = 0; hint = 0; /** Metres right of the line now, and where it wants to be. */ lat = 0; aim = 0;
  /** Lanes to follow, `leg` being the last one in the plan. Two neighbours in a row mean a change of lane. */ route: number[] = []; leg = 0; goal = -1;
  /** A fixed way in directed edges, for buses and vehicles sent by the game. */ way: number[] | null = null;

  /** The last few lanes and links it came along, newest last, for finding the way back out. */ trail: Seg[] = []; /** Turning round in the road: the heading it wants, which way it is rolling, how often it has changed, and a pause for the driver to find the gear. */ about: { to: number; gear: 1 | -1; points: number; pause: number } | null = null; /** Reversing out along that line: where to rejoin the road. */ retreat: { seg: Seg; s: number } | null = null;
  /** The junction its back end is still leaving: the link, and metres from that link's start to the start of `plan[0]`. */ tail: Seg | null = null; tailAt = 0;

  acc = 0; /** Speed it would like to be doing here. */ cruise = 8; /** Never faster than this at `capAt` metres ahead. */ cap = 99; capAt = 0; /** Seconds to go on believing the last thing worth slowing for, so that nobody dithers. */ capFor = 0;
  lead: Mover | null = null; leadGap = Infinity; leadV = 0; leadCos = 1; /** Metres to the point it must stop at, or Infinity. */ stopGap = Infinity;
  /** Why it is not going faster, for people watching. */ why = 'go';
  /** Seconds stopped, seconds stopped without a good reason, seconds waiting to pull out. */ wait = 0; stuck = 0; plead = 0; /** Seconds of green light wasted because there was no room on the far side. */ denied = 0;
  /** The junction it has decided to go through, and when. */ pass: Seg | null = null; passTick = 0;
  /** Neighbouring lane it wants to be in, for how long, and why. */ want: Seg | null = null; wantFor = 0; wantWhy = '';
  halt: Halt | null = null; /** Seconds before it may look for another fare or stop. */ rest = 0;
  /** Getting round something: what, the line to hold, whether that is over the middle of the road, and for how long so far. */ passing: Mover | null = null; passAim = 0; passOver = false; passFor = 0; /** Seconds before trying again after giving up on it, and how often it has had to. */ passRest = 0; balks = 0;
  /** Seconds spent wanting to get round something with traffic coming the other way, and the driver this one is waving through. */ begging = 0; waves = 0; wavesFor = 0;
  /** Two-wheelers: the line through the traffic, and seconds to stick with it. */ line = 0; filterFor = 0; /** Seconds of keeping well over for someone, and to which side. */ shy2 = 0; shySide: -1 | 1 = -1; /** Seconds since an emergency vehicle was stuck right behind. */ shoved = 99; /** Seconds of creeping forward at somebody who will not get out of the road. */ edging = 0; /** Seconds of waiting for people on foot. Creeping an inch does not wipe it out, getting going does. */ held = 0;
  /** Metres still to reverse, and the pause before it. */ back = 0; backWait = 0; /** Seconds it will wait for the one behind to make room before giving up on that. */ backFor = 0; /** Seconds to hold afterwards so that someone else can go. */ backHold = 0; /** Seconds of pushing against something, and the side to lean to afterwards. */ jam = 0; dodge = 0; dodgeFor = 0; /** A rider walking the bike sideways out of the way: seconds left and direction. */ shuffle = 0; shuffleX = 0; shuffleZ = 0;
  /** Knocked about: velocity over the ground, spin, and seconds of shock left. */ kx = 0; kz = 0; spin = 0; shock = 0; sliding = false; /** Leaning over, radians, as `CabState.roll`, and the body rocking on its springs after a knock: how fast it rolls, how far it nods and how fast. */ roll = 0; rollV = 0; nod = 0; nodV = 0; /** Metres it stands above or below its lane: up on a kerb, or still where it slid to. */ lift = 0; /** On two wheels, getting out of the way. */ hop: Hop | null = null; /** Seconds of finding its way back to its lane, and how cross the driver is. */ astray = 0; temperUp = 0;
  /** Holding still for a moment after a manoeuvre. */ ponder = 0; /** Asked to go no faster than this for a moment, by a siren or a raised hand. */ slow = 99; slowFor = 0;
  /** Seconds before it may hoot again, seconds of patience used up, times it has hooted at this one, and how hard it just had to brake for somebody. */ hornRest = 0; fuse = 0; hoots = 0;
  /** Personal habit of position in the lane, and of stopping short of a line. */ habit = 0; shy = 0.5;
  /** Seconds it has existed; seconds since it was last in the player's sight. */ age = 0; unseen = 0;
  /** Set by the game: follow a fixed line at a fixed pace. `lead` is for being followed by the player: seconds of waiting it has left in it. */ script: { pace: number; done: boolean; lead?: number } | null = null; /** Where that line ends. */ end: { x: number; z: number } | null = null;
  /** Ticks since spawn, used to stagger thinking. */ phase = 0;
  /** Seconds left of having the mirrors in and squeezing past somebody. */ slim = 0;
  /** Seconds of standing nose to nose with somebody, near enough all the time. */ facing = 0; /** The same with the player, whatever either has been trying meanwhile. */ nosed = 0; /** Where it was when it last got anywhere, and for how many seconds it has not since. */ ax = 0; az = 0; stall = 0; /** Whom they have agreed to get past whatever it takes. */ readonly truce = new Set<number>();
  /** Seconds left of leaving the player room to sort themselves out, and where the cab was when it began. */ room = 0; roomX = NaN; roomZ = NaN; /** Seconds left of holding back to let the cab in, and the last time it did (see `cabAsks`). */ lets = 0; let = 0;
  /** Seconds left of getting a move on because the player is right behind. */ urged = 0; /** Seconds left of driving like somebody with a taxi in the mirror: a few miles an hour over the limit. */ chased = 0; /** Seconds of being held by a wall or a post, off its line. Past a few of them it stops caring and scrapes by. */ snag = 0; /** Put there for the player to find, such as a cab on a rank. */ staged = false; /** Free slots for the bus, cab and emergency logic. */ busRoute = -1; busStop = 0; trip = 0; urge = 0; bully = 0; /** Who it has promised to let through, and for how many more seconds it means it. */ favour = 0; favourFor = 0; /** Who it is letting go first out of kindness, who it is giving way to, and who it is up against. */ gives = 0; yieldsTo = 0; blockedBy = 0; against: Mover | null = null;

  constructor(readonly id: number, readonly kind: VehicleKind, variant: number, readonly temper: Temper) {
    this.variant = variant; this.body = bodyOf(kind, variant); this.length = this.body.length; this.width = this.body.width; this.hl = this.length / 2; this.hw = this.width / 2;
    this.nose = this.hl - this.body.axle; this.two = TWO_WHEELS.has(kind); this.big = BIG.has(kind); this.priv = PRIVILEGED.has(kind);
  }

  /** Puts it on its first lane with the front axle at `s`, `lat` metres right of the line. */
  place(seg: Seg, s: number, lat: number, speed: number): void {
    this.plan = [seg]; this.s = s; this.hint = 0; this.lat = this.aim = lat; this.speed = speed;
    const p = seg.path.at(s, pt), h = p.h; this.hint = p.i;
    // Set the back axle on the line too, so it does not start with a twitch.
    const back = seg.path.at(s - this.body.wheelbase, { x: 0, y: 0, z: 0, h: 0, i: 0 });
    this.fx = p.x + Math.cos(h) * lat; this.fz = p.z + Math.sin(h) * lat;
    this.heading = s >= this.body.wheelbase ? Math.atan2(p.x - back.x, back.z - p.z) : h; this.steer = 0; this.y = p.y;
    this.pitch = Math.atan2(p.y - back.y, this.body.wheelbase); this.settle();
  }

  /** Middle of the body from the front axle and heading. */
  settle(): void {
    const a = this.body.axle; this.x = this.fx - Math.sin(this.heading) * a; this.z = this.fz + Math.cos(this.heading) * a;
    const seg = this.plan[0]; if (seg) { this.edge = seg.edge; this.lane = seg.lane ? seg.id : -1; }
  }

  /** Point `d` metres past the front axle along the plan, straight on beyond its end. Heading of travel in `h`. */
  point(d: number): typeof pt {
    let at = this.s + d, i = 0;
    while (i < this.plan.length - 1 && at > this.plan[i].len) { at -= this.plan[i].len; i++; }
    return this.plan[i].path.at(at, pt, i ? 0 : this.hint);
  }

  /** Metres over which a sideways error is taken out. */
  get soft(): number { return 1.4 + 0.5 * Math.abs(this.speed); }

  /** Turns the front wheels to follow the line `lat` metres right of the lane: along its direction here, plus a correction for being off it. A bus takes a second to wind on full lock, so its driver begins that much sooner. */
  private wheel(dt: number, lat: number, v: number): void {
    const on = 0.35 + (this.big ? 0.22 : 0.1) * v, p = this.point(on - 0.9), px = p.x, pz = p.z, q = this.point(on + 0.9 + this.early), off = Math.abs(this.lat - lat), most = v < 3.2 ? Math.min(1.25, 0.62 + Math.max(0, off - 1) * 0.3) : v < 6 ? 0.36 : 0.2;
    const want = wrapAngle(Math.atan2(q.x - px, pz - q.z) - clamp(Math.atan((this.lat - lat) / this.soft), -most, most) - this.heading);
    // Tyres and nerves: no more than about 0.35 g sideways.
    const lock = v > 2 ? Math.min(this.body.lock, Math.asin(Math.min(0.98, (3.4 * this.body.wheelbase) / (v * v)))) : this.body.lock;
    const rate = (this.big ? 0.9 : this.two ? 2.6 : 1.5) * dt;
    this.steer = clamp(this.steer + clamp(clamp(want, -lock, lock) - this.steer, -rate, rate), -this.body.lock, this.body.lock);
  }

  /** Where the front axle and the nose would point after rolling forward for `dt`. Nothing moves until `commit`, so the way can be checked first. */
  nfx = 0; nfz = 0; nh = 0;
  propose(dt: number): void {
    const v = this.speed; this.wheel(dt, this.aim, v);
    const a = this.heading + this.steer, ds = v * dt;
    this.nfx = this.fx + Math.sin(a) * ds; this.nfz = this.fz - Math.cos(a) * ds; this.nh = wrapAngle(this.heading + (Math.sin(this.steer) * ds) / this.body.wheelbase);
  }
  /** Where it would be `d` metres on with the wheels held as they are. */
  peek(d: number): void { const a = this.heading + this.steer; this.nfx = this.fx + Math.sin(a) * d; this.nfz = this.fz - Math.cos(a) * d; this.nh = wrapAngle(this.heading + (Math.sin(this.steer) * d) / this.body.wheelbase); }
  commit(dt: number): void { this.fx = this.nfx; this.fz = this.nfz; this.heading = this.nh; this.locate(this.speed * dt); this.settle(); }

  /** The same for rolling backwards at `v` (negative), with the back axle steered along the line behind. */
  proposeBack(dt: number, v: number): void {
    const wb = this.body.wheelbase, rx = this.fx - Math.sin(this.heading) * wb, rz = this.fz + Math.cos(this.heading) * wb, look = 3 + wb * 0.5;
    const p = this.plan[0].path.at(this.s - wb - look, pt), tx = p.x + Math.cos(p.h) * this.aim, tz = p.z + Math.sin(p.h) * this.aim;
    const off = wrapAngle(Math.atan2(tx - rx, rz - tz) - this.heading - Math.PI);
    const want = clamp(-Math.atan((2 * wb * Math.sin(off)) / look), -this.body.lock * 0.7, this.body.lock * 0.7), rate = 1.2 * dt;
    this.steer += clamp(want - this.steer, -rate, rate);
    const ds = v * dt, a = this.heading + this.steer;
    this.nfx = this.fx + Math.sin(a) * ds; this.nfz = this.fz - Math.cos(a) * ds; this.nh = wrapAngle(this.heading + (Math.sin(this.steer) * ds) / wb);
  }
  commitBack(): void {
    const p = this.plan[0].path, x = this.fx, z = this.fz; this.fx = this.nfx; this.fz = this.nfz; this.heading = this.nh;
    this.s = p.project(this.fx, this.fz, this.s, 1, 0.5, this.hint); this.hint = p.seg(this.s, this.hint); this.lat = p.lateral(this.fx, this.fz, this.s, this.hint); this.stand(Math.hypot(this.fx - x, this.fz - z)); this.settle();
  }

  /** Works out how far along the plan the front axle is, moving on to the next piece at the end of this one. */
  locate(ds: number): void {
    let seg = this.plan[0], p = seg.path;
    this.s = p.project(this.fx, this.fz, this.s, 0.4, Math.max(1, ds * 2 + 0.6), this.hint);
    while (this.s >= p.len - 1e-6 && this.plan.length > 1) {
      const n = p.n - 1; if ((this.fx - p.x[n]) * p.dx[n - 1] + (this.fz - p.z[n]) * p.dz[n - 1] < 0) break;
      const gone = this.plan.shift()!; this.trail.push(gone); if (this.trail.length > 4) this.trail.shift(); if (gone.link) { this.tail = gone; this.tailAt = gone.len; } else this.tailAt += gone.len;
      seg = this.plan[0]; p = seg.path; this.hint = 0; this.s = p.project(this.fx, this.fz, 0, 0, 3);
    }
    if (this.tail && this.tailAt + this.s + this.nose - this.length > this.tail.len + 0.3) this.tail = null;
    this.hint = p.seg(this.s, this.hint); this.lat = p.lateral(this.fx, this.fz, this.s, this.hint);
    this.stand(ds);
  }

  /** Knocked so far off its lane that the lane does not know how high the ground is there. */
  get offLane(): boolean { return this.lift !== 0 && Math.abs(this.lat) > 1.5; }
  /** The height of the road where it is on its lane. */
  laneY(): number { const p = this.plan[0].path, i = this.hint, l = p.s[i + 1] - p.s[i], f = clamp((this.s - p.s[i]) / l, 0, 1); return p.y[i] + (p.y[i + 1] - p.y[i]) * f - Math.sin(this.pitch) * this.body.axle; }
  /** Height and slope after rolling `ds` metres. What is left of having stood higher or lower than the lane goes within a few metres, once it is back on it. */
  private stand(ds: number): void {
    const p = this.plan[0].path, i = this.hint, l = p.s[i + 1] - p.s[i], f = clamp((this.s - p.s[i]) / l, 0, 1), y = p.y[i] + (p.y[i + 1] - p.y[i]) * f;
    const slope = Math.atan2(p.y[i + 1] - p.y[i], l); this.pitch += (slope - this.pitch) * Math.min(1, Math.abs(ds) / this.body.wheelbase);
    if (this.offLane) return; // `Shunt.ground` sees to it
    this.lift = Math.abs(this.lift) < 0.002 ? 0 : this.lift * Math.exp(-Math.abs(ds) / 1.2); this.y = y - Math.sin(this.pitch) * this.body.axle + this.lift;
  }

  /** How many metres sooner than usual to begin the corner ahead. */ early = 0;
  /**
   * Some corners are drawn tighter than the wheels will turn. Followed to the letter they send the car wide by metres, so the driver begins sooner,
   * about half way to the line that would cut the corner as far as it would otherwise run wide.
   */
  foresee(): void {
    if (this.two) return; let h = this.point(-1).h, all = 0, from = NaN, to = 0;
    for (let d = 0; d <= 9; d++) { const n = this.point(d).h, by = wrapAngle(n - h); h = n; if (Math.abs(by) < 0.04) { if (from === from && d - to > 3) break; continue; } if (all && Math.sign(by) !== Math.sign(all)) break; all += by; if (from !== from) from = d - 1; to = d; }
    const turn = Math.min(2.2, Math.abs(all)); if (turn < 0.5) { this.early = 0; return; }
    const least = this.body.wheelbase / Math.sin(this.body.lock), drawn = (to - from - 1) / turn; this.early = clamp((least - drawn) * Math.tan(turn / 2) - 1.8, 0, 5);
  }

  /** Metres from the front bumper to the end of `plan[j]`. */
  toEnd(j: number): number { let d = -this.s - this.nose; for (let i = 0; i <= j; i++) d += this.plan[i].len; return d; }

  /** For the viewer: the line it means to drive, as x,z pairs. */
  ahead(): number[] { const out: number[] = []; for (let d = 0; d < 60; d += 2) { const p = this.point(d); out.push(p.x + Math.cos(p.h) * this.aim, p.z + Math.sin(p.h) * this.aim); } return out; }
}
