import { wrapAngle } from '../../contracts';
import type { Car, Mover } from './car';
import { clamp, pathPoint } from './geom';
import { CAB_L, CAB_W, leads, type Driver, type Scene } from './drive';
import { SIDEWAYS, STEP, type Seg } from './net';
import { hash01 } from './rng';

/** What is ahead of and behind a gap in the next lane, bumper to bumper. */
interface Gap { front: number; frontV: number; back: number; backV: number }
const gap: Gap = { front: 0, frontV: 0, back: 0, backV: 0 };
/** What an emergency vehicle is overtaking: everybody. */
const NOBODY: Mover = { x: 0, z: 0, heading: 0, speed: 0 };
/** Seconds between two thoughts. */
const BEAT = 0.1, pt = pathPoint();
/** A lane shorter than this is a piece of a junction. */
export const STUB = 14;

/** Everything sideways: changing lane, getting round things, filtering, keeping left, making room. */
export class Lanes {
  private readonly buf = new Int32Array(96);
  constructor(private readonly sc: Scene, private readonly driver: Driver) {}

  /** The line to hold in this lane, metres right of its middle. Called before looking ahead. */
  aim(c: Car): number {
    c.foresee();
    // The lorry the player was told to follow, pulling up where it was going: two wheels on the pavement, so that there is still a road. The one that chases the player is quicker, and does not.
    if (c.script && !c.script.done && c.script.pace < 9 && !c.two && c.plan[0].id < 0 && c.plan[0].len - c.s < 26) return -1.6;
    const seg = c.plan[0], far = 7 + c.speed * 1.2, back = c.length - c.nose;
    this.funnel(c, back, far); let left = this.lim.lo, right = this.lim.hi; const kerb = left - 0.05;
    // In a bend the back wheels cut the corner: keep that much further from whatever stands on the inside, from a few metres before it until the car is straight again.
    if (!c.two) {
      const w = c.body.wheelbase, h = seg.path.at(Math.max(0, c.s - 2.5), pt).h, soon = 0.5 * w * w * (wrapAngle(c.point(4.5).h - h) / 7), still = 0.5 * w * Math.sin(wrapAngle(c.point(0).h - c.heading)), by = Math.abs(soon) > Math.abs(still) ? soon : still, cut = Math.min(1.3, Math.abs(by));
      if (cut > 0.12) { if (by > 0) right -= cut; else left += cut; }
    }
    let a = (c.two ? c.line : c.habit) + this.drift(c); if (!c.two && seg.lane && seg.lane.left < 0 && seg.centre < 9) a = Math.min(a, this.keepLeft(c, seg)); if (c.dodgeFor > 0) a += c.dodge * 0.5;
    if (seg.link && !c.halt) {
      // Long vehicles swing wide so that the back wheels miss the corner.
      const hand = this.sc.net.handOf(seg); if (c.passing) a = clamp(c.passAim, -2.2, 2.2);
      else if (!c.two && hand) a = a * 0.5 - hand * this.swing(c, seg); else { const m = c.two ? 1.6 : 0.8; a = clamp(a, -m, m); } // a cyclist keeps to the side they were on
      return left > right ? (left + right) / 2 : clamp(a, left, right);
    }
    // Line up for a tight corner before getting to it.
    const next = c.plan[1], hand = !c.two && next?.link && seg.len - c.s < 7 ? this.sc.net.handOf(next) : 0; if (hand) a = clamp(a - hand * this.swing(c, next) * 0.7, -Math.max(0, seg.half - c.hw), Math.max(0, seg.half - c.hw));
    if (c.passing) a = c.passAim;
    if (c.halt && !c.passing && c.halt.kind !== 'think' && this.driver.distTo(c, c.halt.seg, c.halt.s) < 24) a = kerb;
    if (c.shy2 > 0) a = c.shySide < 0 ? Math.min(a, left * 0.95) : Math.max(a, right * 0.95); // someone needs the room
    // In its own lane by the time it reaches the line.
    if (seg.lane && !c.siren && seg.len - c.s - c.nose < 10 && !c.passing) a = clamp(a, -Math.max(0, seg.half - c.hw + (seg.lane.left < 0 ? 1 : 0.3)), Math.max(0, seg.half - c.hw + 0.05));
    return left > right ? (left + right) / 2 : clamp(a, left, right);
  }

  /** The road goes on a little to one side beyond the junction: get half way over before it, and take the rest on the far side. */
  private drift(c: Car): number {
    const { net } = this.sc, seg = c.plan[0], far = 11; if (seg.link) return seg.link.turn === 'straight' ? net.stepOf(seg) * (0.4 - (0.8 * c.s) / seg.len) : 0;
    const next = c.plan[1]; let a = 0; if (next?.link?.turn === 'straight' && seg.len - c.s < far) a += 0.4 * net.stepOf(next) * (1 - (seg.len - c.s) / far); if (c.tail?.link?.turn === 'straight' && c.tail.link.to === seg.id && c.s < far) a -= 0.4 * net.stepOf(c.tail) * (1 - c.s / far); return a;
  }

  /** Where the road is wide enough, nobody drives with their wheels on the white line: half of what is spare goes between them and the middle, up to a metre. */
  private keepLeft(c: Car, seg: Seg): number {
    const back = c.length - c.nose, far = 14 + c.speed * 2.2, left = this.width(c, -1, back, far), right = this.width(c, 1, back, far);
    // The middle is where the paint is, or half way between what is parked on either side if that is nearer.
    const mid = Math.min(seg.middle(c.s - back, c.s + far), (right - left) / 2), spare = mid + left - 2 * c.hw - 0.3; return spare > 0 ? mid - c.hw - Math.min(1, spare / 2) : 9;
  }

  private readonly lim = { lo: 0, hi: 0 };
  /**
   * How far left and right the line can go from here to a little way ahead, parked cars and bollards allowed for. The nearest counts most: when the
   * next thing asks for the opposite of the first, it waits until the first is behind, and until then the car keeps as far to that side as there is
   * room for. What the back wheels are passing only has a say where that leaves a choice.
   */
  private funnel(c: Car, back: number, far: number): void { const g = this.lim, beside = -0.4 * back; g.lo = -9; g.hi = 9; if (this.squeeze(c, beside, far)) this.squeeze(c, -back, beside); }
  /** Allows for everything between two distances from the front axle, nearest first. False once two things cannot both be had. */
  private squeeze(c: Car, from: number, to: number): boolean {
    const g = this.lim, l = c.hw + (c.truce.size ? 0.02 : 0.15), r = c.hw + 0.2; // squeezing past somebody: a hand's breadth from the parked ones
    let d = -c.s;
    for (const p of c.plan) {
      if (d > to) break; if (d + p.len >= from) {
        p.free(1, 0, 0); const L = p.freeL, R = p.freeR, last = Math.min(L.length - 1, Math.ceil((to - d) / STEP));
        for (let i = Math.max(0, Math.floor((from - d) / STEP)); i <= last; i++) {
          let a = l - L[i], b = R[i] - r; if (a > b) a = b = (a + b) / 2;
          if (a > g.hi) { g.lo = g.hi; return false; } if (b < g.lo) { g.hi = g.lo; return false; } if (a > g.lo) g.lo = a; if (b < g.hi) g.hi = b;
        }
      } d += p.len;
    } return true;
  }

  /** Least free width on one side from `back` metres behind the front axle to `far` metres past it, across the pieces of the plan. */
  private width(c: Car, side: -1 | 1, back: number, far: number): number {
    let d = -c.s, w = 9; for (const p of c.plan) { const a = -back - d, b = far - d; if (b < 0) break; if (a < p.len) { const f = p.free(side, Math.max(0, a), Math.min(p.len, b)); if (f < w) w = f; } d += p.len; } return w;
  }

  /** How far out to swing so that the back wheels do not cut the corner: more for long vehicles and tight bends. */
  private swing(c: Car, k: Seg): number { let v = 40; for (const t of k.cap) if (t < v) v = t; const radius = Math.max(3.5, (v * v) / SIDEWAYS); return Math.min(1.25, (0.62 * c.body.wheelbase * c.body.wheelbase) / (2 * radius)); }

  /** Called after looking ahead, when the driver knows what is in the way. */
  consider(c: Car): void {
    c.shy2 = Math.max(0, c.shy2 - BEAT); if (!c.shy2) c.shySide = -1; c.begging = Math.max(0, c.begging - BEAT); if (c.siren) { this.force(c); return; }
    if (c.script && !c.route.length) return;
    if (c.want) this.changeLane(c); else if ((this.sc.tick + c.id) % 60 < 6) this.betterLane(c);
    if (c.two) this.filter(c);
    c.passRest = Math.max(0, c.passRest - BEAT); const seg = c.plan[0];
    if (c.speed > 4) c.balks = 0; // each go at it that fails makes the next one longer in coming: in the end they sit and hoot
    if (c.passing) { const o = c.passing; this.carryOn(c); if (!c.passing) c.passRest = (o.x - c.x) * Math.sin(c.heading) - (o.z - c.z) * Math.cos(c.heading) > 0 ? 4 * 2 ** Math.min(4, c.balks++) : 4; } else if (c.lead && !c.want && c.passRest <= 0) this.tryPass(c);
    // Gave up half way and is now sitting on the wrong side of the road: back out of it.
    if (!c.passing && !c.two && seg.lane && c.back <= 0 && c.ponder <= 0 && ((c.wait > 1.2 && c.lat + c.hw > seg.centre + 0.5) || (c.wait > 3 && c.lead && c.leadGap < 1 && c.lat + c.hw > Math.min(seg.half, seg.centre) + 0.35 && this.obstacle(c, c.lead)))) this.driver.backUp(c, 4, 0.2, 0);
    this.indicate(c);
  }

  // ---- Next lane ----

  private room(c: Car, to: Seg, s: number): Gap {
    const { cars, grid, host } = this.sc, mid = s + c.nose - c.hl; gap.front = gap.back = 99; gap.frontV = gap.backV = 0;
    const add = (x: number, z: number, h: number, hl: number, hw: number, v: number): void => {
      const so = to.path.measure(x, z, mid, 45, 45), at = to.path.seg(so), lat = to.path.lateral(x, z, so, at), sin = Math.abs(Math.sin(h) * to.path.dz[at] + Math.cos(h) * to.path.dx[at]);
      if (Math.abs(lat) - hw - hl * sin > c.hw + 0.2) return;
      const d = so - mid, g = Math.abs(d) - hl - c.hl; if (d >= 0) { if (g < gap.front) { gap.front = g; gap.frontV = v; } } else if (g < gap.back) { gap.back = g; gap.backV = v; }
    };
    const n = grid.near(c.x, c.z, 42, this.buf); for (let i = 0; i < n; i++) { const o = cars[this.buf[i]]; if (o !== c && Math.abs(o.y - c.y) < 3) add(o.x, o.z, o.heading, o.hl, o.hw, o.speed); }
    const cab = host.cab; if (Math.hypot(cab.x - c.x, cab.z - c.z) < 42 && Math.abs(cab.y - c.y) < 3) add(cab.x, cab.z, cab.heading, CAB_L, CAB_W, Math.max(0, cab.speed));
    return gap;
  }
  private onto(c: Car, to: Seg): number { const here = c.plan[0]; return to.path.project(c.fx, c.fz, (c.s * to.len) / Math.max(1, here.len), 12, 12); }

  /** Indicates, waits for a gap, takes it. Someone who has waited long enough makes one. */
  private changeLane(c: Car): void {
    const to = c.want!, here = c.plan[0], l = here.lane; if (!l || l.edge !== to.edge || l.dir !== to.dir || l.id === to.id) { c.want = null; return; }
    c.wantFor += BEAT; const left = here.len - c.s - c.nose, t = c.temper;
    if (c.wantFor < 0.7 && c.speed > 2) return;
    const s = this.onto(c, to), g = this.room(c, to, s), push = c.wantWhy !== 'faster' ? clamp((c.wantFor - 3) / 6, 0, 1) * (0.5 + 0.5 * t.hurry) : 0, v = c.speed;
    const front = 0.7 + (1 - 0.6 * push) * (0.6 + 0.35 * v + 1.3 * Math.max(0, v - g.frontV)), back = 0.5 + (1 - 0.75 * push) * (0.8 + 0.3 * g.backV) + 1.5 * Math.max(0, g.backV - v);
    // Nobody moves and nobody can: whoever has their nose in front goes.
    const first = c.wantWhy === 'turn' && c.wait > 8 && g.front > 0.4 && g.back > 0.05 && Math.abs(g.backV) < 0.3;
    if (((g.front > front && g.back > back) || first) && (to.len - s > 3 || c.wantWhy === 'turn')) { this.moveOver(c, to, s); return; }
    if (c.wantWhy === 'faster') { if (c.wantFor > 5) c.want = null; return; }
    if (c.wantWhy === 'round') { if (!c.lead || c.leadV > 2) c.want = null; else this.makeRoom(c); return; }
    // Running out of road: go where this lane goes instead.
    if (left < 9 && c.wantFor > 5 + 8 * t.courtesy) { if (!this.driver.replan(c)) c.wantFor = 0; }
  }

  /** Too close behind something to steer round it: back off a little first. */
  private makeRoom(c: Car): void { if (c.wait > 2.5 && c.leadGap < 1.7) this.driver.backUp(c, 2.4 - c.leadGap, 0.3, 0); }

  moveOver(c: Car, to: Seg, s: number): void {
    c.tailAt += c.s - s; c.plan = [to]; c.s = s; c.hint = to.path.seg(s); c.lat = to.path.lateral(c.fx, c.fz, s, c.hint); c.want = null; c.pass = null; c.passing = null; c.line = c.two ? clamp(c.lat, -1.2, 1.2) : 0;
    this.driver.extend(c);
  }

  /** Would the next lane be quicker, and does it still go my way? */
  private betterLane(c: Car): void {
    const here = c.plan[0], l = here.lane; if (!l || c.halt || c.two || here.len - c.s < 22 || c.speed < 0.5 && !c.lead) return;
    const { net } = this.sc, on = c.plan.find((p, i) => i > 0 && p.lane)?.lane, next = on ? net.dirId(on) : -1;
    for (const id of [l.left, l.right]) {
      if (id < 0) continue; const o = net.graph.lanes[id]; if ((o.kind === 'bus' && !c.priv) || net.pinched.has(id) || (next >= 0 && !this.driver.reaches(c, o, next))) continue;
      const to = net.lane(id), bus = o.kind === 'bus' && l.kind !== 'bus', g = this.room(c, to, this.onto(c, to));
      const slow = c.lead && c.leadGap < 8 + 2.5 * c.speed && c.leadV < c.cruise - 2;
      if ((bus && g.front > 14) || (slow && g.front > c.leadGap + 9 && (g.frontV > c.leadV - 0.5 || g.front > 30))) { c.want = to; c.wantFor = 0; c.wantWhy = 'faster'; return; }
    }
  }

  // ---- Round things ----

  /** Is this thing going to be there for a while, as opposed to waiting its turn? */
  private obstacle(c: Car, o: Mover): boolean {
    const { host } = this.sc;
    if (o === host.cab) {
      return Math.abs(host.cab.speed) < 0.5 && this.sc.cabStill > 2.5 && (!this.sc.cabWaits || this.sc.cabStill > 45);
    }
    const k = o as Car; if (k.halt?.stopped || k.shock > 0) return true;
    if (k.two && !c.two) return k.speed < c.cruise - 1.6 && k.why !== 'red' && k.why !== 'amber';
    if (k.passing || k.speed > 0.3) return false;
    return k.wait > 25 && k.why === 'blocked';
  }

  /**
   * The line that would take this one past something standing in the road: which piece of its way the thing is on, where the front
   * axle is from the start of that piece (negative while it is still to come), and how far over to go. `a` is NaN if there is no room.
   */
  private line(c: Car, o: Mover): { seg: Seg; from: number; so: number; lat: number; ext: number; hl: number; a: number } | null {
    const mine = o === this.sc.host.cab, hl = mine ? CAB_L : (o as Car).hl, hw = mine ? CAB_W : (o as Car).hw; let from = c.s;
    for (const seg of c.plan) {
      if (from < -40) return null; const at = clamp(from, 0, seg.len), so = seg.lane ? seg.path.measure(o.x, o.z, at, 2, 60) : -1;
      if (!seg.lane || so > seg.len + 1) { from -= seg.len; continue; }
      const i = seg.path.seg(so), lat = seg.path.lateral(o.x, o.z, so, i), ext = hw + hl * Math.abs(Math.sin(o.heading) * seg.path.dz[i] + Math.cos(o.heading) * seg.path.dx[i]); if (Math.abs(lat) > 7) return null;
      // After a while of waiting: mirrors in, breathe in, and through at walking pace.
      const keen = c.wait > 8 || c.denied > 8, want = !mine && (o as Car).two ? 0.9 : 0.45, least = keen ? 0.08 : 0.22, limit = seg.free(1, at, so + hl + c.length * 0.5) - c.hw - (keen ? 0.05 : 0.2);
      let a = lat + ext + c.hw + want; if (a > limit) a = Math.max(limit, lat + ext + c.hw + least); return { seg, from, so, lat, ext, hl, a: a > limit + 0.01 ? NaN : a };
    }
    return null;
  }
  /** Is what stands in front there to stay, with room to get by? Then it is no queue to wait behind. */
  canPass(c: Car): boolean { const o = c.lead; return !!o && this.obstacle(c, o) && !Number.isNaN(this.line(c, o)?.a ?? NaN); }

  private tryPass(c: Car): void {
    const o = c.lead!, { host } = this.sc; if (c.leadGap > 16 + c.speed * 1.5 || c.halt?.stopped || c.halt?.kind === 'rank' || c.back > 0) return;
    if (c.halt && c.halt.kind !== 'bus' && c.wait > 2.5 && this.obstacle(c, o)) { this.sc.dropHalt(c); return; } // somebody is in my spot: forget it
    const turning = o !== host.cab && (o as Car).indicator === 1 && (o as Car).speed < 1 && (o as Car).why === 'give way', two = o !== host.cab && (o as Car).two;
    if (!turning && !this.obstacle(c, o)) return;
    if (o === host.cab && !c.two && c.leadGap < 3.4 && c.leadCos < -0.5) return; // nose to nose there is no steering round them: back off first, which is what `mind` does
    const p = this.line(c, o); if (!p) return; const { seg, from, so, lat, ext, hl } = p, at = Math.max(0, from), here = seg === c.plan[0];
    // So short a piece of road is the middle of a junction. Whoever stands there is on the way across it, unless they have broken down.
    if (seg.len < STUB && !turning && o !== host.cab && !(o as Car).halt?.stopped && (o as Car).shock <= 0) return;
    // Just past the junction I am in counts as well, as long as the road does not bend on the way there.
    if (!here && (from < -14 || !c.plan[0].link || Math.abs(Math.sin(c.heading) * seg.path.dz[0] + Math.cos(c.heading) * seg.path.dx[0]) > 0.5)) return;
    // Round the inside of someone waiting to turn right.
    const inside = lat - ext - c.hw - 0.22, near = -(seg.free(-1, at, at + c.leadGap + hl * 2 + c.length) - c.hw - 0.12); const facing = Math.cos(o.heading - c.heading) < -0.4; if (here && (turning || c.two || facing) && inside > near) { this.start(c, o, Math.max(inside - 0.1, near), false); return; }
    if (turning || Number.isNaN(p.a)) return;
    if (two && (seg.len - from - c.nose < 26 || o.speed < 1.2)) return; // nobody overtakes a cyclist at the lights
    // There is a whole lane there: use it.
    const right = seg.lane!.right, a = p.a; if (right >= 0 && a + c.hw > seg.half + 0.25) { const l = this.sc.net.graph.lanes[right]; if (here && (l.kind !== 'bus' || c.priv) && !this.sc.net.pinched.has(right)) { c.want = this.sc.net.lane(right); c.wantFor = 0; c.wantWhy = 'round'; return; } if (here) return; }
    const middle = seg.middle(at, so + hl), over = a + c.hw > middle - 0.05, run = so + hl - from + c.length + 4;
    if (over) {
      if (a + c.hw > middle + 0.5 && seg.len - from < run - 6 && this.sc.net.graph.nodes[this.sc.net.endNode(seg.lane!)].edges.length > 2) return; // not into a junction
      if (!this.clearOpposite(c, seg, from, a, run)) { c.begging += BEAT * 2; return; }
    }
    this.start(c, o, a, over);
  }
  private start(c: Car, o: Mover, a: number, over: boolean): void { const run = 0.8 + 1.9 * Math.abs(a - c.lat); if (c.leadGap < Math.min(run, 5) - 0.7 && !c.two && c.speed < 0.2 && c.balks < 3) this.driver.backUp(c, Math.min(run, 5) - c.leadGap, 0.3, 0); if (c.begging > 5) this.sc.horn(c, 'thanks', 0.15); c.begging = 0; c.passing = o; c.passAim = a; c.passOver = over; c.passFor = 0; }

  /** Nobody coming the other way for as long as this will take. */
  clearOpposite(c: Car, seg: Seg, from: number, a: number, run: number): boolean {
    const { cars, grid, host } = this.sc, seconds = run / clamp(c.cruise * 0.7, 3, 6), n = grid.near(c.x + Math.sin(c.heading) * 40, c.z - Math.cos(c.heading) * 40, 58, this.buf), nerve = (1.15 - 0.35 * c.temper.hurry) * clamp(1 - (c.begging - 5) / 20, 0.45, 1);
    const comes = (x: number, z: number, h: number, hw: number, hl: number, v: number): boolean => {
      if (Math.cos(h - c.heading) > -0.3) return false; const so = seg.path.measure(x, z, Math.max(0, from), 0, 110), lat = seg.path.lateral(x, z, so), d = so - from, past = Math.max(0, so - seg.len); if (d < -1) return false;
      return Math.abs(lat - a) < c.hw + hw + 0.35 + past * 0.1 && d - hl < run + (v * seconds + 5) * nerve;
    };
    for (let i = 0; i < n; i++) { const o = cars[this.buf[i]]; if (o !== c && Math.abs(o.y - c.y) < 3 && !(o.waves === c.id && o.speed < 1.2) && comes(o.x, o.z, o.heading, o.hw, o.hl, Math.max(o.speed, o.why === 'red' ? 0 : 2.5))) return false; }
    const cab = host.cab; return Math.abs(cab.y - c.y) > 3 || !comes(cab.x, cab.z, cab.heading, CAB_W, CAB_L, Math.max(0, cab.speed));
  }

  /** Half way round: keep going, tuck back in, or give up. */
  private carryOn(c: Car): void {
    const o = c.passing!, seg = c.plan[0], cab = this.sc.host.cab, hl = o === cab ? CAB_L : (o as Car).hl; c.passFor += BEAT;
    const sx = Math.sin(c.heading), sz = -Math.cos(c.heading), on = (o.x - c.x) * sx + (o.z - c.z) * sz, gone = o !== cab && !this.sc.cars.includes(o as Car);
    if (gone || on < -(hl + c.hl * 0.6) || c.passFor > 25) { c.passing = null; return; }
    if (c.passOver && seg.lane && seg.len - c.s - c.nose < 9 && on > hl + c.hl - 0.3) { c.passing = null; return; } // too close to the junction to pull out now; once alongside, finish it
    if (on > hl + c.hl - 0.5 && c.wait > 2.5 && c.ponder <= 0 && !c.two && !c.siren) this.driver.backUp(c, c.passFor > 5 ? 4.5 : 2.5, 0.3, 0); // cannot get the nose out: take another run at it
    if (on > hl + c.hl + 0.5) { // not alongside yet
      if (Math.abs(o.speed) > c.speed + 1 && o.speed > 3) { c.passing = null; return; }
      if (c.passOver && c.lead && c.lead !== o && Math.cos(c.lead.heading - c.heading) < -0.3 && c.leadGap < 14 + 2 * c.lead.speed) c.passing = null; // someone is coming after all
    }
  }

  /** Blue lights on: whichever line is clearest, the wrong side of the road included. */
  private force(c: Car): void {
    c.indicator = 0; const seg = c.plan[0]; if (!seg.lane) { c.passing = null; return; }
    if (c.want) { const to = c.want, s = this.onto(c, to), g = this.room(c, to, s); if (g.front > 0.8 && g.back > 0.8 && to.len - s > 3) this.moveOver(c, to, s); else if (seg.len - c.s - c.nose < 25) this.driver.replan(c); return; }
    if (c.passing && (c.passFor -= BEAT) > 0) return;
    const right = seg.rightRoom - c.hw - 0.2, was = c.passing ? c.passAim : 0; let best = this.driver.free(c, was) + 2, line = was;
    const left = -(seg.leftRoom - c.hw - 0.2); for (const t of [0, 0.7, seg.half, seg.half * 1.6, seg.half * 2.2, -seg.half, -seg.half * 0.5]) { if (t > right || t < left) continue; const f = this.driver.free(c, t) - Math.abs(t) * 0.5; if (f > best) { best = f; line = t; } }
    if (Math.abs(line) > 0.1) { c.passing = NOBODY; c.passAim = line; c.passFor = 1.2; } else c.passing = null;
  }

  // ---- Two wheels ----

  /** Finds the quickest line through a queue: up the kerb, or between the lanes for the bolder ones. */
  private filter(c: Car): void {
    const seg = c.plan[0].lane ? c.plan[0] : (c.plan[1] ?? c.plan[0]), free = seg.free(-1, c.s, c.s + 12), kerb = Math.min(0, Math.max(-(free - 0.65), -1.45)); if (!seg.lane) return;
    if (!c.lead || c.leadGap > 14 || c.leadV > c.cruise - 1.5 || c.halt) { if (c.filterFor > 0) c.filterFor -= BEAT; else c.line = clamp(c.line + (kerb + c.habit - c.line) * 0.1, -2, 2); return; }
    const bold = c.kind === 'moped' || c.temper.cheek > 0.5, was = c.line; let best = this.driver.free(c, was) + 3, line = was;
    // Never up the inside of someone turning left, unless you are that sort of cyclist.
    const hook = c.temper.cheek < 0.85 && c.lead !== this.sc.host.cab ? this.driver.turning(c.lead as Car, 16) : 0;
    const mid = Math.min(seg.half, seg.centre - c.hw - 0.08), tries = bold ? [kerb, -seg.half, 0, mid] : [kerb, -seg.half * 0.7, mid];
    for (const t of tries) { if ((hook < 0 && t < -0.3) || (hook > 0 && t > 0.3) || t < -(free - 0.45) || t > Math.min(seg.rightRoom, seg.centre) - c.hw - 0.05) continue; const f = this.driver.free(c, t); if (f > best) { best = f; line = t; } }
    if (line !== was) { c.line = line; c.filterFor = 2.5; }
    else if (c.wait > 3 && c.leadGap < 1.6 && c.shuffle <= 0 && this.obstacle(c, c.lead)) this.driver.walkAside(c, 1);
  }

  // ---- Lamps ----

  private indicate(c: Car): void {
    if (c.shock > 0) { c.indicator = 2; return; }
    if (c.script?.lead !== undefined && c.slow === 0 && c.slowFor > 0) { c.indicator = 2; return; }
    const h = c.halt; if (h?.stopped) { c.indicator = h.kind === 'bus' ? (h.stay < 1.5 ? 1 : 0) : h.kind === 'think' || h.kind === 'rank' ? 0 : 2; return; }
    if (c.temper.cheek > 0.72 && hash01(c.id, 5) < 0.5) { c.indicator = 0; return; } // the sort who never does
    if (h && h.kind !== 'think' && this.driver.distTo(c, h.seg, h.s) < 28) { c.indicator = -1; return; }
    if (c.want) { c.indicator = (c.want.lane?.index ?? 0) < (c.plan[0].lane?.index ?? 0) ? -1 : 1; return; }
    if (c.passing && c.passFor < 2) { c.indicator = c.passAim > c.lat ? 1 : -1; return; }
    let d = -c.s - c.nose; for (const p of c.plan) { if (d > 32) break; if (p.link && p.link.turn !== 'straight') { c.indicator = p.link.turn === 'left' ? -1 : 1; return; } d += p.len; }
    c.indicator = 0;
  }
}
