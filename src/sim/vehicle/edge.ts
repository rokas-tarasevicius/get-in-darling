import type { SimMap } from '../../contracts';
import { crossings } from './collide';
import { CAB } from './spec';

/** An open street that runs on over the edge of the map: where it does so, and how far to either side of that it is still the street. */
interface Gate { x: number; y: number; z: number; half: number }
const HL = CAB.length / 2, HW = CAB.width / 2;
/** Metres to leave in front of the bonnet, enough to turn round in, and as many as that while the driver is already steering out of it. */
const GAP = 3, TIGHT = 1;
/** How hard it brakes for the edge at a pace that suits the street, m/s2, and how far ahead it looks. */
const EASY = 3.5, FAR = 90;

/** The edge of the map is a wall that nobody can see. Where a street runs on across it the cab slows down and stops by itself, as if the driver had thought better of it. */
export class MapEdge {
  private gates: Gate[] | null = null;
  constructor(private readonly map: SimMap, /** The edge, x and z in turn. */ private readonly ring: Float64Array) {}
  /** How hard to brake for it at speed `u` forwards, 0 to 1. */
  brake(x: number, y: number, z: number, h: number, u: number, steer: number): number {
    if (this.ring.length < 6 || u < -0.3) return 0;
    const gap = Math.abs(steer) > 0.4 ? TIGHT : GAP, left = this.ahead(x, y, z, h, Math.min(FAR, HL + GAP + 3 + (u * u) / (2 * (EASY - 1)))) - gap; if (left === Infinity) return 0;
    if (left < 0.4) return Math.max(0.5, Math.min(1, u / 4));
    const need = (u * u) / (2 * left); return need < EASY - 1 ? 0 : Math.min(1, (need / 8.8) * Math.min(1, 2 * (need - EASY + 1)));
  }
  /** Metres from the bonnet to where the street ahead leaves the map, or Infinity. */
  private ahead(x: number, y: number, z: number, h: number, reach: number): number {
    const f = this.ring, dx = Math.sin(h) * reach, dz = -Math.cos(h) * reach; let best = Infinity;
    for (let i = 0, k = f.length - 2; i < f.length; k = i, i += 2) {
      const ex = f[i] - f[k], ez = f[i + 1] - f[k + 1], d = dx * ez - dz * ex; if (Math.abs(d) < 1e-9) continue; const px = f[k] - x, pz = f[k + 1] - z, t = (px * ez - pz * ex) / d, s = (px * dz - pz * dx) / d; if (t < 0 || t > 1 || s < 0 || s > 1) continue;
      const cx = x + dx * t, cz = z + dz * t; if (!(this.gates ??= this.find()).some((g) => Math.hypot(g.x - cx, g.z - cz) < g.half && Math.abs(g.y - y) < 6)) continue;
      const sin = Math.abs(d) / (reach * (Math.hypot(ex, ez) || 1)); best = Math.min(best, reach * t - HL - Math.min(4, (HW * Math.sqrt(Math.max(0, 1 - sin * sin))) / Math.max(sin, 0.05))); // one corner gets there first
    }
    return best;
  }
  private find(): Gate[] {
    const f = this.ring, out: Gate[] = []; let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (let i = 0; i < f.length; i += 2) { x0 = Math.min(x0, f[i]); x1 = Math.max(x1, f[i]); z0 = Math.min(z0, f[i + 1]); z1 = Math.max(z1, f[i + 1]); }
    for (const e of this.map.graph.edges) for (let i = 3, p = e.line ?? e.pts; i < p.length; i += 3) {
      const ax = p[i - 3], az = p[i - 1], bx = p[i], bz = p[i + 2]; if (Math.max(ax, bx) < x0 || Math.min(ax, bx) > x1 || Math.max(az, bz) < z0 || Math.min(az, bz) > z1) continue;
      for (const t of crossings(f, ax, az, bx, bz)) if (t > 0) out.push({ x: ax + (bx - ax) * t, /* Asked for when somebody is right there: they are all round the town, and the ground may still be on its way. */ get y() { return e.pts[i - 2] + (e.pts[i + 1] - e.pts[i - 2]) * t; }, z: az + (bz - az) * t, half: e.width / 2 + 4 });
    }
    return out;
  }
}
