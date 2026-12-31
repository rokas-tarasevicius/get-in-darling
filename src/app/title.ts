/**
 * The front page: our cab at the kerb with its light on, in the street where the first drive begins, beside the name of the game. Seen through a long lens from in front,
 * so that the cab is sharp and the wet street behind it is soft, by a camera that never quite stands still.
 */
import { forwardX, forwardZ, headingOf, type CabState, type SimMap, type Solid } from '../contracts';
import { FRONT, atOpening } from '../game';
import { signPlace, upright } from '../ui/title/frame';
import type { CameraPose } from '../view/camera';

/** What the picture is composed around: the air over the windscreen where the TAXI sign burns, in metres. `signPlace` says where on the screen it goes. */ export const LAMP = { wide: 1.03, up: 1.93, ahead: 0.72 };

/** Bearings from the cab's nose, metres to the lamp, metres over the road, best first. The words are on the left, so the nose points to the right. */
const SPOTS: readonly [number, number, number][] = [[0.08, 5.8, 0.95], [0.18, 5.8, 0.95], [-0.12, 5.8, 0.95], [0.32, 5.8, 0.95], [-0.24, 5.6, 1], [0.5, 5.6, 1], [-0.4, 5.4, 1.05], [0.08, 4.6, 1.1], [0, 4, 1.4]];

/** On the bridge, where Big Ben has to be in the picture beside the cab: between the words and the cab, or on an upright screen between the lamp and the edge. */
const BRIDGE: Record<'wide' | 'upright', typeof SPOTS> = { wide: [[0.07, 5.8, 0.95], [0.12, 5.8, 0.95], [0.02, 5.8, 0.95]], upright: [[-0.012, 5.8, 0.95], [0.01, 5.8, 0.95]] };

export class Frontage {
  private spot: readonly [number, number, number] | null = null; private at = { x: NaN, z: NaN }; private tall = false; private upright = false; private time = 0;
  constructor(private readonly map: Pick<SimMap, 'solidsNear' | 'ground'>, /** Whoever stands about: a van parked in front of us is no picture. */ private readonly traffic: () => readonly { x: number; z: number; speed: number }[] = () => [], private readonly spots = SPOTS) {}
  pose(cab: CabState, dt: number): CameraPose {
    const w = innerWidth, h = Math.max(1, innerHeight), high = upright(w, h); if (!this.spot || high !== this.upright || Math.hypot(cab.x - this.at.x, cab.z - this.at.z) > 3) { this.at = { x: cab.x, z: cab.z }; this.time = 0; this.tall = atOpening(cab, FRONT); this.upright = high; const spots = this.tall ? BRIDGE[high ? 'upright' : 'wide'] : this.spots; this.spot = spots.find((s) => this.clear(cab, s)) ?? spots[spots.length - 1]; }
    this.time += dt; const [bearing, away, up] = this.spot, a = cab.heading + bearing + 0.035 * Math.sin(this.time * 0.11), d = away + 0.12 * Math.sin(this.time * 0.07 + 1), lamp = { x: cab.x + forwardX(cab.heading) * LAMP.ahead, y: cab.y + LAMP.up, z: cab.z + forwardZ(cab.heading) * LAMP.ahead };
    const x = lamp.x + forwardX(a) * d, z = lamp.z + forwardZ(a) * d, y = this.map.ground(x, z, cab.y).y + up + 0.03 * Math.sin(this.time * 0.13), tilt = Math.atan2(lamp.y - y, d), far = Math.hypot(d, lamp.y - y);
    // The lamp fills its share of the picture, and stands where the page wants it: a lens and a direction follow from that.
    const at = signPlace(w, h, this.tall), half = (LAMP.wide * Math.cos(bearing)) / at.width / 2 / far, right = Math.atan((at.x * 2 - 1) * half), over = Math.atan(((1 - at.y * 2) * half * h) / w);
    return { x, y, z, heading: headingOf(lamp.x - x, lamp.z - z) - right, pitch: tilt - over, roll: 0, fov: (2 * Math.atan((half * h) / w) * 180) / Math.PI, near: 0.25, lens: { sharp: d + 3.4, blur: this.tall ? 0.0015 : 0.009 } };
  }
  /** Nothing solid at the camera or between it and the cab. */
  private clear(cab: CabState, [bearing, away]: readonly [number, number, number]): boolean {
    const parked = this.traffic().filter((v) => Math.abs(v.speed) < 0.3 && Math.hypot(v.x - cab.x, v.z - cab.z) < 14);
    for (let d = 2.4; d <= away + 0.6; d += 0.4) { const a = cab.heading + bearing, x = cab.x + forwardX(cab.heading) * LAMP.ahead + forwardX(a) * d, z = cab.z + forwardZ(cab.heading) * LAMP.ahead + forwardZ(a) * d; if (parked.some((v) => Math.hypot(v.x - x, v.z - z) < 1.9) || this.map.solidsNear(x, z, 0.7).some((s) => s.maxY > cab.y + 0.9 && touches(s, x, z, 0.7))) return false; }
    return true;
  }
}
/** The point is inside the outline, or within `r` of it. */
export function touches(s: Pick<Solid, 'ring'>, x: number, z: number, r: number): boolean {
  const p = s.ring, n = p.length; let inside = false;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) { const ax = p[j], az = p[j + 1], dx = p[i] - ax, dz = p[i + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if ((ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2 < r * r) return true; if (p[i + 1] > z !== az > z && x < ((ax - p[i]) * (z - p[i + 1])) / (az - p[i + 1]) + p[i]) inside = !inside; }
  return inside;
}
