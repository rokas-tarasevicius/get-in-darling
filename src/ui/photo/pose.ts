/** Where the camera stands for a photograph: somewhere on a walk round the cab, never inside a wall. Plain sums, so whoever draws the city can use it without any of the interface. */
import { forwardX, forwardZ, headingOf, type P3, type SimMap, type Solid } from '../../contracts';
import type { PhotoSet } from '../state';

/** The same fields as `CameraPose` in `src/view/camera`. */
export interface Shot { x: number; y: number; z: number; heading: number; pitch: number; roll: number; fov: number; near: number }
/** Vertical, in degrees, before anybody zooms: a cheap camera with a wide lens. */
const WIDE = 50, NOSE = 0.35;
/** As far as an arm, a long lens and a pair of steps will go. */
export const LIMITS = { zoom: [1, 4], tilt: [-0.45, 0.45], height: [0.25, 16], away: [2.6, 16], pan: [-0.7, 0.7], look: [-0.5, 0.5] } as const;
export const FIRST: PhotoSet = { zoom: 1, tilt: 0, focus: 0, film: 'plain', stamp: false, frame: true, turn: 0.55, height: 1.5, away: 6.4, pan: 0, look: 0 };

/** `aspect` is width over height: an upright phone gets a wider lens, or there would be no street beside the cab. */
export function photoPose(p: PhotoSet, cab: P3 & { heading: number }, map: Pick<SimMap, 'ground' | 'solidsNear'>, aspect = 1.5): Shot {
  const a = cab.heading + Math.PI + p.turn, fx = forwardX(a), fz = forwardZ(a), up = Math.max(cab.y + p.height, 0), at = (d: number): [number, number] => [cab.x + fx * d, cab.z + fz * d];
  let d = Math.min(1.7, p.away);
  while (d < p.away) { const n = Math.min(p.away, d + 0.3), [x, z] = at(n); if (map.solidsNear(x, z, NOSE).some((s) => (s.kind === 'building' || s.kind === 'wall') && s.maxY > up - 0.2 && s.minY < up + 0.2 && touches(s, x, z, NOSE))) break; d = n; }
  const lens = Math.tan((WIDE * Math.PI) / 360) * Math.min(1.7, Math.max(1, 1.1 / aspect)), [x, z] = at(d), y = Math.max(up, map.ground(x, z, cab.y + 0.5).y + 0.2);
  return { x, y, z, heading: headingOf(-fx, -fz) + (p.pan ?? 0), pitch: Math.atan2(cab.y + 1 - y, d) + (p.look ?? 0), roll: p.tilt, fov: (Math.atan(lens / p.zoom) * 360) / Math.PI, near: 0.12 };
}
/** The point is inside the outline, or within `r` of it. */
function touches(s: Pick<Solid, 'ring'>, x: number, z: number, r: number): boolean {
  const p = s.ring, n = p.length; let inside = false;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
    const ax = p[j], az = p[j + 1], dx = p[i] - ax, dz = p[i + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    if ((ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2 < r * r) return true; if (p[i + 1] > z !== az > z && x < ((ax - p[i]) * (z - p[i + 1])) / (az - p[i + 1]) + p[i]) inside = !inside;
  }
  return inside;
}
