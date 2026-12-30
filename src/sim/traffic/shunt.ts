import { wrapAngle } from '../../contracts';
import type { Car } from './car';
import { boxGap, clamp, inRing } from './geom';
import type { Scene } from './drive';
import type { Raster } from './raster';

/** What happens to a vehicle that has been hit: it slides, stops, its driver swears, and then it finds its way back. */
export class Shunt {
  private readonly buf = new Int32Array(64);
  constructor(private readonly sc: Scene, private readonly solid: Raster) {}

  /** Impulse on the vehicle in N s at a world point. */
  knock(c: Car, jx: number, jz: number, px: number, pz: number): void {
    const m = c.body.mass || 95, dv = Math.hypot(jx, jz) / m, on = (jx * Math.sin(c.heading) - jz * Math.cos(c.heading)) / m;
    // A touch of bumpers is not a crash, and a car that is nudged from behind does not stand on its brakes: it rolls on, its driver leans on the horn and wants to be somewhere else.
    if (!c.sliding && !c.two && (dv < 0.6 || (dv < 3 && on > 0.85 * dv))) { c.speed = clamp(c.speed + on, 0, 16); if (on > 0) c.urged = dv < 0.6 ? 2.5 : 8; c.temperUp = Math.min(3, c.temperUp + dv); if (c.temperUp > 0.5) { this.sc.horn(c, 'anger', 0.4 + 0.2 * dv); c.temperUp = 0; } return; }
    if (!c.sliding) { c.kx = Math.sin(c.heading) * c.speed; c.kz = -Math.cos(c.heading) * c.speed; c.sliding = true; c.speed = 0; c.acc = 0; }
    c.kx += jx / m; c.kz += jz / m; const v = Math.hypot(c.kx, c.kz); if (v > 16) { c.kx *= 16 / v; c.kz *= 16 / v; }
    c.spin = clamp(c.spin + (((px - c.x) * jz - (pz - c.z) * jx) * 12) / (m * (c.length * c.length + c.width * c.width)), -3.5, 3.5);
    c.back = 0; c.passing = null; c.want = null;
    if (dv > 0.25) { c.shock = Math.max(c.shock, 0.6 + Math.min(4, dv)); c.temperUp = Math.min(3, c.temperUp + dv * 0.5); }
  }

  slide(c: Car, dt: number): void {
    const { cars, grid, host } = this.sc, w = host.weather, grip = 9.81 * (0.72 - 0.22 * w.wet - 0.38 * w.snowCover), v = Math.hypot(c.kx, c.kz), keep = v > grip * dt ? 1 - (grip * dt) / v : 0;
    c.kx *= keep; c.kz *= keep; c.spin = Math.abs(c.spin) < 2.2 * dt ? 0 : (c.spin - Math.sign(c.spin) * 2.2 * dt) * Math.exp(-2.5 * dt);
    if (!keep && !c.spin) { c.kx = c.kz = 0; c.sliding = false; this.settle(c); return; }
    const x = c.x + c.kx * dt, z = c.z + c.kz * dt, h = wrapAngle(c.heading + c.spin * dt);
    const n = grid.near(x, z, c.hl + 6.5, this.buf);
    for (let i = 0; i < n; i++) {
      const o = cars[this.buf[i]]; if (o === c || Math.abs(o.y - c.y) > 2.8) continue; const g = boxGap(x, z, h, c.hl, c.hw, o.x, o.z, o.heading, o.hl, o.hw);
      if (g >= 0 || g >= boxGap(c.x, c.z, c.heading, c.hl, c.hw, o.x, o.z, o.heading, o.hl, o.hw)) continue;
      // Pass some of it on, and stop here.
      const l = Math.hypot(o.x - c.x, o.z - c.z) || 1, ux = (o.x - c.x) / l, uz = (o.z - c.z) / l, m = c.body.mass || 95, k = o.body.mass || 95, vo = o.sliding ? o.kx * ux + o.kz * uz : o.speed * (Math.sin(o.heading) * ux - Math.cos(o.heading) * uz), close = c.kx * ux + c.kz * uz - vo;
      if (close > 0.15) { const j = (1.15 * close * m * k) / (m + k); this.knock(o, ux * j, uz * j, (c.x + o.x) / 2, (c.z + o.z) / 2); c.kx -= (ux * j) / m; c.kz -= (uz * j) / m; } else { c.kx *= 0.5; c.kz *= 0.5; }
      c.spin *= 0.6; return;
    }
    if (this.inWall(x, c.y, z, h, c.hl, c.hw) && !this.inWall(c.x, c.y, c.z, c.heading, c.hl, c.hw)) { c.kx *= -0.15; c.kz *= -0.15; c.spin *= -0.3; return; }
    c.x = x; c.z = z; c.heading = h; c.fx = x + Math.sin(h) * c.body.axle; c.fz = z - Math.cos(h) * c.body.axle; this.settle(c);
  }

  /** Any corner or the middle of either end inside something solid. */
  inWall(x: number, y: number, z: number, h: number, hl: number, hw: number): boolean {
    const fx = Math.sin(h), fz = -Math.cos(h), { map } = this.sc.host;
    // Up on a bridge or down in an underpass the picture of the street does not apply: look at what is at this height.
    const walls = Math.abs(y - map.terrain(x, z)) > 1.6 ? map.solidsNear(x, z, hl + 1).filter((s) => s.minY < y + 1.2 && s.maxY > y + 0.3) : null; if (walls && !walls.length) return false;
    for (const a of [-hl, 0, hl]) for (const b of [-hw, 0, hw]) { if (!a && !b) continue; const px = x + fx * a - fz * b, pz = z + fz * a + fx * b; if (walls ? walls.some((s) => inRing(s.ring, px, pz)) : this.solid.solid(px, pz)) return true; }
    return false;
  }

  /** Far from the lane it thinks it is on, however that came about: find the right one. */
  lost(c: Car): void { c.sliding = false; this.settle(c); }

  /** Works out where along its lane it has ended up. */
  private settle(c: Car): void {
    const p = c.plan[0].path; c.s = p.project(c.fx, c.fz, c.s, 15, 15, c.hint); c.hint = p.seg(c.s, c.hint); c.lat = p.lateral(c.fx, c.fz, c.s, c.hint); c.steer = 0; c.tail = null;
    if (c.sliding) return;
    // Facing the wrong way, or on somebody else's road: pick the lane that suits how it is standing now.
    c.astray = 14; if (c.script) return;
    const { net } = this.sc, off = Math.abs(wrapAngle(c.heading - Math.atan2(p.dx[c.hint], -p.dz[c.hint]))); if (off < 1.7 && Math.abs(c.lat) < 7) return;
    let best = Infinity, pick = -1; const e = net.graph.nearestEdge(c.x, c.z, { maxDist: 18, hintY: c.y }); if (!e) return;
    for (const id of net.graph.edges[e.edge].lanes) {
      const s = net.lane(id), at = s.path.project(c.fx, c.fz, s.len / 2, s.len, s.len), i = s.path.seg(at), lat = s.path.lateral(c.fx, c.fz, at, i), turn = Math.abs(wrapAngle(c.heading - Math.atan2(s.path.dx[i], -s.path.dz[i])));
      if (!net.allows(net.dirId(s.lane!), c.priv)) continue; const score = Math.abs(lat) + turn * 5; if (score < best) { best = score; pick = id; }
    }
    if (pick < 0) return; const s = net.lane(pick), at = s.path.project(c.fx, c.fz, s.len / 2, s.len, s.len);
    c.plan = [s]; c.s = at; c.hint = s.path.seg(at); c.lat = s.path.lateral(c.fx, c.fz, at, c.hint); c.route = [s.id]; c.leg = 0; c.way = null; c.pass = null; c.halt = null; c.busRoute = -1;
  }
}
