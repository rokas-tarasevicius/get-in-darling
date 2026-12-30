import { wrapAngle, type CabInput } from '../../contracts';
import { SAVOY_REAR, SLIDE, TAIL, planTurn, type Leg } from './planTurn';
import { imagine, type Ghost, type SavoyOrders } from './rails';
import { CAB } from './spec';
import { SAVOY_LOCK } from './steering';
import type { Yard } from './yard';

/** Radius the passenger sits on in the real turn and with the tail out, wheel angle at half lock, and top speeds rolling straight and on half lock. */
const SEAT = Math.hypot(SAVOY_REAR, CAB.wheelbase / 2), PERCH = Math.hypot(TAIL.ahead + CAB.rear, TAIL.side), HALF_LOCK = Math.atan(CAB.wheelbase / 3.3), ROLL = 6, SWEEP = 3.6;
/** Room to leave beside walls, metres, more of it when shuffling, and how often to look for a way, in ticks. */
const SPARE = 0.08, MORE = 0.2, LOOK = 3;
/** Heading change that counts as having turned round, radians. */ const ROUND = 2.5;
/** A turn let go of half way waits to be finished for so many seconds, as long as the cab does not go further off than so many metres. */ const KEEP = 12, NEAR = 15; /** The same for the last bit of a turn that has counted already. */ const TIDY = 2.5;
/** Near enough round to call it done when something is in the way of the rest, radians. */ const NEARLY = 0.45;
/** Ways round in one go: braking first and then the real turn, turning in while still braking, with the tail out, and the same almost on the spot. */
type Way = 'round' | 'wide' | 'tail' | 'spot';

/** What the turn needs to know about the cab and the street. `Cab` fills it in. */
export interface SavoyView {
  /** Speed forwards and to the right, turn rate, front wheel angle, grip. */ u: number; v: number; yaw: number; steer: number; mu: number; /** Steering assist, 0 to 1. */ help: number; x: number; z: number; heading: number;
  /** Up against something solid. */ blocked: boolean;
  /** Direction of the road here, or null. */ road(): number | null; /** Everything solid nearby. */ yard(): Yard;
}

/**
 * The Savoy turn: hold one button and the cab throws its front wheels to 65 degrees and swings itself round as fast as the road allows,
 * 7.6 m kerb to kerb. Before it commits it plays the turn through in its head. Where the real turn does not fit it lets the tail slide out
 * and pivots in under 6 m, at once and at any speed; and where even that does not, it does what a good cabbie would: shuffles, or rolls on to
 * the first gap. It stops when it is facing back the way it came; press again to go again. With steering help off it just spins for as long
 * as it is held.
 */
export class SavoyTurn {
  active = false; /** Set for one tick when about half a circle has been completed: how long it took. */ finished = 0;
  /** 1 for round to the right, 0 when that is still open. */ private dir = 0; private turned = 0; /** Since the button first went down for this turn, however often it was let go of since, while `turned` is since the last plan. */ private swung = 0; private goal = Math.PI; private spent = false; private time = 0; private last = 0; private after = 0; private x = 0; private z = 0;
  /** The way round it has settled on, seconds to roll on before it starts, or the pieces of a shuffle. */ private way: Way | null = null; private wait = 0; private legs: Leg[] | null = null; private leg = 0; /** Heading change due by the end of this leg. */ private due = 0; private rolled = 0; private stopping = false; /** Metres rolled on so far. */ private sought = 0; /** Ticks until it may look again. */ private look = 0; private lost = 0; private yard: Yard | null = null; private mapped = 0;
  /** Heading to finish facing away from, the street, which way it is rolling to look for room, and a turn let go of half way: which way it was going to face, and until when and from where one may still finish it. */ private line = 0; private street = 0; private seek: 0 | 1 | -1 = 0; private facing = 0; private until = -1; private readonly left = { x: 0, z: 0 }; /** This turn has counted, there is only a bit left to finish. */ private counted = false; private now = 0;
  private readonly orders: SavoyOrders = { active: false, releasing: false, steer: 0, speed: 0, ahead: 0, spin: 0 }; private readonly idea: SavoyOrders = { ...this.orders }; private readonly ghost: Ghost = { x: 0, z: 0, heading: 0, u: 0, v: 0, yaw: 0, steer: 0 };

  reset(): void { this.active = this.spent = this.counted = false; this.after = this.finished = 0; this.until = -1; this.legs = this.way = this.yard = null; this.stopping = false; }
  update(dt: number, input: CabInput, c: SavoyView): SavoyOrders {
    const o = this.orders, foot = input.throttle > 0 ? Math.min(1, input.throttle) : 0; this.finished = 0; this.now += dt; o.active = false; o.steer = o.speed = o.ahead = o.spin = 0;
    if (!input.savoy || this.spent) { if (this.active) this.end(); if (!input.savoy) this.spent = false; this.linger(c); this.after = Math.max(0, this.after - dt); o.releasing = this.after > 0; return o; }
    const wish = Math.abs(input.steer) > 0.35 ? Math.sign(input.steer) : 0;
    if (!this.active || (wish && wish !== this.dir && this.turned < 0.5)) this.begin(c, wish || (this.active ? 0 : Math.abs(input.steer) > 0.12 ? Math.sign(input.steer) : 0));
    this.time += dt; const by = wrapAngle(c.heading - this.last); this.turned += by * this.dir; this.swung += by; this.last = c.heading; this.rolled += Math.hypot(c.x - this.x, c.z - this.z); this.x = c.x; this.z = c.z; this.look--; this.mapped--;
    o.active = true; o.releasing = false;
    if (c.help <= 0.25) { const s = Math.abs(c.u), swing = this.rate(c.mu, foot) * SAVOY_REAR; o.speed = swing; o.steer = (this.dir || 1) * (s > swing * 1.5 ? Math.atan((CAB.wheelbase * 0.8 * c.mu * 9.81) / (s * s)) : SAVOY_LOCK); return o; }

    const speed = Math.abs(c.u), stuck = c.blocked && speed < 0.4; this.lost = stuck ? this.lost + dt : 0;
    if (this.lost > 0.12) { if (this.way || this.legs) { if (this.dir && this.goal - this.turned < NEARLY) { this.done(o); return o; } this.way = this.legs = null; this.look = 0; } this.lost = 0; } // something in the way that was not in the plan: think again from here
    if (this.look <= 0 && c.u > -0.3) { this.look = this.way ? 2 * LOOK : LOOK; this.choose(c, foot); }
    if (this.way && this.wait > 0) { this.wait -= dt; this.glide(c, o); return o; }
    if (this.way) { if (this.sweep(this.way, this.dir, this.goal - this.turned, c, c.mu, foot, o)) this.done(o); return o; }
    if (!this.legs) { if (c.u < -0.3) return o; this.plan(c); } // rolling backwards: stop first
    if (this.stopping) { this.stopping = c.u > 0.25; this.rolled = 0; o.speed = 0.01; o.steer = this.hold(c, this.line); return o; } // the plan starts from where it will have stopped. Until then it may still find a better one
    return this.shuffle(o, c, foot);
  }
  /** Turn rate the road allows in the real turn. A foot on the accelerator asks for a bit more than is polite. */
  private rate(mu: number, foot: number): number { return Math.min(2.4, Math.sqrt((0.74 * mu * 9.81) / SEAT) * (1 + 0.16 * foot)); }

  /** What to do for a turn in one go with `togo` radians left. True when it is round. */
  private sweep(way: Way, dir: number, togo: number, c: { u: number; steer: number; heading: number }, mu: number, foot: number, o: SavoyOrders): boolean {
    o.ahead = o.spin = 0; if (togo < 0.05) return true;
    const rate = this.rate(mu, foot), swing = rate * SAVOY_REAR, speed = Math.abs(c.u);
    if (way === 'tail' || way === 'spot') { // round about a point under the floor, then roll out of it straight
      const fast = Math.min(TAIL.rate, Math.sqrt((0.74 * mu * 9.81) / PERCH)) * (1 + 0.1 * foot), spin = Math.min(fast, Math.max(0, togo - 0.03) * 5), k = spin / fast;
      o.steer = dir * SAVOY_LOCK * k; o.ahead = TAIL.ahead * k; o.spin = dir * Math.max(0.12, spin); o.speed = (way === 'tail' ? TAIL.side : 0.08) * spin + swing * 0.7 * (1 - k); return false;
    }
    if (c.u < -0.3) { o.speed = o.steer = 0; return false; } // rolling backwards: stop first
    o.speed = swing; const ease = Math.min(rate, Math.max(0, togo - 0.03) * 4.6);
    if (speed > swing * 1.5) { o.steer = way === 'wide' ? dir * Math.min(SAVOY_LOCK, Math.atan((CAB.wheelbase * 0.8 * mu * 9.81) / (speed * speed))) : Math.max(-0.5, Math.min(0.5, wrapAngle(this.line - c.heading) * 1.8)); return false; }
    o.steer = dir * (ease < rate ? Math.min(SAVOY_LOCK, Math.atan((CAB.wheelbase * ease) / Math.max(speed, 0.8))) : SAVOY_LOCK); // the finish: unwind so as to come out straight
    if (speed < 0.6 && Math.abs(c.steer - o.steer) > 0.35 && togo > 0.4) o.speed = 0.01; // arms first, then feet
    return false;
  }
  /** Rolls on straight to where there is room. */
  private glide(c: { u: number; heading: number }, o: SavoyOrders): void { o.ahead = o.spin = 0; o.speed = Math.max(3, Math.min(8, c.u)); o.steer = Math.max(-0.5, Math.min(0.5, wrapAngle(this.line - c.heading) * 1.8)); }
  /** Plays a turn through from here, or from `wait` seconds further on. Seconds to the end of it, or Infinity if it would touch something. */
  private play(way: Way, dir: number, goal: number, c: SavoyView, foot: number, yard: Yard, pad: number, wait = 0): number {
    const g = this.ghost, o = this.idea, dt = 1 / 60; g.x = c.x; g.z = c.z; g.heading = c.heading; g.u = c.u; g.v = c.v; g.yaw = c.yaw; g.steer = c.steer; let turned = 0;
    for (let n = 1; n < 270; n++) { if (n * dt < wait) this.glide(g, o); else if (this.sweep(way, dir, goal - turned, g, c.mu, foot, o)) return n * dt; const was = g.heading; imagine(g, o, c.mu, dt); turned += (g.heading - was) * dir; if (n % 2 === 0 && !yard.clear(g.x, g.z, g.heading, pad)) return Infinity; }
    return Infinity;
  }
  /** Whether going on like this would touch something in the next quarter of a second. */
  private touches(c: SavoyView, o: SavoyOrders): boolean {
    const yard = this.around(c), g = this.ghost; if (!yard.clear(c.x, c.z, c.heading, 0)) return false; g.x = c.x; g.z = c.z; g.heading = c.heading; g.u = c.u; g.v = c.v; g.yaw = c.yaw; g.steer = c.steer;
    for (let n = 1; n <= 15; n++) { imagine(g, o, c.mu, 1 / 60); if (n % 3 === 0 && !yard.clear(g.x, g.z, g.heading, 0)) return true; } return false;
  }
  private around(c: SavoyView): Yard { if (!this.yard || this.mapped <= 0) { this.yard = c.yard(); this.mapped = 15; } return this.yard; }
  /** Looks for a way round in one go: the real turn if there is room, or else with the tail out. If it already has one, makes sure it still holds. */
  private choose(c: SavoyView, foot: number): void {
    const yard = this.around(c), pad = yard.clear(c.x, c.z, c.heading, SPARE) ? SPARE : 0.005;
    if (this.way) { if (this.play(this.way, this.dir, this.goal - this.turned, c, foot, yard, 0, this.wait) < Infinity || c.blocked) return; if (this.goal - this.turned < NEARLY) return; this.way = this.legs = null; } // somebody has pulled up in it
    let best = Infinity, way: Way | null = null, side = 0;
    for (const w of ['round', 'wide', 'tail', 'spot'] as const) {
      if (way && w !== 'wide') break; if (w === 'wide' && Math.abs(c.u) < 4) continue;
      for (const d of this.dir ? [this.dir] : [1, -1]) { const t = this.play(w, d, this.togo(c, d), c, foot, yard, pad) + (d < 0 && !this.dir ? 0.5 : 0); if (t < best) { best = t; way = w; side = d; } } // to the right is a U-turn in Britain
    }
    let wait = 0; if (!way && c.u > 2.5 && !this.legs) for (const s of [0.25, 0.5, 0.75, 1]) for (const w of ['tail', 'round'] as const) for (const d of this.dir ? [this.dir] : [1, -1]) { // past the car on the right, say, and round behind it
      if (wait) break; const t = this.play(w, d, this.togo(c, d), c, foot, yard, pad, s); if (t < Infinity) { way = w; side = d; wait = s; } }
    if (!way) return; this.start(c, side); this.way = way; this.wait = wait; this.legs = null; this.seek = 0;
  }
  /** Radians left if it goes round this way. */
  private togo(c: SavoyView, dir: number): number { return this.dir ? this.goal - this.turned : Math.PI + wrapAngle((this.line - c.heading) * dir); }
  private start(c: SavoyView, dir: number): void { if (this.dir) return; this.goal = this.togo(c, dir); this.dir = dir; this.turned = 0; this.last = c.heading; }
  private done(o: SavoyOrders): void { if (!this.counted) this.finished = this.time; this.counted = false; this.spent = true; this.until = -1; this.active = false; this.after = 0.35; this.legs = this.way = this.yard = null; o.active = false; o.steer = o.speed = o.ahead = o.spin = 0; }
  /** Wheel angle that keeps the cab pointing along a heading while it rolls forwards. */
  private hold(c: SavoyView, heading: number): number { return Math.max(-0.5, Math.min(0.5, wrapAngle(heading - c.heading) * 1.8)); }

  private begin(c: SavoyView, dir: number): void {
    const more = this.until >= 0 && !(this.counted && c.help <= 0.25) && Math.abs(wrapAngle(this.facing - c.heading)) > 0.3; if (!this.active && !more) { this.time = this.swung = 0; this.until = -1; this.counted = false; } this.active = true; this.turned = this.rolled = this.look = this.lost = 0; this.seek = 0; this.last = c.heading; this.x = c.x; this.z = c.z; this.dir = 0; this.legs = this.way = this.yard = null; this.stopping = false; this.wait = 0;
    // Finish facing back along the street, not just half a turn from however the cab happened to stand.
    this.line = c.heading; const road = c.road(); if (road !== null) for (const r of [road, road + Math.PI]) if (Math.abs(wrapAngle(r - c.heading)) <= Math.PI / 2) this.line = c.heading + wrapAngle(r - c.heading);
    this.street = this.line; if (more) this.line = c.heading + wrapAngle(this.facing + Math.PI - c.heading); // let go half way and pressed again: finish the turn it had started
    if (dir) this.start(c, dir);
  }

  // --- No room for that: shuffling, and rolling on ---------------------------------------------------------------------------

  /** Follows the pieces of a plan one after the other. */
  private shuffle(o: SavoyOrders, c: SavoyView, foot: number): SavoyOrders {
    const speed = Math.abs(c.u), leg = this.legs![this.leg], next = this.legs![this.leg + 1], left = leg.turn ? this.due - this.turned : leg.length - this.rolled, metres = leg.turn ? left * (leg.lock === SLIDE ? TAIL.side : leg.lock === 1 ? SAVOY_REAR : 3.3) : left;
    if (c.u * leg.gear < -0.3) { o.steer = next || leg.lock ? this.dir * leg.gear * (leg.lock >= 1 ? SAVOY_LOCK : leg.lock ? HALF_LOCK : 0) : 0; return o; } // still rolling the other way: stop, and get the wheels over
    if (leg.lock === SLIDE) { this.sweep('tail', this.dir, left + (next ? 1 : 0), c, c.mu, foot, o); }
    else {
      const angle = leg.lock === 1 ? SAVOY_LOCK : leg.lock ? HALF_LOCK : 0, swing = this.rate(c.mu, foot) * SAVOY_REAR, top = leg.lock === 1 ? swing : leg.lock ? Math.min(SWEEP, swing * 1.6) : ROLL, exit = this.seek ? ROLL : !next || next.gear !== leg.gear ? 0 : next.lock === leg.lock ? top : next.lock ? 1.5 : ROLL;
      o.steer = angle ? this.dir * leg.gear * angle : this.hold(c, this.seek ? this.street : this.line + this.dir * this.due) * leg.gear;
      let v = Math.min(top, Math.sqrt(exit * exit + 2 * (leg.lock ? 3.5 : 5) * c.mu * Math.max(0, metres - speed * 0.12)) + 0.15); if (speed < 1 && Math.abs(c.steer - o.steer) > 0.5) v = 0.01; // arms first, then feet
      o.speed = v * leg.gear;
    }
    const tight = this.touches(c, o); if (tight) { o.speed = 0.01; o.ahead = o.spin = 0; }
    if (metres < 0.03 + speed * (next && next.gear === leg.gear && next.lock !== leg.lock ? 0.1 : 0.04) || (tight && speed < 0.35)) { // the wheels take a moment to swing, so start turning in early
      this.leg++; this.rolled = 0; if (this.legs![this.leg] && !tight) this.due += this.legs![this.leg].turn; else if (!this.seek && this.goal - this.turned < 0.2) this.done(o); else this.legs = null; }
    return o;
  }
  /** Works out how to get round in several goes from where it will have stopped, or if there is no way at all near there, which way to roll to find room. */
  private plan(c: SavoyView): void {
    const g = this.ghost, o = this.idea; g.x = c.x; g.z = c.z; g.heading = c.heading; g.u = c.u; g.v = c.v; g.yaw = c.yaw; g.steer = c.steer; o.ahead = o.spin = o.steer = 0; o.speed = 0.01; for (let n = 0; n < 90 && g.u > 0.05; n++) imagine(g, o, c.mu, 1 / 60);
    const yard = this.around(c), { x, z } = g; let spare = SPARE, best: Leg[] | null = null, side = this.dir, quickest = Infinity; const clear = (x: number, z: number, h: number): boolean => yard.clear(x, z, h, spare), free = (way: number): boolean => [1.2, 2.4].every((d) => yard.clear(x + Math.sin(c.heading) * d * way, z - Math.cos(c.heading) * d * way, c.heading, 0));
    if (this.seek && this.sought < 12 && free(this.seek)) { this.legs = [{ gear: this.seek, lock: 0, length: 1.6, turn: 0 }]; this.leg = 0; this.rolled = 0; this.due = this.turned; this.sought += 1.6; return; } // on the roll: a place to swing round in one go is worth a few metres
    for (const pad of [MORE, SPARE, 0.005]) { // tight against something already? then it only has to not get worse
      spare = pad; for (const dir of this.dir ? [this.dir] : [1, -1]) { const way = planTurn(clear, x, z, c.heading, dir, Math.max(0.1, this.togo(c, dir))); if (!way) continue; const t = way.seconds + (dir < 0 && !this.dir ? 0.5 : 0); if (t < quickest) { quickest = t; best = way.legs; side = dir; } }
      if (best) break;
    }
    this.leg = 0; this.rolled = 0;
    if (!best) { // roll along the street, turning back only at the end of it
      let way: 1 | -1 = this.seek || 1; if (!free(way) && free(-way)) way = way > 0 ? -1 : 1;
      this.seek = way; this.legs = [{ gear: way, lock: 0, length: 1.6, turn: 0 }]; this.due = this.turned; this.stopping = way < 0; this.sought = 0; return;
    }
    this.seek = 0; this.stopping = true; this.start(c, side); this.legs = best; this.due = this.turned + best[0].turn; this.line = c.heading - this.dir * this.turned;
  }
  private count(): void { this.finished = Math.max(this.time, 1 / 60); this.counted = true; this.until = this.now + TIDY; }
  /** Between two goes at the same turn. Whoever steers the rest of the way round by hand has turned round as well. */
  private linger(c: SavoyView): void {
    if (this.until < 0) return; this.swung += wrapAngle(c.heading - this.last); this.last = c.heading;
    if (this.now > this.until || Math.hypot(c.x - this.left.x, c.z - this.left.z) > NEAR) this.until = -1; else if (!this.counted && Math.abs(this.swung) > ROUND) this.count();
  }
  /** Let go. */
  private end(): void {
    const all = Math.abs(this.swung); if (all > 0.35) { this.facing = this.dir ? this.last + this.dir * (this.goal - this.turned) : this.line + Math.PI; this.until = this.now + KEEP; this.left.x = this.x; this.left.z = this.z; if (this.counted) this.until = this.now + TIDY; else if (all > ROUND) this.count(); } else this.until = -1;
    this.active = false; this.after = 0.35; this.legs = this.way = this.yard = null;
  }
}
