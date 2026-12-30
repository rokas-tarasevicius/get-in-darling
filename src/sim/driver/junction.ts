import { forwardX, forwardZ, type LaneLink, type Ped, type RoadGraph, type SignalColour, type SimWorld, type Vehicle } from '../../contracts';
import { CAB } from '../vehicle/spec';
import { HALF, MID, NOSE, STEP, TAIL, headingAt, nearest, resample, type Line, type Path } from './path';
import type { Leg, Mark, Survey } from './road';
import type { SpeedPlan, Style } from './speed';
import { timeTo } from './traffic';

/** Someone else's way through a junction that has priority over ours. */
interface Foe { line: Line; /** Index on `line` where it meets our path, and metres until it is clear of it. */ meet: number; across: number; /** Where our back axle is when the nose goes in and the tail comes out. */ into: number; out: number; merge: boolean }
/** A place we may have to stop, in metres along the leg's path. All are positions of the back axle. */
export interface Gate { mark: Mark; /** Nose just behind the line. */ line: number; /** Tail clear of the junction. */ out: number; foes: Foe[] | null; /** Over the line, or bound to be: too late to stop for a light. */ gone: boolean; /** Seconds spent standing here for vehicles with priority, for people, and for the way out to clear. */ waited: number; held: number; full: number; /** Seconds left of having decided to go: a driver who pulls out does not change their mind over nothing. */ going: number; /** World time the light went green or amber, or -1. */ green: number; amber: number }

const arriving = new WeakMap<RoadGraph, Map<number, LaneLink[]>>();
/** Links that lead into a lane. */
const into = (g: RoadGraph, lane: number): LaneLink[] => { let m = arriving.get(g); if (!m) { m = new Map(); for (const l of g.links) { const a = m.get(l.to); if (a) a.push(l); else m.set(l.to, [l]); } arriving.set(g, m); } return m.get(lane) ?? []; };

/** The marks of a survey that lie on a leg, as places along its path. */
export function gatesOn(road: Survey, leg: Leg): Gate[] {
  const out: Gate[] = [], { on, path } = leg, first = on[0], last = on[path.n - 1]; let i = 0;
  const at = (k: number): number => { while (i < path.n - 1 && on[i] < k) i++; while (i > 0 && on[i - 1] >= k) i--; return i * STEP; };
  for (const m of road.marks) { if (m.to <= first || m.at < first - 2 || m.at > last) continue; const line = at(m.at) - CAB.length / 2 - 0.5; out.push({ mark: m, line, out: (m.to > last ? path.n * STEP : at(m.to)) + CAB.length / 2, foes: null, gone: false, waited: 0, held: 0, full: 0, going: 0, green: -1, amber: -1 }); }
  return out;
}

/** How near two paths may pass before the vehicles on them would touch. */
const WIDE = HALF + 1.35;
/** Works out where the vehicles we must give way to come from and where they cross our path. */
function foesOf(g: RoadGraph, link: LaneLink, path: Path, gate: Gate): Foe[] {
  const i0 = Math.max(0, Math.floor((gate.line + MID) / STEP)), i1 = Math.min(path.n - 1, Math.ceil((gate.out + 8) / STEP)), out: Foe[] = [];
  for (const id of link.yieldTo) {
    const q = g.links[id], lane = g.lanes[q.from], pts: number[] = [], add = (p: ArrayLike<number>): void => { for (let i = 0; i < p.length; i += 3) { const n = pts.length; if (!n || Math.hypot(p[i] - pts[n - 3], p[i + 2] - pts[n - 1]) > 0.05) pts.push(p[i], p[i + 1], p[i + 2]); } };
    // Short lanes near junctions do not give enough warning, so look back up the road as well.
    let have = lane.length, l = lane; const back: ArrayLike<number>[] = [q.pts, lane.pts]; for (let k = 0; have < 70 && k < 4; k++) { const from = into(g, l.id), via = from.find((f) => f.turn === 'straight') ?? from[0]; if (!via) break; l = g.lanes[via.from]; back.push(via.pts, l.pts); have += via.length + l.length; }
    for (let k = back.length - 1; k >= 0; k--) add(back[k]); const line = resample(pts), start = Math.max(0, line.n - 1 - Math.round((q.length + 4) / STEP));
    let a = -1, b = -1, near = Infinity, far = -1; for (let i = start; i < line.n; i += 2) { const j = nearest(path, line.x[i], line.z[i], i0, i1, 6); if (Math.hypot(path.x[j] - line.x[i], path.z[j] - line.z[i]) < WIDE) { if (a < 0) a = i; b = i; near = Math.min(near, j); far = Math.max(far, j); } } if (a < 0) continue;
    const merge = q.to === link.to; out.push({ line, meet: a, across: (b - a) * STEP, into: near * STEP - NOSE, out: (merge ? Math.min(far, near + 12) : far) * STEP + TAIL, merge });
  }
  return out;
}

/** What a junction asks of us: where to stop, or Infinity to carry on, and why. */
export interface Ruling { stop: number; why: string }

/** Reads junctions the way a driver does: lights, who has priority, who is on the crossing. */
export class Junctions {
  gates: Gate[] = []; /** When each vehicle near a junction came to a stand. */ private readonly stood = new Map<number, number>(); private readonly ruling: Ruling = { stop: Infinity, why: '' };
  constructor(private readonly world: SimWorld, private readonly style: Style, private readonly signals: boolean) {}
  reset(road: Survey, leg: Leg): void { this.gates = gatesOn(road, leg); this.path = leg.path; this.stood.clear(); }
  /** The leg has grown: add what is new, keep what we know about the rest, and forget what is well behind `s`. */
  extend(road: Survey, leg: Leg, s: number): void { const old = new Map(this.gates.map((g) => [g.mark, g])); this.gates = gatesOn(road, leg).filter((g) => g.out > s - 20).map((g) => { const was = old.get(g.mark); return was && was.out <= g.out + 1 ? was : g; }); this.path = leg.path; }
  /** Extra acceleration to use at `s`: having waited a while for a gap, do not dawdle in it. */
  haste(s: number): number { for (const g of this.gates) if (g.waited > 1 && s > g.line - 1 && s < g.out) return 2.4 * Math.min(1, g.waited / 15); return 0; }
  /** The next place where traffic waits its turn: a light, a give way or a zebra, or with `any` a junction of any kind. */
  next(s: number, any = false): Gate | null { for (const g of this.gates) if (s < g.line + 2 && (g.mark.kind === 'junction' ? any || g.mark.signal >= 0 || !!g.mark.link?.yieldTo.length : g.mark.signal >= 0 || g.mark.crossing?.kind === 'zebra')) return g; return null; }

  colour(m: Mark): SignalColour {
    if (m.kind === 'crossing') { const { world } = this, ped = world.pedSignal && m.crossing ? world.pedSignal(m.crossing.id) : 'stop', group = world.map.graph.signals[m.signal]; return ped === 'walk' ? 'red' : group && group.phases.length === 1 ? world.signal(m.signal, 0) : ped === 'clear' ? 'red' : 'green'; }
    let best: SignalColour = 'red'; for (const p of m.phases) { const c = this.world.signal(m.signal, p); if (c === 'green') return c; if (c === 'amber' || (c === 'red-amber' && best === 'red')) best = c; } return best;
  }

  /** Looks at everything within `look` metres of the back axle at `s`, moving at `v`. `firm` is the hardest we would brake for a light, and `full` where the queue beyond the junction starts, as a back axle position. */
  rule(path: Path, s: number, v: number, look: number, firm: number, plan: SpeedPlan, full: number, dt: number): Ruling {
    const { ruling, style, world } = this; ruling.stop = Infinity; ruling.why = '';
    for (const g of this.gates) {
      if (s > g.out || g.line - s > look) continue; const d = g.line - s, m = g.mark, want = (stop: number, why: string): void => { if (stop < ruling.stop) { ruling.stop = stop; ruling.why = why; } };
      if (d < -1.1 && (v > 0.5 || d < -4)) g.gone = true; // standing with the nose just over the line still counts as waiting at it
      if (m.signal >= 0 && this.signals && !g.gone) {
        const c = this.colour(m), group = world.map.graph.signals[m.signal];
        if (c === 'green') { if (g.green < 0) g.green = world.time; g.amber = -1; }
        else {
          g.green = -1; if (c === 'amber') {
            if (g.amber < 0) g.amber = world.time; const lasts = group?.phases[m.phases[0] ?? 0]?.amber ?? 3, left = lasts - (world.time - g.amber) - 0.35, need = (v * v) / (2 * Math.max(0.1, d));
            if (need > firm && (plan.seconds(s, g.line, v) < left || need > 1.6 * firm)) g.gone = true; else want(g.line, 'amber light');
          } else want(g.line, 'red light');
        }
      }
      if (m.kind === 'junction' && m.link && m.link.yieldTo.length && d < 45) { const at = this.giveWay(path, g, m.link, s, v); g.going = at === Infinity ? (v < 1.5 && g.waited > 0 && g.going <= 0 ? 3 : g.going - dt) : 0; if (at < Infinity) { want(at, 'giving way'); if (v < 0.4 && at - s < 2) g.waited += dt; } }
      if (m.kind === 'crossing' && d < 40 && d > -0.6 && this.people(g, s, v)) { want(g.line, 'people crossing'); if (v < 0.4) g.held += dt; }
      // Do not stop in the middle of a junction because the way out is full.
      if (m.kind === 'junction' && !g.gone && d > -0.9 && full > g.line + 1 && full < g.out && g.full < 15) { want(g.line, 'no room beyond the junction'); if (v < 0.4) g.full += dt; }
    }
    return ruling;
  }

  /** Where to wait for vehicles with priority, or Infinity if there is a gap we can use. As patience runs out a smaller gap will do, taken with a heavier foot; after a good while we expect others to lift off for us. */
  private giveWay(path: Path, g: Gate, link: LaneLink, s: number, v: number): number {
    const { world, style } = this, foes = (g.foes ??= foesOf(world.map.graph, link, path, g)); let first = Infinity, blocked = false;
    const keen = Math.min(1, g.waited / 15), pushy = g.waited > 45, margin = g.going > 0 ? -0.4 : style.margin * (1 - 0.8 * keen), a = Math.min(4.5, style.accel * 0.85 + 2 * keen), slow = v < 1 && g.going <= 0 ? 0.3 : 0, y = path.y[Math.min(path.n - 1, Math.max(0, Math.round(g.line / STEP)))];
    for (const f of foes) { if (s + (v * v) / (2 * Math.max(5, style.brake)) > f.into + 0.8) continue; first = Math.min(first, f.into); // in their way already, or bound to be: the quicker through the better
      const mx = f.line.x[f.meet], mz = f.line.z[f.meet], t0 = timeTo(f.into - s, v, a, 6) + slow, t1 = timeTo(f.out - s, v, a, 7) + slow + (f.merge ? 0.8 : 0);
      for (const o of world.vehicles) if (Math.abs(o.x - mx) < 75 && Math.abs(o.z - mz) < 75 && Math.abs(o.y - y) < 3 && this.meets(f, o, t0, t1, margin, pushy)) { blocked = true; break; }
    }
    return blocked ? (first < g.line + 3 ? g.line : first - 0.7) : Infinity;
  }
  private meets(f: Foe, o: Vehicle, t0: number, t1: number, margin: number, pushy: boolean): boolean {
    const now = this.world.time; if (o.speed > 0.3) this.stood.delete(o.id); else { const since = this.stood.get(o.id); if (since === undefined) this.stood.set(o.id, now); else if (now - since > 1.6) return false; } // queueing, or waving us through
    const i = nearest(f.line, o.x, o.z, 0, f.line.n - 1, 8); if (Math.hypot(f.line.x[i] - o.x, f.line.z[i] - o.z) > 1.9) return false; const h = headingAt(f.line, i); if (forwardX(h) * forwardX(o.heading) + forwardZ(h) * forwardZ(o.heading) < 0.55) return false;
    const d = (f.meet - i) * STEP - o.length / 2, clear = d + f.across + o.length; if (clear < 0 || (o.speed < 1 && d > 2)) return false;
    if (pushy && d > 2 + (o.speed * o.speed) / 4.4) margin = -1; // far enough off to slow down for us without any fuss
    return Math.max(0, d) / Math.max(0.5, o.speed) < t1 + margin && clear / Math.max(1, o.speed) > t0 - 0.4;
  }
  /** Whether anyone is on a crossing, or about to step onto a zebra. */
  private people(g: Gate, s: number, v: number): boolean {
    const c = g.mark.crossing; if (!c || g.held > 12) return false; const dx = c.bx - c.ax, dz = c.bz - c.az, l = Math.hypot(dx, dz) || 1, soon = Math.max(1, (g.line - s) / Math.max(2, v)); if (g.mark.signal >= 0 && this.colour(g.mark) !== 'green') return false;
    for (const p of this.world.peds) {
      if (Math.abs(p.x - c.ax) > l + 3 || Math.abs(p.z - c.az) > l + 3) continue;
      const along = ((p.x - c.ax) * dx + (p.z - c.az) * dz) / l, off = Math.abs((p.x - c.ax) * dz - (p.z - c.az) * dx) / l; if (off > 2.2 || along < -1.5 || along > l + 1.5) continue;
      const walk = ((forwardX(p.heading) * dx + forwardZ(p.heading) * dz) / l) * p.speed, on = along > 0.1 && along < l - 0.1; if (on) { const mine = this.crossedAt(g, c.ax, c.az, dx / l, dz / l), then = along + walk * soon; if (Math.min(along, then) < mine + HALF + 1.2 && Math.max(along, then) > mine - HALF - 1.2) return true; }
      else if (c.kind === 'zebra' && this.style.hurry < 0.9 && isKeen(p, along < 0 ? walk : -walk, along < 0 ? dx : -dx, along < 0 ? dz : -dz)) return true;
    }
    return false;
  }
  /** How far along a crossing, kerb to kerb, our path goes over it. */
  private crossedAt(g: Gate, ax: number, az: number, ux: number, uz: number): number { const { path } = this, i = Math.min(path!.n - 1, Math.max(0, Math.round((g.line + NOSE + 2) / STEP))); return (path!.x[i] - ax) * ux + (path!.z[i] - az) * uz; }
  private path: Path | null = null;
}
/** Standing at the kerb of a zebra looking across, or walking up to it. */
const isKeen = (p: Ped, towards: number, dx: number, dz: number): boolean => towards > 0.3 || (p.anim === 'wait' && forwardX(p.heading) * dx + forwardZ(p.heading) * dz > 0);
