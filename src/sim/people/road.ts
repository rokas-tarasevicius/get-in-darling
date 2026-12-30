import type { PedSignalColour, SystemHost, TrafficSystem, Vehicle } from '../../contracts';
import { asStreets, type KerbCall, type Streets } from '../traffic/api';
import { Net, type CrossingInfo } from '../traffic/net';
import { sightRaster, type Skyline } from '../traffic/raster';
import type { Over } from './way';

const NONE: readonly KerbCall[] = [], AT = { x: 0, y: 0, z: 0, h: 0, i: 0 };

/** The road as people on foot see it. With the quiet stand-in for traffic it still works, there is just less to go on. */
export class Road {
  readonly net: Net; readonly sight: Skyline; private readonly streets: Streets | null; vehicles: readonly Vehicle[];
  constructor(private readonly host: SystemHost, traffic: TrafficSystem) { const s = (this.streets = asStreets(traffic)); this.net = s?.net ?? new Net(host.map); this.sight = s?.sight ?? sightRaster(host.map); this.vehicles = traffic.vehicles; }

  tick(traffic: TrafficSystem): void { this.vehicles = traffic.vehicles; if (!this.streets) this.sight.warm(this.host.cab.x, this.host.cab.z, 170); }
  get calls(): readonly KerbCall[] { return this.streets?.calls ?? NONE; }

  /** Writes indexes into `vehicles` within `r` metres to `out` and returns how many. */
  near(x: number, z: number, r: number, out: Int32Array): number {
    if (this.streets) return this.streets.vehiclesNear(x, z, r, out);
    let n = 0; for (let i = 0; i < this.vehicles.length && n < out.length; i++) { const v = this.vehicles[i]; if ((v.x - x) ** 2 + (v.z - z) ** 2 <= r * r) out[n++] = i; } return n;
  }

  /**
   * Where along a way over the road the two directions of traffic part: on the refuge if there is one, else on the white line. That is where people
   * stop when only half the road is clear. -1 where everything comes from one side, or there is no room to stand.
   */
  middle(o: Over): number {
    let m = this.middles.get(o); if (m !== undefined) return m; const { parts } = o, k = parts[0], c = k.info; m = -1;
    if (parts.length > 1) m = (k.s1 + parts[1].s0) / 2;
    else {
      this.net.complete(c); let a = 0, b = 1; const ex = c.bx - c.ax, ez = c.bz - c.az; // from the left on the near side of kerb a, from the right beyond the middle
      for (const { seg, u, s } of c.cuts) { const h = seg.path.at(s, AT).h; if (Math.sin(h) * ez + Math.cos(h) * ex > 0) a = Math.max(a, u); else b = Math.min(b, u); }
      const u = c.island ? 0.5 : (a + b) / 2; if (a > 0 && b < 1 && c.length > 7 && (c.island || (b - a) * c.length > 2.9)) m = k.s0 + (k.flip ? 1 - u : u) * (k.s1 - k.s0);
    }
    this.middles.set(o, m); return m;
  }
  private readonly middles = new WeakMap<Over, number>();

  man(c: CrossingInfo): PedSignalColour { return this.streets && c.signal >= 0 ? this.streets.pedSignal(c.id) : 'walk'; }

  /** Seconds until something moving like this drives over the line of a crossing, or Infinity. */
  private due(c: CrossingInfo, x: number, z: number, vx: number, vz: number, nose: number): number {
    const v = Math.hypot(vx, vz); if (v < 0.5) return Infinity;
    const ex = c.bx - c.ax, ez = c.bz - c.az, den = (vx * ez - vz * ex) / v; if (Math.abs(den) < 0.05 * c.length) return Infinity;
    const wx = c.ax - x, wz = c.az - z, at = (wx * ez - wz * ex) / den, u = (wx * vz - wz * vx) / v / den; return at > -nose && u > -0.1 && u < 1.1 ? Math.max(0, at - nose) / v : Infinity;
  }

  /** With the green man showing: is somebody about to come through anyway? */
  rushed(c: CrossingInfo, buf: Int32Array): boolean {
    const cab = this.host.cab, v = Math.hypot(cab.vx, cab.vz), t = this.due(c, cab.x, cab.z, cab.vx, cab.vz, 2.6); if (t < 3 && t < v / 9 + 0.8) return true;
    const n = this.near((c.ax + c.bx) / 2, (c.az + c.bz) / 2, c.length / 2 + 14, buf);
    for (let i = 0; i < n; i++) { const o = this.vehicles[buf[i]]; if (o.speed > 2.5 && this.due(c, o.x, o.z, Math.sin(o.heading) * o.speed, -Math.cos(o.heading) * o.speed, o.length / 2) < o.speed / 7 + 0.3) return true; }
    return false;
  }

  /** Is somebody sitting in front of this crossing, ready to go? Nobody steps out under their nose while the light is theirs. */
  faced(c: CrossingInfo, buf: Int32Array): boolean {
    const mx = (c.ax + c.bx) / 2, mz = (c.az + c.bz) / 2, ex = c.bx - c.ax, ez = c.bz - c.az, at = (x: number, z: number, h: number, l: number): boolean => {
      const fx = Math.sin(h), fz = -Math.cos(h), den = fx * ez - fz * ex; if (Math.abs(den) < 0.4 * c.length) return false; const wx = c.ax - x, wz = c.az - z, d = (wx * ez - wz * ex) / den, u = (wx * fz - wz * fx) / den; return d > 0 && d - l < 7 && u > -0.1 && u < 1.1;
    };
    const { cab } = this.host; if (Math.hypot(cab.x - mx, cab.z - mz) < 18 && at(cab.x, cab.z, cab.heading, 2.5)) return true; const n = this.near(mx, mz, c.length / 2 + 14, buf); for (let i = 0; i < n; i++) { const o = this.vehicles[buf[i]]; if (at(o.x, o.z, o.heading, o.length / 2)) return true; } return false;
  }

  /** Is there a gap to cross in? */
  clear(c: CrossingInfo, dir: 1 | -1, speed: number, nerve: number, at = 0, upTo = 1): boolean {
    if (this.streets) return this.streets.clearToCross(c, dir, speed, nerve, at, upTo);
    const cab = this.host.cab, need = c.length / Math.max(0.8, speed) + 1.5 - nerve; if (this.due(c, cab.x, cab.z, cab.vx, cab.vz, 2.6) < need) return false;
    for (const o of this.vehicles) if (this.due(c, o.x, o.z, Math.sin(o.heading) * o.speed, -Math.cos(o.heading) * o.speed, o.length / 2) < need) return false;
    return true;
  }
}
