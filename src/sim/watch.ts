import { forwardX, forwardZ, headingOf, wrapAngle, type CabState, type Clock, type LaneLink, type Ped, type SimMap, type TrafficSystem, type WeatherState } from '../contracts';
import { cabKit } from '../contracts';
import { sunHeight } from './clock';
import type { EventQueue } from './events';
import { CAB } from './vehicle/spec';

const MPH = 2.23694;
interface StopLine { x: number; y: number; z: number; /** Direction of travel over it. */ dx: number; dz: number; half: number; node: number; links: LaneLink[]; /** How far the nose was past it, and on which tick. */ past: number; seen: number }

/** Notices what the cab is doing in the streets: which road it is on, red lights, cameras, bus lanes, close shaves. Also works the lamps. */
export class Watcher {
  private street = -1; private onNew = 0; private wrong = 0; /** Seconds since last going the wrong way, once it has been said. */ private right = 0; private wrongSaid = false; private backed = 0; private busEdge = -1; private readonly lines: Map<number, StopLine[]>; private readonly shaved = new Map<number, number>(); private cameraSide: number[] = []; private turned = 0; private last = 0; private wants: -1 | 0 | 1 = 0; private tick = 0;
  constructor(private readonly map: SimMap, private readonly cab: CabState, private readonly clock: Clock, private readonly weather: WeatherState, private readonly events: EventQueue) { this.lines = this.layLines(); }

  step(dt: number, traffic: TrafficSystem, peds: readonly Ped[]): void {
    const { cab, map, events } = this, g = map.graph, speed = Math.hypot(cab.vx, cab.vz), edge = cab.edge >= 0 ? g.edges[cab.edge] : undefined; this.tick++;
    cab.headlights = !cabKit(cab).lightsOff && (sunHeight(this.clock) < 0.06 || this.weather.rain > 0.15 || this.weather.fog > 0.3 || this.weather.snow > 0.2);
    cab.dirt = Math.min(1, cab.dirt + speed * dt * (0.4 + 1.6 * this.weather.wet) * 0.00002); if (this.weather.rain > 0.5) cab.dirt = Math.max(0, cab.dirt - dt * 0.0006);
    cab.battery = Math.max(0, cab.battery - (speed * 0.9 + Math.max(0, cab.gLong) * speed * 14 + 2) * dt * 0.000012);
    this.indicators(dt);

    if (edge) {
      const along = this.alongEdge(edge.pts, cab.x, cab.z), dir = Math.cos(wrapAngle(headingOf(cab.vx, cab.vz) - along)) >= 0 ? 1 : -1, onIt = Math.abs(Math.cos(cab.heading - along)) > 0.8;
      // On a new street once the cab has gone 13 m along it. Crossing one does not count. An empty name is a road without one.
      if (edge.name !== this.street && (onIt || this.street < 0)) { this.onNew += speed * dt; if (this.onNew > 13 || this.street < 0) { this.street = edge.name; this.onNew = 0; events.emit('street', { name: g.names[edge.name], borough: g.boroughs[edge.borough] ?? '', postcode: edge.postcode, edge: edge.id }); } } else this.onNew = 0;
      this.backed = cab.speed < -0.3 ? this.backed + speed * dt : cab.speed > 0.3 ? 0 : this.backed; // backing up a few metres to a fare is allowed
      if (edge.oneway && dir < 0 && speed > 2 && onIt && (cab.speed > 0 || this.backed > 15)) { this.right = 0; this.wrong += dt; if (this.wrong > 1.4 && !this.wrongSaid) { this.wrongSaid = true; events.emit('wrongWay', { edge: edge.id }); } } else if (speed > 1) { this.wrong = 0; if ((this.right += dt) > 3) this.wrongSaid = false; }
      if (cab.surface === 2 && speed > 3) { if (this.busEdge !== edge.id) { this.busEdge = edge.id; events.emit('busLane', { edge: edge.id }); } } else if (this.busEdge !== edge.id) this.busEdge = -1;
    }
    this.stopLines(traffic);
    this.cameras(speed); if (this.tick % 3 === 0) this.closeShaves(speed, traffic, peds);
  }

  private alongEdge(p: Float32Array, x: number, z: number): number {
    let best = Infinity, h = 0;
    for (let i = 3; i < p.length; i += 3) { const dx = p[i] - p[i - 3], dz = p[i + 2] - p[i - 1], t = Math.max(0, Math.min(1, ((x - p[i - 3]) * dx + (z - p[i - 1]) * dz) / (dx * dx + dz * dz || 1))), d = (x - p[i - 3] - dx * t) ** 2 + (z - p[i - 1] - dz * t) ** 2; if (d < best) { best = d; h = Math.atan2(dx, -dz); } }
    return h;
  }
  /** Every stop line on the map, by 32 m square: the end of each lane that runs up to a signal. */
  private layLines(): Map<number, StopLine[]> {
    const g = this.map.graph, out = new Map<number, StopLine[]>();
    for (const l of g.lanes) {
      const e = g.edges[l.edge], links = l.links.filter((k) => k.signal >= 0); if (!links.length) continue;
      const p = l.line ?? l.pts, n = p.length, dx = p[n - 3] - p[n - 6], dz = p[n - 1] - p[n - 4], d = Math.hypot(dx, dz) || 1, line: StopLine = { x: p[n - 3], get y() { return l.pts[n - 2]; }, z: p[n - 1], dx: dx / d, dz: dz / d, half: e.width / Math.max(1, e.lanesFwd + e.lanesBack) / 2 + 0.4, node: (l.dir === 1 ? g.nodes[e.b] : g.nodes[e.a]).signal, links, past: NaN, seen: -9 };
      const key = Math.floor(line.x / 32) * 65536 + Math.floor(line.z / 32), at = out.get(key); if (at) at.push(line); else out.set(key, [line]);
    }
    return out;
  }
  /** Going over the line on red. A bumper over it is forgiven; a front axle and a bit is not. */
  private stopLines(traffic: TrafficSystem): void {
    const { cab, lines } = this; if (cab.speed < 0.3) return;
    const fx = forwardX(cab.heading), fz = forwardZ(cab.heading), nx = cab.x + fx * (CAB.length / 2), nz = cab.z + fz * (CAB.length / 2), i = Math.floor(nx / 32), k = Math.floor(nz / 32); let over: StopLine | null = null, side = Infinity;
    for (let a = i - 1; a <= i + 1; a++) for (let b = k - 1; b <= k + 1; b++) for (const l of lines.get(a * 65536 + b) ?? []) {
      const x = nx - l.x, z = nz - l.z, past = x * l.dx + z * l.dz - 1.3, off = Math.abs(z * l.dx - x * l.dz); if (Math.abs(past) > 6 || off > l.half + 3 || Math.abs(cab.y - l.y) > 2.5) continue;
      if (l.seen === this.tick - 1 && l.past <= 0 && past > 0 && off < l.half && off < side && fx * l.dx + fz * l.dz > 0.82) { over = l; side = off; }
      l.past = past; l.seen = this.tick;
    }
    if (over && over.links.every((j) => j.phases.every((p) => { const c = traffic.signal(j.signal, p); return c === 'red' || c === 'red-amber'; }))) this.events.emit('redLight', { signal: over.node });
  }
  private cameras(speed: number): void {
    const { cab, map } = this, list = map.speedCameras;
    for (let i = 0; i < list.length; i++) {
      const c = list[i], dx = cab.x - c.x, dz = cab.z - c.z; if (Math.abs(dx) > 30 || Math.abs(dz) > 30) { this.cameraSide[i] = 0; continue; }
      const fx = forwardX(c.heading), fz = forwardZ(c.heading), along = dx * fx + dz * fz, across = Math.abs(dx * -fz + dz * fx), side = along > 0 ? 1 : -1, was = this.cameraSide[i] || side; this.cameraSide[i] = side;
      if (side !== was && across < 16 && Math.abs(Math.cos(cab.heading - c.heading)) > 0.7 && speed * MPH > c.limitMph * 1.1 + 2) this.events.emit('speedCamera', { mph: Math.round(speed * MPH), limitMph: c.limitMph });
    }
  }
  /** Past something at speed with less than a hand's width to spare, and no bang. */
  private closeShaves(speed: number, traffic: TrafficSystem, peds: readonly Ped[]): void {
    const { cab } = this; if (speed < 5) return; const sh = Math.sin(cab.heading), ch = Math.cos(cab.heading);
    const near = (id: number, x: number, z: number, h: number, hl: number, hw: number, y: number, vx: number, vz: number, kind: 'vehicle' | 'ped'): void => {
      const dx = x - cab.x, dz = z - cab.z; if (dx * dx + dz * dz > 110 || Math.abs(y - cab.y) > 2) return; const key = kind === 'ped' ? -id - 1 : id, last = this.shaved.get(key); if (last !== undefined && this.tick - last < 300) return;
      const rel = Math.hypot(cab.vx - vx, cab.vz - vz); if (rel < 5.5) return;
      const a = Math.abs(dx * sh - dz * ch), b = Math.abs(dx * ch + dz * sh), t = Math.abs(Math.sin(h - cab.heading)), c = Math.abs(Math.cos(h - cab.heading)), gapA = a - CAB.length / 2 - hl * c - hw * t, gap = b - CAB.width / 2 - hl * t - hw * c; // sideways only: what is ahead of the nose is about to be a bang
      if (gap > 0.02 && gap < (kind === 'ped' ? 0.7 : 0.45) && gapA < 0.3) { this.shaved.set(key, this.tick); this.events.emit('nearMiss', { kind, distance: gap, speed: rel }); }
    };
    for (const v of traffic.vehicles) near(v.id, v.x, v.z, v.heading, v.length / 2, v.width / 2, v.y, forwardX(v.heading) * v.speed, forwardZ(v.heading) * v.speed, 'vehicle');
    for (const p of peds) near(p.id, p.x, p.z, 0, 0.25, 0.25, p.y, 0, 0, 'ped');
    if (this.shaved.size > 100) for (const [k, t] of this.shaved) if (this.tick - t > 300) this.shaved.delete(k);
  }
  /** A stalk that cancels itself once the turn is done. */
  private indicators(dt: number): void {
    const { cab } = this; if (cab.indicator !== this.wants) { this.wants = cab.indicator; this.turned = 0; } this.turned += wrapAngle(cab.heading - this.last); this.last = cab.heading;
    if (cab.indicator && this.turned * cab.indicator > 0.75 && Math.abs(cab.steerAngle) < 0.12) { cab.indicator = 0; this.wants = 0; } if (!cab.indicator) this.turned = 0; else this.turned *= Math.exp(-dt / 12);
  }
  reset(): void { this.last = this.cab.heading; this.turned = 0; this.street = -1; this.wrong = this.backed = this.onNew = 0; this.wrongSaid = false; }
}
