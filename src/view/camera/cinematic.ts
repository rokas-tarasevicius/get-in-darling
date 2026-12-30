import { forwardX, forwardZ, headingOf, wrapAngle, type P3, type RoadEdge, type SimMap } from '../../contracts';
import { createRng, hashString, type Rng } from '../../sim/rng';
import type { Chase, Drive, Wish } from './chase';
import { mounted } from './onboard';
import type { CameraPose } from './rig';
import { Spring, clamp } from './spring';
import type { Walls } from './walls';

const DEG = Math.PI / 180;
/** The first five are chosen. The last is the ordinary chase camera, for when nothing better has a view. */
export type Shot = 'kerb' | 'lens' | 'tracking' | 'high' | 'wheel' | 'follow';
const SHOTS: readonly Shot[] = ['kerb', 'lens', 'tracking', 'high', 'wheel'];
/** How long each may run, in seconds. */
const LIFE: Record<Shot, readonly [number, number]> = { kerb: [5, 9], lens: [5, 9], tracking: [5, 8], high: [6, 9], wheel: [4, 5.5], follow: [4, 6] };

interface Spot { x: number; y: number; z: number; dx: number; dz: number; width: number; /** Where the cab is across the road: metres right of the middle. */ cab: number }
const pointOn = (e: RoadEdge, t: number): { x: number; y: number; z: number; dx: number; dz: number } => {
  const p = e.pts; let left = Math.max(0, t);
  for (let i = 3; ; i += 3) {
    const dx = p[i] - p[i - 3], dz = p[i + 2] - p[i - 1], l = Math.hypot(dx, dz) || 1e-9;
    if (left <= l || i + 3 >= p.length) { const f = Math.min(1, left / l); return { x: p[i - 3] + dx * f, y: p[i - 2] + (p[i + 1] - p[i - 2]) * f, z: p[i - 1] + dz * f, dx: dx / l, dz: dz / l }; }
    left -= l;
  }
};
/** Places on the road in front of the cab, so many metres on, nearest first, going straight on at junctions. Where the road ends, so does the list, with the end itself. */
const roadAhead = (map: SimMap, c: Drive, metres: readonly number[]): Spot[] => {
  const { nodes, edges } = map.graph, near = map.graph.nearestEdge(c.x, c.z, { maxDist: 12, hintY: c.y }), out: Spot[] = []; if (!near) return out;
  let e = edges[near.edge], t = near.t, gone = 0; const first = pointOn(e, t); let dir = first.dx * forwardX(c.heading) + first.dz * forwardZ(c.heading) < 0 ? -1 : 1;
  const cab = near.dist * (near.side === 'right' ? 1 : -1) * dir, spot = (m: number): Spot => { const p = pointOn(e, t + dir * m); return { x: p.x, y: p.y, z: p.z, dx: p.dx * dir, dz: p.dz * dir, width: e.width, cab }; };
  for (let hop = 0; hop < 16; hop++) {
    const room = dir > 0 ? e.length - t : t; while (out.length < metres.length && metres[out.length] <= gone + room) out.push(spot(metres[out.length] - gone));
    if (out.length === metres.length) return out;
    const end = spot(room), node = nodes[dir > 0 ? e.b : e.a]; let best = 0.6, next: RoadEdge | null = null, way = 1;
    for (const id of node.edges) if (id !== e.id) { const o = edges[id], w = o.a === node.id ? 1 : -1, q = pointOn(o, w > 0 ? 0 : o.length), s = (q.dx * end.dx + q.dz * end.dz) * w; if (s > best) { best = s; next = o; way = w; } }
    if (!next) { out.push(end); return out; }
    e = next; dir = way; t = dir > 0 ? 0 : e.length; gone += room;
  }
  return out;
};

/** Films the cab by itself: picks a shot that can see it, holds it a few seconds, and cuts when the time is up or the cab is lost. */
export class Director {
  shot: Shot | null = null; /** Height of the road the camera belongs to: its own on a tripod, otherwise the cab's. */ road = 0;
  private rng: Rng | null = null;
  /** How long this shot has run. */ age = 0; private life = 0; private lost = 0; private blink = 0; private side = 1; private forced = false; private wish: Wish = { orbit: 0, lift: 0, back: false, aspect: 16 / 9, distance: 1, fov: 0, slow: 1 };
  private readonly at: P3 = { x: 0, y: 0, z: 0 };
  private readonly pan = new Spring(); private readonly tilt = new Spring(); private readonly zoom = new Spring(); private readonly level = new Spring();
  constructor(private readonly walls: Walls, private readonly chase: Chase) {}

  /** Start again with a new shot. */
  cut(c: Drive, aspect: number): void { this.wish.aspect = aspect; this.next(c); }

  step(c: Drive, aspect: number, dt: number): void {
    this.wish.aspect = aspect; this.age += dt;
    if (!this.shot || this.age > this.life || this.lost > 0.22) this.next(c); else this.move(this.shot, c, dt);
  }

  private next(c: Drive): void {
    // A different film for every place it starts, and the same one if the drive is the same.
    const rng = (this.rng ??= createRng(hashString(`${c.x.toFixed(1)} ${c.z.toFixed(1)}`))), last = this.shot, order = SHOTS.filter((s) => s !== last).map((s) => ({ s, k: rng() })).sort((a, b) => a.k - b.k);
    this.forced = false;
    for (const { s } of order) if (this.start(s, c)) { this.begin(s); return; }
    this.forced = true; const s = last === 'follow' ? 'high' : 'follow'; this.start(s, c); this.begin(s);
  }
  private begin(s: Shot): void { this.shot = s; this.age = this.lost = this.blink = 0; this.life = this.rng!.range(...LIFE[s]); }

  /** Sets a shot up. False if it would not see the cab, now or in a moment. */
  private start(s: Shot, c: Drive): boolean {
    const { wish, walls } = this, rng = this.rng!, pace = Math.hypot(c.vx, c.vz); this.side = rng.chance(0.5) ? 1 : -1;
    if (s === 'kerb') {
      for (let i = 0; i < 6; i++) if (this.tripod(c, clamp(pace * rng.range(1.5, 2.8), 10, 34), rng.range(0.9, 2), rng.pick([0.4, 1.2, 1.7]), Math.max(2.6, pace / 3))) { this.move(s, c, 0); return true; }
      return false;
    }
    if (s === 'lens') {
      for (const far of [rng.range(70, 100), 62, 45]) if (this.tripod(c, far, rng.range(-1.2, 1.2), rng.range(1.5, 2.4), 0) && Math.hypot(this.at.x - c.x, this.at.z - c.z) > 34) { this.move(s, c, 0); return true; }
      return false;
    }
    if (s === 'wheel') {
      for (let i = 0; i < 2; i++, this.side *= -1) { this.move(s, c, 0); if (this.clearRun(c)) return true; }
      return false;
    }
    this.road = c.y;
    if (s === 'tracking') {
      // Far round to the side if there is room there, or else nearly straight ahead, between the parked cars.
      for (const share of [1, 0.55, 0.3, 0.12]) {
        Object.assign(wish, { orbit: this.side * rng.range(0.2, 0.75) * share, lift: -0.42, back: true, distance: rng.range(1, 1.4), fov: -14, slow: 1.6 }); this.side *= -1;
        this.chase.cut(c, wish); this.chase.where(true, this.at); if (this.chase.length(true) > 0.75 && this.clearRun(c)) return true;
      }
      return false;
    }
    Object.assign(wish, s === 'high' ? { orbit: this.forced ? 0 : this.side * rng.range(0.05, 0.35), lift: 0.32, back: false, distance: 2.8, fov: -20, slow: 2.6 } : { orbit: 0, lift: 0, back: false, distance: 1, fov: 0, slow: 1 });
    this.chase.cut(c, wish); return this.chase.length(false) > 0.75;
  }

  /** Whether the lens, carried along with the cab the way it is now, would miss everything for as long as the shortest take, parked cars and lamp posts too, and see the cab past them. */
  private clearRun(c: Drive): boolean {
    const { walls, at } = this, sin = Math.sin(c.heading), cos = Math.cos(c.heading), dx = at.x - c.x, dz = at.z - c.z, on = dx * sin - dz * cos, side = dx * cos + dz * sin, up = at.y - c.y, far = Math.hypot(c.vx, c.vz) * 4;
    const good = (lens: P3, x: number, y: number, z: number, room: number): boolean => walls.roomFor(lens.x, lens.z, lens.y - 0.3, lens.y + 0.3, room) && walls.sees(lens, { x, y: y + 1, z }, true);
    return good(at, c.x, c.y, c.z, 0.6) && roadAhead(walls.map, c, Array.from({ length: Math.ceil(far / 2) }, (_, i) => 2 + i * 2)).every((s) => {
      const x = s.x - s.dz * s.cab, z = s.z + s.dx * s.cab; return good({ x: x + s.dx * on - s.dz * side, y: s.y + up, z: z + s.dz * on + s.dx * side }, x, s.y, z, 0.4);
    });
  }

  /** Puts the camera on a tripod beside the road ahead: `off` metres outside the kerb and `up` metres high, if there is room and a view. */
  private tripod(c: Drive, metres: number, off: number, up: number, wide: number): boolean {
    const { walls, at } = this, way = roadAhead(walls.map, c, [0, 0.2, 0.4, 0.6, 0.8, 1].map((k) => k * metres)), s = way[way.length - 1]; if (!s) return false;
    for (let i = 0; i < 2; i++, this.side *= -1) {
      const right = this.side * (s.width / 2 + off), x = s.x - s.dz * right, z = s.z + s.dx * right, y = walls.floor(x, z, s.y);
      if (Math.abs(right - s.cab) < wide || Math.abs(y - s.y) > 1 || !walls.roomFor(x, z, y, y + up, 0.5)) continue;
      at.x = x; at.y = y + up; at.z = z; this.road = y;
      // A parked car may hide the cab once on its way here, but not a whole row of them, and never a building.
      let lost = this.hidden(c.x, c.y, c.z); for (const q of way) if (lost < 1) lost += this.hidden(q.x - q.dz * q.cab, q.y, q.z + q.dx * q.cab) * 1.5; if (lost < 1) return true;
    }
    return false;
  }

  /** 0 when the lens has a clear view of a cab standing here, 1 when a building or the ground is in the way, in between when it is only a parked car. */
  private hidden(x: number, y: number, z: number): number { const { walls, at } = this; return walls.sees(at, { x, y: y + 1, z }, true) ? 0 : walls.sees(at, { x, y: y + 1.7, z }) ? 0.4 : 1; }

  private move(s: Shot, c: Drive, dt: number): void {
    const { at } = this;
    if (s === 'kerb' || s === 'lens') {
      const far = Math.hypot(at.x - c.x, at.z - c.z), size = s === 'kerb' ? 4.4 : 4.8;
      this.aim(c.x + forwardX(c.heading) * 0.6, c.y + 0.9, c.z + forwardZ(c.heading) * 0.6, 0.22, dt);
      this.focus(clamp((2 * Math.atan(size / 2 / far)) / DEG, s === 'kerb' ? 13 : 5, s === 'kerb' ? 56 : 22), dt);
      this.look(c, dt, far > 110 || far < (s === 'lens' ? 7 : 2));
      return;
    }
    this.road = c.y;
    if (s === 'wheel') {
      // Bolted on behind the front wheel, looking along the side of the cab.
      if (dt) this.level.step(c.y, 0.12, dt); else this.level.settle(c.y);
      mounted(c, c.pitch, c.roll / 2, this.side * 1.52, 0.46, -0.35, at); at.y += clamp(this.level.x - c.y, -0.05, 0.05);
      if (dt) { this.pan.track(this.pan.x + wrapAngle(c.heading - this.side * 0.13 - this.pan.x), 0.12, dt); this.tilt.step(c.pitch - 0.02, 0.15, dt); } else { this.pan.settle(c.heading - this.side * 0.13); this.tilt.settle(c.pitch - 0.02); }
      this.focus(52, dt); if (!this.fits(c)) this.lost = 1;
      return;
    }
    if (s === 'high' && !this.forced) this.wish.orbit += this.side * 0.035 * dt;
    if (dt) this.chase.step(c, this.wish, dt);
    if (this.forced) return;
    this.chase.where(this.wish.back, at); if (this.chase.length(this.wish.back) < 0.5 || !this.fits(c)) this.lost = 1; else this.look(c, dt, false);
  }
  /** Whether there is room for a moving lens where it is and a moment from now. */
  private fits(c: Drive): boolean { const { walls, at } = this; return [0, 0.12].every((t) => walls.roomFor(at.x + c.vx * t, at.z + c.vz * t, at.y - 0.25, at.y + 0.25, 0.3)); }
  /** Every so often, check that the cab can still be seen. `spoilt` says the shot is no good for another reason. */
  private look(c: Drive, dt: number, spoilt: boolean): void { this.blink += dt; if (this.blink > 0.08) { const gone = spoilt ? 1 : this.hidden(c.x, c.y, c.z); this.lost = gone ? this.lost + gone * this.blink : 0; this.blink = 0; } }

  private aim(x: number, y: number, z: number, time: number, dt: number): void {
    const dx = x - this.at.x, dz = z - this.at.z, pan = headingOf(dx, dz), tilt = Math.atan2(y - this.at.y, Math.hypot(dx, dz));
    if (dt) { this.pan.track(this.pan.x + wrapAngle(pan - this.pan.x), time, dt); this.tilt.track(tilt, time, dt); } else { this.pan.settle(pan); this.tilt.settle(tilt); }
  }
  private focus(fov: number, dt: number): void { if (dt) this.zoom.step(fov, 0.5, dt); else this.zoom.settle(fov); }

  view(out: CameraPose): void {
    if (this.shot === 'tracking' || this.shot === 'high' || this.shot === 'follow') { this.chase.view(this.wish, out); return; }
    out.x = this.at.x; out.y = this.at.y; out.z = this.at.z; out.heading = this.pan.x; out.pitch = this.tilt.x; out.roll = 0; out.near = 0.1;
    out.fov = (2 * Math.atan(Math.tan((this.zoom.x * DEG) / 2) * (this.wish.aspect < 1.3 ? Math.sqrt(1.3 / this.wish.aspect) : 1))) / DEG;
  }
}
