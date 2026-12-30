import { forwardX, forwardZ, wrapAngle, type SimMap, type Vehicle } from '../../contracts';
import { CAB } from './spec';
import { steerFor } from './steering';

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/** What the help needs to know about the cab. */
export interface Moving { x: number; y: number; z: number; heading: number; u: number; yawRate: number; mu: number; edge: number }

/** `follow` is the steering that would keep to the lane. `steer` is how much of it to give: nothing once the cab has clearly left the lane on purpose, to pass something or pull in. */
export interface LaneHelp { found: boolean; follow: number; steer: number }
const NONE: LaneHelp = { found: false, follow: 0, steer: 0 };

/** Works out how to ease the cab along the lane it is in, on its own side of the road. */
export function laneHelp(map: SimMap, c: Moving): LaneHelp {
  const g = map.graph, e = c.edge >= 0 ? g.edges[c.edge] : undefined; if (!e || c.u < 1.5) return NONE;
  // Look at the road a little way ahead, so it turns in with the bend instead of after it.
  const look = 2.5 + c.u * 0.45, px = c.x + forwardX(c.heading) * look, pz = c.z + forwardZ(c.heading) * look; let best = 4.5, off = 0, aim = 0;
  for (const id of e.lanes) {
    const p = g.lanes[id].pts;
    for (let i = 3; i < p.length; i += 3) {
      const dx = p[i] - p[i - 3], dz = p[i + 2] - p[i - 1], l = Math.hypot(dx, dz) || 1, t = ((px - p[i - 3]) * dx + (pz - p[i - 1]) * dz) / (l * l); if (t < -0.2 || t > 1.2) continue;
      const turn = wrapAngle(Math.atan2(dx, -dz) - c.heading); if (Math.abs(turn) > 0.9) continue;
      const side = ((pz - p[i - 1]) * dx - (px - p[i - 3]) * dz) / l; if (Math.abs(side) < best) { best = Math.abs(side); off = side; aim = turn; } // side > 0 is right of the lane
    }
  }
  if (best >= 4.5) return NONE;
  const follow = clamp(steerFor((aim * 1.1 - clamp(off, -1.6, 1.6) * (1.3 / look)) / (look * 0.9), c.u, c.mu), -0.45, 0.45); return { found: true, follow, steer: follow * (1 - clamp((Math.abs(off) - 0.6) / 0.6, 0, 1)) };
}

/** Brake pedal, 0 to 1, needed to stop short of whatever is in the way: walls, and slower vehicles ahead. On a bending street a wall only counts if keeping to the lane (`laneBend`, 1 / radius) would hit it as well. */
export function brakeHelp(clear: (x: number, z: number, h: number) => boolean, vehicles: readonly Vehicle[], c: Moving, laneBend: number | null): number {
  if (c.u < -0.2) return 0; const grip = 0.8 * c.mu * 9.81, far = (c.u * c.u) / (2 * grip) + c.u * 0.25 + 1.5; let need = 0;
  const step = 1.1, bend = Math.abs(c.u) < 1 ? 0 : clamp(c.yawRate / c.u, -0.18, 0.18);
  const along = (k: number): number => { let x = c.x, z = c.z, h = c.heading; for (let s = step; s < far; s += step) { h += k * step; x += forwardX(h) * step; z += forwardZ(h) * step; if (!clear(x, z, h)) return Math.max(s < 1.5 ? 0.6 * grip : 0, (c.u * c.u) / (2 * Math.max(0.3, s - step - 0.4))); } return 0; };
  need = along(bend); if (need > 0 && laneBend !== null && c.u > 3) need = Math.min(need, along(laneBend));
  const fx = forwardX(c.heading), fz = forwardZ(c.heading);
  for (const v of vehicles) {
    const dx = v.x - c.x, dz = v.z - c.z, ahead = dx * fx + dz * fz; if (ahead < 1 || ahead > far + 9 || Math.abs(v.y - c.y) > 2.2) continue;
    const swerve = bend * ahead * ahead * 0.5, side = Math.abs(dz * fx - dx * fz - swerve), a = Math.abs(Math.cos(v.heading - c.heading)), b = Math.abs(Math.sin(v.heading - c.heading)), wide = (v.width * a + v.length * b) / 2 + CAB.width / 2; if (side > wide + 0.1) continue;
    const gap = ahead - CAB.length / 2 - (v.length * a + v.width * b) / 2 - 0.8, closing = c.u - v.speed * Math.cos(v.heading - c.heading); if (gap < 0.3 && v.speed < 1) need = Math.max(need, 0.6 * grip); else if (closing > 0.5) need = Math.max(need, (closing * closing) / (2 * Math.max(0.3, gap)));
  }
  return need > 0.4 * grip ? clamp(need / (grip * 1.05), 0, 1) : 0; // late and firm: the player does the gentle braking
}

/** A gentle stop with the back door opposite a waiting fare. Ignore the opposite pavement,
 * another level of a bridge and anyone the driver is deliberately steering away from. */
export function pickup(c: Moving, p: { x: number; z: number; y?: number }): number {
  const dx = p.x - c.x, dz = p.z - c.z, sh = Math.sin(c.heading), ch = Math.cos(c.heading);
  const side = dx * ch + dz * sh, distance = dx * sh - dz * ch + 0.85;
  if (side > 0.6 || side < -5.5 || Math.abs((p.y ?? c.y) - c.y) > 2 || distance < -2 || c.u < -0.3) return 0;
  if (distance < 0.65) return 0.65;
  const speed = Math.max(c.u, 0), left = Math.max(0.2, distance - speed * 0.13);
  const decel = Math.min(2.5, 4 * c.mu);
  if (left > 0.8 + speed * speed / (2 * decel)) return 0;
  return clamp((speed * speed / (2 * left) - 0.8) / 7.6, 0.09, 1);
}
