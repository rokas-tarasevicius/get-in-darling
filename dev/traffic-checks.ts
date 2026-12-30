import { Surface, wrapAngle, type SimWorld } from '../src/contracts';
import type { Streets } from '../src/sim/traffic/api';
import { boxGap, pointBox } from '../src/sim/traffic/geom';
import { CAB } from '../src/sim/vehicle/spec';
import { TICK } from '../src/sim/world';
import { UP, lightFor, type Plan } from './traffic-map';

export type ProblemKind = 'overlap' | 'person under a vehicle' | 'jumped' | 'spun' | 'off the road' | 'in a building' | 'wrong way' | 'ran a red' | 'drove over the green man' | 'appeared in sight' | 'vanished in sight';
/** Something that should not happen on a real street. `ids` are vehicles, 0 is the player's cab. */
export interface Problem { kind: ProblemKind; time: number; text: string; x: number; z: number; ids: number[] }
interface Body { id: number; kind: string; x: number; y: number; z: number; heading: number; length: number; width: number }
export interface Pair { a: Body; b: Body; /** Metres they are inside one another. */ depth: number }
interface Seen { x: number; y: number; z: number; h: number; speed: number; kind: string; lane: number; edge: number; /** Seconds without moving. */ still: number; tick: number }

/** Touching by less than this is paint, not a crash. */
const TOUCH = 0.04;

/** Watches every vehicle the way a suspicious person would, and writes down what looks wrong. Costs nothing to the sim: it runs outside the timed part. */
export class Checks {
  readonly problems: Problem[] = []; readonly totals = new Map<ProblemKind, number>();
  /** Nobody real is driving, so there is nothing to complain about. */ mute = false;
  pairs: Pair[] = []; under: { ped: number; vehicle: number; x: number; z: number }[] = []; offRoad = new Set<number>();
  private readonly seen = new Map<number, Seen>(); private readonly open = new Map<string, number>(); private freshUntil = 1; private readonly backwards = new Set<number>(); private readonly was = new Map<number, { x: number; z: number }>(); /** When each green man near a vehicle came on. */ private readonly walk = new Map<number, number>();
  constructor(private readonly w: SimWorld, private readonly streets: Streets | null, private readonly plan: Plan, private readonly tell: (p: Problem) => void) {}

  /** The cab was moved: everything about to appear is meant to. */
  reset(): void { this.seen.clear(); this.was.clear(); this.open.clear(); this.pairs = []; this.under = []; this.offRoad.clear(); this.freshUntil = this.w.time + 1; }
  /** Seconds this vehicle has stood still. */
  still(id: number): number { return this.seen.get(id)?.still ?? 0; }
  /** Everything that has stood still for `seconds` or more, longest first. */
  waiting(seconds: number): { id: number; kind: string; seconds: number; x: number; z: number }[] { const out = []; for (const [id, s] of this.seen) if (s.still >= seconds) out.push({ id, kind: s.kind, seconds: s.still, x: s.x, z: s.z }); return out.sort((a, b) => b.seconds - a.seconds); }

  tick(): void {
    const { w } = this, fresh = w.time < this.freshUntil, dt = TICK;
    for (const v of w.vehicles) {
      const s = this.seen.get(v.id);
      if (!s) {
        this.seen.set(v.id, { x: v.x, y: v.y, z: v.z, h: v.heading, speed: v.speed, kind: v.kind, lane: v.lane, edge: v.edge, still: 0, tick: w.tick });
        const d = fresh ? -1 : this.inSight(v.x, v.z); if (d >= 0) this.report('appeared in sight', `${v.kind} ${v.id} appeared ${d.toFixed(0)} m from the cab`, v, [v.id]);
        continue;
      }
      const moved = Math.hypot(v.x - s.x, v.z - s.z), turned = Math.abs(wrapAngle(v.heading - s.h));
      if (moved > Math.max(Math.abs(v.speed), Math.abs(s.speed)) * dt * 1.6 + 0.3) this.report('jumped', `${v.kind} ${v.id} jumped ${moved.toFixed(1)} m`, v, [v.id]);
      else if (turned > 0.22) this.report('spun', `${v.kind} ${v.id} turned ${((turned * 180) / Math.PI).toFixed(0)} degrees in one tick`, v, [v.id]);
      if (s.lane >= 0 && v.lane !== s.lane && v.edge !== s.edge && !v.siren) {
        const g = w.map.graph, k = g.lanes[s.lane]?.links.find((l) => l.signal >= 0 && g.lanes[l.to]?.edge === v.edge);
        if (k && lightFor(w, k) === 'red') this.report('ran a red', `${v.kind} ${v.id} ran a red`, v, [v.id]);
      }
      s.still = moved < 0.004 && Math.abs(v.speed) < 0.15 ? s.still + dt : 0;
      s.x = v.x; s.y = v.y; s.z = v.z; s.h = v.heading; s.speed = v.speed; s.lane = v.lane; s.edge = v.edge; s.tick = w.tick;
    }
    if (this.seen.size > w.vehicles.length) for (const [id, s] of this.seen) if (s.tick < w.tick) { this.seen.delete(id); const d = fresh ? -1 : this.inSight(s.x, s.z); if (d >= 0) this.report('vanished in sight', `${s.kind} ${id} vanished ${d.toFixed(0)} m from the cab`, s, [id]); }
    if (this.mute) return;
    if (w.tick % 6 === 0) { this.touching(); this.greenMen(); }
    if (w.tick % 30 === 0) this.placement();
  }

  /** Metres from the cab if nothing solid is in between, else -1. */
  private inSight(x: number, z: number): number { const c = this.w.cab, d = Math.hypot(x - c.x, z - c.z); return d < 130 && !this.streets?.sight.blocked(c.x, c.z, x, z) ? d : -1; }

  /** Vehicles rolling over a signalled crossing that has been telling people to walk for a second and a half or more. */
  private greenMen(): void {
    const { w, was, walk } = this;
    for (const v of w.vehicles) {
      const p = was.get(v.id); if (!p) { was.set(v.id, { x: v.x, z: v.z }); continue; }
      if (v.speed > 1 && !v.siren) for (const c of this.plan.crossingsIn(v.x - 16, v.z - 16, v.x + 16, v.z + 16)) {
        if (c.signal < 0) continue; if (w.pedSignal?.(c.id) !== 'walk') { walk.delete(c.id); continue; }
        const since = walk.get(c.id); if (since === undefined) { walk.set(c.id, w.time); continue; }
        const side = (x: number, z: number): number => (c.bx - c.ax) * (z - c.az) - (c.bz - c.az) * (x - c.ax), dx = v.x - p.x, dz = v.z - p.z, end = (x: number, z: number): number => dx * (z - p.z) - dz * (x - p.x);
        if (w.time - since > 1.5 && side(p.x, p.z) * side(v.x, v.z) < 0 && end(c.ax, c.az) * end(c.bx, c.bz) < 0) this.report('drove over the green man', `${v.kind} ${v.id} drove over crossing ${c.id} on the green man`, v, [v.id]);
      }
      p.x = v.x; p.z = v.z;
    }
    if (was.size > w.vehicles.length * 3 + 50) was.clear();
  }

  private touching(): void {
    const { w } = this, c = w.cab, all: Body[] = [{ id: 0, kind: 'your cab', x: c.x, y: c.y, z: c.z, heading: c.heading, length: CAB.length, width: CAB.width }, ...w.vehicles]; this.pairs = []; this.under = [];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j], r = (a.length + b.length) / 2; if (Math.abs(a.x - b.x) > r || Math.abs(a.z - b.z) > r || Math.abs(a.y - b.y) > 2.5) continue;
      const gap = boxGap(a.x, a.z, a.heading, a.length / 2, a.width / 2, b.x, b.z, b.heading, b.length / 2, b.width / 2); if (gap > -TOUCH) continue;
      this.pairs.push({ a, b, depth: -gap }); this.once('overlap', `${a.id}/${b.id}`, `${a.id ? `${a.kind} ${a.id}` : a.kind} and ${b.kind} ${b.id} overlap by ${(-gap).toFixed(2)} m`, { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, [a.id, b.id]);
    }
    for (const p of w.peds) {
      if (p.anim === 'enter' || p.anim === 'exit' || p.anim === 'sit') continue;
      for (const v of all) {
        if (Math.abs(v.x - p.x) > 7 || Math.abs(v.z - p.z) > 7 || Math.abs(v.y - p.y) > 2.2 || pointBox(p.x, p.z, v.x, v.z, v.heading, v.length / 2 - 0.05, v.width / 2 - 0.05) > 0) continue;
        this.under.push({ ped: p.id, vehicle: v.id, x: p.x, z: p.z }); this.once('person under a vehicle', `${v.id}:${p.id}`, `person ${p.id} is inside ${v.id ? `${v.kind} ${v.id}` : v.kind}`, p, [v.id]);
      }
    }
  }

  /** Off the tarmac because it left its road, and not because the map lays paving there. */
  private strayed(v: { x: number; y: number; z: number }): boolean { const g = this.w.map.graph, n = g.nearestEdge(v.x, v.z, { hintY: v.y, maxDist: 30 }); return !n || n.dist > g.edges[n.edge].width / 2; }

  private placement(): void {
    const { map, vehicles } = this.w; this.offRoad.clear();
    for (const v of vehicles) {
      if (v.y - map.terrain(v.x, v.z) < UP) {
        const b = map.bounds, s = map.surface(v.x, v.z), off = v.x > b.minX && v.x < b.maxX && v.z > b.minZ && v.z < b.maxZ && (s === Surface.Pavement || s === Surface.Plaza || s === Surface.Grass || s === Surface.Water || s === Surface.None); // roads run on past the edge of the map
        if (off && this.strayed(v)) { this.offRoad.add(v.id); const inside = this.streets?.sight.solid(v.x, v.z); this.once(inside ? 'in a building' : 'off the road', `off${v.id}`, `${v.kind} ${v.id} is ${inside ? 'in a building' : s === Surface.None ? 'off the map' : `on the ${Surface[s].toLowerCase()}`}`, v, [v.id]); }
      }
      const l = map.graph.lanes[v.lane], p = l?.pts; if (!p || v.speed < 1 || l.length < 10) continue; // a stub has no direction worth the name
      let best = Infinity, h = v.heading; for (let i = 3; i < p.length; i += 3) { const d = Math.hypot((p[i] + p[i - 3]) / 2 - v.x, (p[i + 2] + p[i - 1]) / 2 - v.z); if (d < best) { best = d; h = Math.atan2(p[i] - p[i - 3], p[i - 1] - p[i + 2]); } }
      const wrong = Math.abs(wrapAngle(h - v.heading)) > 2.1, turning = !this.backwards.has(v.id); if (wrong) this.backwards.add(v.id); else this.backwards.delete(v.id);
      if (wrong && !turning) this.once('wrong way', `way${v.id}`, `${v.kind} ${v.id} is facing the wrong way in lane ${v.lane}`, v, [v.id]);
    }
  }

  /** Reports something that lasts only when it starts. */
  private once(kind: ProblemKind, key: string, text: string, at: { x: number; z: number }, ids: number[]): void { const last = this.open.get(key); this.open.set(key, this.w.time); if (last === undefined || this.w.time - last > 2) this.report(kind, text, at, ids); }
  private report(kind: ProblemKind, text: string, at: { x: number; z: number }, ids: number[]): void {
    if (this.mute) return; const p: Problem = { kind, time: this.w.time, text, x: at.x, z: at.z, ids }; this.totals.set(kind, (this.totals.get(kind) ?? 0) + 1);
    this.problems.push(p); if (this.problems.length > 400) this.problems.shift(); this.tell(p);
  }
}
