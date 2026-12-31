/**
 * The first seconds of the first drive have a camera of their own: low behind the cab, with all of Big Ben over its roof. It stays until the player does anything at all,
 * and then hands over to the usual one while they are already driving.
 */
import { forwardX, forwardZ, wrapAngle, type CabState } from '../contracts';
import type { CameraPose } from '../view/camera';

/** Metres behind the middle of the cab, to its left and over the road; the bearing from the cab's nose, the tilt and the lens. */
const LOW = { back: 7.6, left: 1.6, up: 2.02, turn: 0.05, tilt: 0.035, fov: 45 }, /** A screen held upright has no room beside the cab. */ NARROW = { ...LOW, left: 0.4, turn: 0, tilt: 0.06, fov: 52 };
/** Seconds the handing over takes. */ const HAND = 1.7;

export class Overture {
  private time = 0; private k = 0; private going = false;
  constructor(private readonly ground: (x: number, z: number, y: number) => { y: number }) {}
  /** The player has touched something. */
  yield(): void { this.going = true; }
  get over(): boolean { return this.k >= 1; }
  /** Between its own place and where the usual camera is this very moment. */
  pose(own: CameraPose, cab: CabState, dt: number): CameraPose {
    this.time += dt; if (this.going || Math.abs(cab.speed) > 0.4) { this.going = true; this.k = Math.min(1, this.k + dt / HAND); } if (this.over) return own;
    const { k, time } = this, low = innerHeight > innerWidth ? NARROW : LOW, e = k * k * k * (k * (k * 6 - 15) + 10), mix = (a: number, b: number): number => a + (b - a) * e, fx = forwardX(cab.heading), fz = forwardZ(cab.heading), left = low.left + 0.1 * Math.sin(time * 0.13), back = low.back - 0.35 * (1 - Math.exp(-time / 6));
    const x = cab.x - fx * back + fz * left, z = cab.z - fz * back - fx * left, y = this.ground(x, z, cab.y).y + low.up, heading = cab.heading + low.turn;
    return { ...own, x: mix(x, own.x), y: mix(y, own.y), z: mix(z, own.z), heading: heading + wrapAngle(own.heading - heading) * e, pitch: mix(low.tilt, own.pitch), roll: own.roll * e, fov: mix(low.fov, own.fov), near: Math.min(own.near, 0.15) };
  }
}
