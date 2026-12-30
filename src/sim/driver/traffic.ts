import { forwardX, forwardZ, type CabState, type SimWorld, type Vehicle, type VehicleKind } from '../../contracts';
import { NO_SHIFT, shiftAt, slopeAt, type Shift } from './control';
import { CAB } from '../vehicle/spec';
import { HALF, MID, NOSE, STEP, TAIL, kerbed, nearby, newRoom, roomAt, type Path, type Room } from './path';
import type { Leg, Survey } from './road';
import type { Style } from './speed';

/** Something on or near the path, measured along it: `s0` to `s1` is its back to its front as we meet it, `left` to `right` its width. */
export interface Thing { id: number; kind: VehicleKind | 'ped'; s0: number; s1: number; left: number; right: number; /** Speed along the path, against it if negative, and across it to the right. */ v: number; across: number; of: Vehicle | null }
const isRider = (k: Thing['kind']): boolean => k === 'cycle' || k === 'ebike' || k === 'moped';
/** Seconds to cover `d` metres from speed `v`, picking up at `a` to no more than `top`. */
export const timeTo = (d: number, v: number, a: number, top: number): number => { if (d <= 0) return 0; const u = Math.max(top, v), t = (u - v) / a, far = v * t + 0.5 * a * t * t; return d <= far ? (Math.sqrt(v * v + 2 * a * d) - v) / a : t + (d - far) / u; };

/** Whether something sits in the strip of road we would drive on if nobody were in the way. */
const inLane = (t: Thing): boolean => t.right > -HALF - 0.25 && t.left < HALF + 0.25;
/** Room to leave beside things when passing, best first. */
const BERTH = [0.95, 0.6, 0.35], CLOSE_SHAVE = [0.7, 0.5, 0.35], SIDES = [1, -1] as const;
/** Riders wobble, so they count as this much wider each side. With the room above that is 1.2 to 1.8 m, which is what the Highway Code asks for. */
const BUBBLE = 0.85;
const AHEAD = 140;
/** How many places ahead to try the cab's outline at. */
const SPOTS = 50;
/** Somewhere near the closest point of a path, to within 5 m. */
const roughly = (l: Path, x: number, z: number, from: number, to: number): number => { let best = from, d = Infinity; for (let i = from; i <= to; i += 10) { const dx = l.x[i] - x, dz = l.z[i] - z, q = dx * dx + dz * dz; if (q < d) { d = q; best = i; } } return best; };
/** What the driver sees of the traffic, and how to get round whatever is in the way. */
export class Traffic {
  /** The nearest thing we would run into, or null. */ lead: Thing | null = null; /** How far the back axle may go before something crosses in front, and what. */ halt = Infinity; haltWhy = '';
  /** Where to be across the road. */ shift: Shift = NO_SHIFT; /** Speed that suits the room there is, while passing. */ cap = Infinity; passing = false; /** The leader is not just queueing, so leave room to pull out round it, and where along the path that obstruction ends. */ stuckBehind = false; blocked = 0; /** We cannot pass because there is no room to swing out, rather than because someone is coming. */ cramped = false; /** On a path shaped to just clear whatever is standing about, so do not shy away from it. */ squeezing = false;
  private readonly pool: Thing[] = []; private n = 0; private leadId = 0; private slowFor = 0; private side: 1 | -1 = 1; private pedWait = 0; private until = 0; /** Who we pulled out to pass, and for how long we have not been gaining on them. */ private readonly group = new Set<number>(); private vain = 0; private looks = 0; /** Be back in our own lane by here. */ private last = Infinity; private readonly room: Room = newRoom(); private readonly spots = new Float64Array(SPOTS * 4);
  constructor(private readonly world: SimWorld, private readonly style: Style, private readonly overtake: boolean) {}
  reset(): void { this.lead = null; this.halt = Infinity; this.haltWhy = ''; this.shift = NO_SHIFT; this.cap = Infinity; this.passing = this.stuckBehind = false; this.leadId = 0; this.slowFor = 0; this.n = 0; }

  /** Whether nobody moving will come within `r` metres of a point in the next few seconds: for turning in the road and backing up. */
  quiet(x: number, y: number, z: number, r: number, seconds: number): boolean {
    for (const o of this.world.vehicles) {
      if (o.speed < 0.8 || Math.abs(o.y - y) > 3) continue; const dx = o.x - x, dz = o.z - z, far = r + o.length / 2 + o.speed * seconds; if (dx > far || dx < -far || dz > far || dz < -far) continue;
      const vx = forwardX(o.heading) * o.speed, vz = forwardZ(o.heading) * o.speed, t = Math.max(0, Math.min(seconds, -(dx * vx + dz * vz) / (o.speed * o.speed))); if (Math.hypot(dx + vx * t, dz + vz * t) < r + o.length / 2) return false;
    }
    return true;
  }

  /** Whether a cab standing at this pose, by its middle, would be in somebody's space who is not moving. */
  taken(x: number, z: number, heading: number, y: number): boolean {
    const sh = Math.sin(heading), ch = Math.cos(heading); for (const o of this.world.vehicles) if (o.speed < 0.3 && Math.abs(o.x - x) < 14 && Math.abs(o.z - z) < 14 && Math.abs(o.y - y) < 2.5 && boxesTouch(x, z, sh, -ch, CAB.length / 2 + 0.8, HALF + 0.05, o.x, o.z, forwardX(o.heading), forwardZ(o.heading), o.length / 2, o.width / 2)) return true; return false;
  }

  private thing(): Thing { let t = this.pool[this.n]; if (!t) this.pool.push((t = { id: 0, kind: 'car', s0: 0, s1: 0, left: 0, right: 0, v: 0, across: 0, of: null })); this.n++; return t; }

  /** Takes in everyone nearby. `s` and `v` are ours, `plan` the speed we would like, `accel` how hard we would pull away, `dt` the time since the last look. */
  look(leg: Leg, s: number, v: number, plan: number, accel: number, dt: number): void {
    this.home = leg.stop ? leg.end : Infinity; const { world, style } = this, { path } = leg, { cab } = world, i0 = Math.max(0, Math.floor((s - 30) / STEP)), i1 = Math.min(path.n - 1, Math.ceil((s + AHEAD) / STEP)), brake = Math.max(2, style.brake); this.n = 0; this.halt = Infinity; this.haltWhy = '';
    for (const o of world.vehicles) {
      const dx = o.x - cab.x, dz = o.z - cab.z; if (dx > AHEAD || dx < -AHEAD || dz > AHEAD || dz < -AHEAD || Math.abs(o.y - cab.y) > 9) continue;
      const close = nearby(path, o.x, o.z, i0, i1, 11), i = close < 0 ? roughly(path, o.x, o.z, i0, i1) : close; if (Math.abs(o.y - path.y[i]) > 3) continue;
      const tx = Math.sin(path.h[i]), tz = -Math.cos(path.h[i]), ex = o.x - path.x[i], ez = o.z - path.z[i], lat = ex * -tz + ez * tx, fx = forwardX(o.heading), fz = forwardZ(o.heading), c = fx * tx + fz * tz, q = fx * -tz + fz * tx, l = o.length / 2, w = o.width / 2;
      if (o.speed > 0.8 && Math.abs(q) > 0.3 && dx * dx + dz * dz < 3600) this.crossing(path, s, v, accel * 0.85, o.x, o.z, fx, fz, o.speed, l, w, brake);
      if (close < 0 || Math.abs(lat) > 11) continue; let half = Math.abs(q) * l + Math.abs(c) * w; const t = this.thing(), along = Math.abs(c) * l + Math.abs(q) * w, at = i * STEP + ex * tx + ez * tz; t.of = o; t.id = o.id; t.kind = o.kind; t.s0 = at - along; t.s1 = at + along; if (c > 0 && isRider(o.kind)) half += BUBBLE; t.left = lat - half; t.right = lat + half; t.v = o.speed * c; t.across = o.speed * q;
    }
    this.feel(path, s, v); this.looks++; this.people(path, s, v, i0, i1, dt); this.findLead(s, v, plan, dt); if (this.overtake) this.getPast(leg, s, v, plan, dt); this.brush(path, s, v, brake);
  }

  /** Feels ahead with the cab's own outline, a few metres along the path, for anything it would really touch. Measuring along the path is not good enough close up in a tight turn. */
  private feel(path: Path, s: number, v: number): void {
    const { cab, vehicles } = this.world, { spots } = this, far = Math.min(7 + v * 1.2, 0.8 * SPOTS), ux = Math.sin(cab.heading), uz = -Math.cos(cab.heading); let n = 0;
    for (const o of vehicles) {
      const dx = o.x - cab.x, dz = o.z - cab.z, near = far + 3 + o.length / 2; if (dx > near || dx < -near || dz > near || dz < -near || Math.abs(o.y - cab.y) > 2.5 || (o.speed > 0.5 && dx * ux + dz * uz < -1)) continue; const fx = forwardX(o.heading), fz = forwardZ(o.heading); // whoever comes up behind us has to look out for us
      if (clipsFront(cab, o)) { this.halt = s; this.haltWhy = 'something in the way'; break; }
      if (!n) for (let d = 0.6; d < far; d += 0.8, n++) { // where the cab will be, worked out once for everyone
        const q = s + d, i = Math.min(path.n - 1, Math.round(q / STEP)), e = shiftAt(this.shift, q), h0 = path.h[i], h = h0 + Math.atan(slopeAt(this.shift, q)), sh = Math.sin(h), ch = Math.cos(h), on = MID + Math.max(0, q - (path.n - 1) * STEP), k = n * 4;
        spots[k] = path.x[i] + Math.cos(h0) * e + sh * on; spots[k + 1] = path.z[i] + Math.sin(h0) * e - ch * on; spots[k + 2] = sh; spots[k + 3] = -ch;
      }
      for (let j = 0; j < n; j++) {
        const k = j * 4, d = 0.6 + j * 0.8, t = d / Math.max(2, v); if (!boxesTouch(spots[k], spots[k + 1], spots[k + 2], spots[k + 3], CAB.length / 2 + 0.1, HALF + 0.06, o.x + fx * o.speed * t, o.z + fz * o.speed * t, fx, fz, o.length / 2, o.width / 2)) continue;
        if (s + d - 1.1 < this.halt) { this.halt = Math.max(s, s + d - 1.1); this.haltWhy = 'something in the way'; } break;
      }
    }
  }

  /** The path itself keeps clear of parked cars and walls, but out of our lane we are not on the path: stop short of anything solid there. */
  private brush(path: Path, s: number, v: number, brake: number): void {
    const far = s + 7 + v + (v * v) / (2 * brake); for (let q = s + 1; q < far; q += 1.5) {
      const e = shiftAt(this.shift, q); if (Math.abs(e) < 0.3) continue; const i = Math.min(path.n - 1, Math.round(q / STEP)), h = path.h[i];
      if (roomAt(this.world.map, path.x[i] + Math.cos(h) * e, path.y[i], path.z[i] + Math.sin(h) * e, h + Math.atan(slopeAt(this.shift, q)), this.room, 'solids').solid > 0.03) continue; if (q - 2 < this.halt) { this.halt = Math.max(s, q - 2); this.haltWhy = 'something in the way'; } return;
    }
  }

  /** Whether the cab, with its back axle at point `i` of the path, would be within `w` of the line somebody is driving along. */
  private inStrip(path: Path, i: number, x: number, z: number, fx: number, fz: number, w: number): boolean {
    const sh = Math.sin(path.h[i]), ch = -Math.cos(path.h[i]), dx = path.x[i] + sh * MID - x, dz = path.z[i] + ch * MID - z;
    return Math.abs(dx * fz - dz * fx) < w + HALF * Math.abs(sh * fx + ch * fz) + (CAB.length / 2) * Math.abs(sh * fz - ch * fx);
  }
  /** Someone driving across our path. They get the benefit of the doubt while they could still stop comfortably. */
  private crossing(path: Path, s: number, v: number, pull: number, x: number, z: number, fx: number, fz: number, speed: number, l: number, w: number, brake: number): void {
    const here = Math.floor(s / STEP), from = Math.max(0, Math.floor((s + NOSE - 1) / STEP)), to = Math.min(path.n - 1, Math.ceil((s + NOSE + 12 + v * 2 + (v * v) / brake) / STEP)); let j = -1, best = 1.2;
    for (let i = from; i <= to; i += 2) { const dx = path.x[i] - x, dz = path.z[i] - z; if (dx * fx + dz * fz < -1) continue; const off = Math.abs(dx * fz - dz * fx); if (off < best) { best = off; j = i; } } if (j < 0) return;
    if (Math.abs(fx * Math.sin(path.h[j]) - fz * Math.cos(path.h[j])) > 0.92) return; // nearly along our path: a leader or someone coming the other way
    // Where the first corner of ours gets in their way, and where the last one leaves it: a long way apart when we cross at a slant.
    let a = Math.max(0, j - Math.round(MID / STEP)), b = a; while (a > here && this.inStrip(path, a - 1, x, z, fx, fz, w + 0.35)) a--; while (b < path.n - 1 && this.inStrip(path, b + 1, x, z, fx, fz, w + 0.35)) b++;
    if (s + (v * v) / (2 * Math.max(5, brake)) > a * STEP - 0.1) return; // too late to stop short of them: stopping now would leave us in their way
    const da = (path.x[a] - x) * fx + (path.z[a] - z) * fz, db = (path.x[b] - x) * fx + (path.z[b] - z) * fz, reach = Math.min(da, db) - l - 1.5; if (reach > 0 && (speed * speed) / (2 * reach) < 3) return;
    const in1 = Math.max(0, reach) / speed, out1 = (Math.max(da, db) + l + 1.5) / speed, in0 = timeTo(a * STEP - s, v, pull, 7), out0 = timeTo(b * STEP - s, v, pull, 7);
    if (in1 < out0 + 0.25 && out1 > in0 - 0.25 && a * STEP - 0.4 < this.halt) { this.halt = Math.max(s, a * STEP - 0.4); this.haltWhy = 'someone crossing in front'; }
  }

  /** People in the road, or about to be. */
  private people(path: Path, s: number, v: number, i0: number, i1: number, dt: number): void {
    const { world } = this, { cab } = world; let any = false;
    for (const p of world.peds) {
      const dx = p.x - cab.x, dz = p.z - cab.z; if (dx > 50 || dx < -50 || dz > 50 || dz < -50 || Math.abs(p.y - cab.y) > 5) continue;
      const i = nearby(path, p.x, p.z, i0, Math.min(i1, i0 + 170), 7); if (i < 0) continue; const tx = Math.sin(path.h[i]), tz = -Math.cos(path.h[i]), ex = p.x - path.x[i], ez = p.z - path.z[i], lat = ex * -tz + ez * tx, at = i * STEP + ex * tx + ez * tz; if (Math.abs(lat) > 7 || at < s + NOSE - 0.5 || at > s + 45 || Math.abs(p.y - path.y[i]) > 2.5) continue;
      const walk = p.speed * (forwardX(p.heading) * -tz + forwardZ(p.heading) * tx), soon = Math.min(3, (at - s - NOSE) / Math.max(2.5, v)), e = shiftAt(this.shift, at), up = kerbed(world.map.ground(p.x, p.z, p.y, HIT).surface), wide = HALF + (up ? 0.1 : 0.6);
      const a = Math.min(lat, lat + walk * (up ? Math.min(1.2, soon) : soon)), b = Math.max(lat, lat + walk * (up ? Math.min(1.2, soon) : soon)); if (up && Math.abs(walk) < 0.3) continue;
      if (!up && Math.abs(walk) < 0.3 && Math.min(Math.abs(lat), Math.abs(lat - e)) < HALF + 1.2) { const t = this.thing(); t.of = null; t.id = -p.id; t.kind = 'ped'; t.s0 = at - 0.7; t.s1 = at + 0.4; t.left = lat - 0.9; t.right = lat + 0.9; t.v = t.across = 0; continue; } // standing there: something to go round
      if (b > e - wide && a < e + wide) { any = true; if (this.pedWait < 10 && at - NOSE - 1.4 < this.halt) { this.halt = Math.max(s, at - NOSE - 1.4); this.haltWhy = 'someone in the road'; } }
    }
    this.pedWait = any && v < 0.4 ? this.pedWait + dt : any ? this.pedWait : 0;
  }

  private findLead(s: number, v: number, plan: number, dt: number): void {
    let lead: Thing | null = null; const nose = s + NOSE;
    for (let k = 0; k < this.n; k++) {
      const t = this.pool[k]; if (t.s1 < nose || t.s0 < s - TAIL || t.s0 > this.home + NOSE - 0.2) continue; const e = shiftAt(this.shift, Math.max(s, t.s0 - 0.5)), // something beside us only counts if it is really in our way
        m = t.s0 < nose - 0.4 ? 0.02 : t.v > 1 ? 0.35 : this.squeezing ? 0.03 : 0.18, drift = t.v > 1 ? Math.max(-1.2, Math.min(1.2, t.across)) : 0;
      if (Math.max(t.right, t.right + drift) < e - HALF - m || Math.min(t.left, t.left + drift) > e + HALF + m) continue;
      if (t.v < -0.5) { const meet = s + (v * (t.s0 - nose)) / Math.max(1, v - t.v) - 2; if (t.right > e - HALF - 0.05 && t.left < e + HALF + 0.05 && t.s0 - nose < 45 && meet < this.halt) { this.halt = Math.max(s, meet); this.haltWhy = 'someone coming the other way'; } continue; }
      if (!lead || t.s0 < lead.s0) lead = t;
    }
    this.full = false; if (this.line < Infinity) for (let k = 0; k < this.n; k++) { const t = this.pool[k]; if (t.v > -0.5 && t.v < 1.5 && t.s0 > this.line + NOSE + 2 && t.s0 < this.out + 9 && inLane(t)) this.full = true; }
    this.lead = lead; if (lead && lead.id === this.leadId && lead.v < Math.max(1, Math.min(plan * 0.6, plan - 2))) this.slowFor += dt; else this.slowFor = 0; this.leadId = lead?.id ?? 0;
  }

  /** Set by the driver before each look: the next stop line (back axle position), and for how many seconds its light has been green, or -1 if it has none. */
  line = Infinity; green = -1; /** The next junction of any kind: traffic may be standing back to keep it clear. */ near = Infinity; /** Where we are going to stop for good. What is beyond that is none of our business. */ private home = Infinity; /** Where the tail is clear of whatever is beyond that line, and whether the road after it is full, so nobody should be going. */ out = Infinity; full = false; road: Survey | null = null;

  /** Whether we may use the other side of the road to get past, and for how long the queue has not moved an inch on green. */ private across = true; private dozed = 0;
  private getPast(leg: Leg, s: number, v: number, plan: number, dt: number): void {
    const { pool, style, lead, group } = this, off = shiftAt(this.shift, s), busy = s < this.shift.s1 && Math.abs(this.shift.to - this.shift.from) > 0.05;
    if (this.passing) { // keep going until everyone we went out for is behind us
      let last = -Infinity, need = 0, level = Infinity; this.last = this.home - 3;
      for (let k = 0; k < this.n; k++) {
        const t = pool[k]; if (t.v < -0.5 || t.s1 < s - TAIL - 0.8 - Math.max(0, t.v) * 0.5 || !inLane(t)) continue; const ahead = t.s0 - s - NOSE, wide = this.side > 0 ? t.right + 0.45 + HALF : t.left - 0.45 - HALF;
        // Anyone else further on has to be worth passing too: standing, close, and with room to get by. If not, we go back in behind them.
        if (ahead > 0.5 && !group.has(t.id)) { if (t.v > 1 || t.s0 > Math.max(this.until, s + NOSE) + 13 || busy || !(this.fits(leg, s, v, this.side > 0 ? Math.max(wide, this.shift.to) : Math.min(wide, this.shift.to), t.s1, plan) > 0)) continue; group.add(t.id); }
        last = Math.max(last, t.s1); need = this.side > 0 ? Math.max(need, wide) : Math.min(need, wide); if (t.v > v - 0.8 && t.v > 1) level = Math.min(level, t.v);
      }
      this.vain = level < Infinity ? this.vain + dt : 0; if (this.vain > 1.5) { group.clear(); this.cap = Math.max(1, level - 2); } // they have got going: let them
      this.until = last;
      if (last === -Infinity) { this.passing = false; this.cap = Infinity; this.shift = { from: off, to: 0, s0: s, s1: s + Math.max(8, 1.9 * v) }; }
      else if (!busy && this.side * (need - this.shift.to) > 0.1) { const run = this.fits(leg, s, v, need, last, plan); if (run > 0) this.shift = { from: off, to: need, s0: s, s1: s + run }; }
      return;
    }
    const cramped = this.cramped; this.stuckBehind = this.cramped = false; if (busy || !lead || lead.v > Math.min(plan * 0.6, plan - 2)) return;
    // Everything in our way that is too close together to pull in between.
    let end = lead.s1, right = lead.right, left = lead.left, still = lead.v < 0.5, count = 1, grew = true;
    while (grew) { grew = false; for (let k = 0; k < this.n; k++) { const t = pool[k]; if (t.v < -0.5 || t.s1 <= end || t.s0 > end + 13 || !inLane(t)) continue; end = t.s1; right = Math.max(right, t.right); left = Math.min(left, t.left); still &&= t.v < 0.5; count++; grew = true; } }
    // Traffic waiting its turn is not an obstruction: at a line, coming up to a light that is not green, or three or more nose to tail. A bus at a stop, a delivery, a cyclist or a crawler is.
    const lit = this.green >= 0, room = this.line + NOSE + 0.5 - end, rider = isRider(lead.kind), stays = still && (lead.kind === 'ped' || this.parked(lead)), queue = room < 16 || (!rider && this.near + NOSE - end < 16) || (!rider && lit && this.green < 5 && room < 80) || (!rider && !stays && count > 2), asleep = still && lit && this.green >= 5 && room < 16 && !this.full;
    this.dozed = asleep ? this.dozed + dt : still ? this.dozed : 0;
    const patience = (queue ? (asleep ? 9 : this.full ? 40 : 14) : still ? (lead.kind === 'bus' ? 1.6 : stays ? 0.8 : 8) : rider ? 0.8 : 4) * (1.6 - style.hurry); this.stuckBehind = still && !queue; this.blocked = end;
    if (this.slowFor < patience || (queue && lit && this.green < 5) || lead.s0 - s - NOSE > Math.max(14, 3.2 * v + 6) || this.looks % 4) { if (this.looks % 4) this.cramped = cramped; return; }
    this.across = !queue || (asleep && count < 2) || this.dozed > 14; // past a queue on the wrong side of the road, and there is nowhere to go when somebody comes the other way
    this.last = Math.min(this.home - 3, asleep ? Infinity : (rider ? this.line : Math.min(this.line, this.near)) + 4); // back in our lane before a junction, and before we pull in
    this.cramped = this.across; // unless it turns out to be a matter of waiting
    for (const side of SIDES) for (const gap of style.hurry > 0.7 ? CLOSE_SHAVE : BERTH) {
      const to = side > 0 ? right + gap + HALF : left - gap - HALF; if (side < 0 && to < -2.4) continue; this.side = side; const run = this.fits(leg, s, v, to, end, plan); if (run <= 0) continue;
      this.shift = { from: off, to, s0: s, s1: s + run }; this.passing = true; this.until = end; this.vain = 0; group.clear(); for (let k = 0; k < this.n; k++) if (pool[k].s1 <= end + 0.01 && pool[k].s1 > s && inLane(pool[k])) group.add(pool[k].id); this.cramped = false; this.cap = 3.2 + 9 * Math.max(0, gap - 0.3) * (0.7 + 0.6 * style.hurry); return;
    }
  }

  /** Whether something standing in the road looks as if it means to stay: hazard lights on, or in at the kerb. */
  private parked(t: Thing): boolean {
    const o = t.of; if (!o || o.indicator === 2) return true; const c = Math.cos(o.heading), s = Math.sin(o.heading), off = o.width / 2 + 0.55; return kerbed(this.world.map.ground(o.x - c * off, o.z - s * off, o.y, HIT).surface);
  }

  /** Length of the swerve needed to get to `to` and past everything up to `end`, or 0 if there is no room or someone is coming. */
  private fits(leg: Leg, s: number, v: number, to: number, end: number, plan: number): number {
    const { style, pool, side, world, room } = this, { path } = leg, off = shiftAt(this.shift, s), size = Math.abs(to - off), least = Math.max(6, Math.sqrt(5.8 * size / 0.2)), top = Math.max(3, Math.min(plan, 9)), a = Math.min(3, style.accel);
    let moving = 0; for (let k = 0; k < this.n; k++) { const t = pool[k]; if (t.s1 <= end + 0.01 && t.s1 > s && t.v > moving && t.right > -HALF && t.left < HALF) moving = t.v; } if (moving > top - 1.5) return 0;
    const past = s + ((end - s + TAIL + 1.5) * top) / (top - moving), back = past + Math.max(8, 1.9 * top); if (back > this.last) { this.cramped = false; return 0; }
    for (let run = Math.max(least, 1.7 * v + 4); ; run = Math.max(least, run * 0.8)) {
      const f: Shift = { from: off, to, s0: s, s1: s + run }; let ok = true;
      // Nose and tail must be clear of each thing by the time we are beside it.
      for (let k = 0; ok && k < this.n; k++) {
        const t = pool[k]; if (t.v < -0.5 || t.s1 < s - TAIL) continue; const go = t.v > 0.3 ? t.v * Math.max(0, (t.s0 - s - NOSE) / Math.max(1, top - t.v)) : 0, s0 = t.s0 + go - 0.25, s1 = t.s1 + go + 0.25; if (s0 > back) continue;
        for (let q = Math.max(s, s0 - NOSE); ok && q < Math.min(back, s1 + TAIL); q += 0.7) { const e = q > past ? to * (1 - shiftAt({ from: 0, to: 1, s0: past, s1: back }, q)) : shiftAt(f, q), g = q > past ? 0 : slopeAt(f, q), u0 = Math.max(-TAIL, s0 - q), u1 = Math.min(NOSE, s1 - q); if (u1 < u0) continue; const c0 = e + u0 * g, c1 = e + u1 * g; if (Math.min(c0, c1) - HALF < t.right + 0.12 && Math.max(c0, c1) + HALF > t.left - 0.12) ok = false; }
      }
      if (ok) {
        let over = false; for (let q = s; ok && q < back; q += 1.6) { // kerbs, walls and the other side of the road
          const e = q > past ? to * (1 - shiftAt({ from: 0, to: 1, s0: past, s1: back }, q)) : shiftAt(f, q), i = Math.min(path.n - 1, Math.round(q / STEP)), h = path.h[i], own = this.road ? this.road.own[leg.on[i]] : 99; if (e * side < 0.3) continue; over ||= side > 0 && e + HALF > own - 0.1;
          roomAt(world.map, path.x[i] + Math.cos(h) * e, path.y[i], path.z[i] + Math.sin(h) * e, h + (q > past ? 0 : Math.atan(slopeAt(f, q))), room); if ((side > 0 ? room.right : room.left) < 0.1 || room.solid < 0.12) ok = false;
        }
        if (ok && over && !this.across) { this.cramped = false; return 0; }
        const clear = timeTo(back - s, v, a, top) + style.margin + 0.3, someone = ok;
        for (let k = 0; ok && k < this.n; k++) { const t = pool[k], beside = side > 0 ? t.right > to - HALF - 0.4 && t.left < to + HALF + 0.4 : t.left < to + HALF + 0.4 && t.right > to - HALF - 0.4;
          if (t.v < -0.5) { if (over && t.s1 > s - TAIL && t.left < to + HALF + 0.5 && t.s0 + t.v * clear < back + NOSE + 3) ok = false; } else if (beside && t.s1 < s && t.v > v && (s - TAIL - t.s1) / Math.max(0.5, t.v - v * 0.5) < 2.5) ok = false; else if (beside && t.s0 < s + NOSE && t.s1 > s - TAIL) ok = false; }
        if (!ok && someone) this.cramped = false; return ok ? run : 0;
      }
      if (run <= least) return 0; // no swerve is short enough: too close behind it
    }
  }
}
/** When pulling out past a stopped vehicle, the actual front corner can still be inside the
 * planned turn. Check where the cab's present motion will put that corner before we can stop. */
export function clipsFront(c: CabState, o: Vehicle): boolean {
  if (o.speed > 0.5 || c.speed < 0 || c.speed > 6 || Math.abs(o.y - c.y) > 2.2) return false;
  const x = o.x - c.x, z = o.z - c.z, ahead = x * Math.sin(c.heading) - z * Math.cos(c.heading);
  if (ahead < 1 || ahead > 6 + o.length / 2) return false;
  const t = 0.24 + c.speed / 12, h = c.heading + c.yawRate * t, fx = forwardX(o.heading), fz = forwardZ(o.heading);
  return boxesTouch(c.vx * t, c.vz * t, Math.sin(h), -Math.cos(h), CAB.length / 2 + 0.1, HALF + 0.04,
    x + fx * o.speed * t, z + fz * o.speed * t, fx, fz, o.length / 2, o.width / 2);
}

/** Whether two boxes overlap: each a middle, a unit vector along it, and half its length and width. */
function boxesTouch(ax: number, az: number, afx: number, afz: number, al: number, aw: number, bx: number, bz: number, bfx: number, bfz: number, bl: number, bw: number): boolean {
  const dx = bx - ax, dz = bz - az, c = Math.abs(afx * bfx + afz * bfz), k = Math.abs(afx * bfz - afz * bfx);
  return Math.abs(dx * afx + dz * afz) < al + bl * c + bw * k && Math.abs(-dx * afz + dz * afx) < aw + bl * k + bw * c && Math.abs(dx * bfx + dz * bfz) < bl + al * c + aw * k && Math.abs(-dx * bfz + dz * bfx) < bw + al * k + aw * c;
}
const HIT = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, edge: -1 };
