import { wrapAngle, type CabInput, type CabState, type SimWorld } from '../contracts';
import { TICK } from './world';

/** Runs a world at its fixed 60 Hz from frames of any length, and gives the view a cab that moves smoothly between ticks. */
export interface Stepper {
  /** The cab as it should be drawn this frame. */ readonly cab: CabState;
  /** How far this frame is from the last tick to the next, 0 to 1. */ readonly alpha: number;
  /** Runs the ticks that are due and returns how many, none with 0 seconds: then it only looks where the cab is. `read` is asked for input once per tick. */ advance(frameSeconds: number, read: () => CabInput): number;
}
type Numbers = { [K in keyof CabState]: CabState[K] extends number ? K : never }[keyof CabState];
const SMOOTH: Numbers[] = ['x', 'y', 'z', 'pitch', 'roll', 'vx', 'vy', 'vz', 'speed', 'yawRate', 'steerAngle', 'slip', 'gLong', 'gLat'];

const copy = (from: CabState, to: CabState): void => { const susp = to.susp, spin = to.wheelSpin; Object.assign(to, from); to.susp = susp; to.wheelSpin = spin; for (let i = 0; i < 4; i++) { susp[i] = from.susp[i]; spin[i] = from.wheelSpin[i]; } };
const fresh = (c: CabState): CabState => ({ ...c, susp: [...c.susp], wheelSpin: [...c.wheelSpin] });

export function createStepper(world: SimWorld, maxTicks = 5): Stepper {
  const before = fresh(world.cab), out = fresh(world.cab); let left = 0, alpha = 1;
  return {
    cab: out, get alpha() { return alpha; },
    advance(frameSeconds, read) {
      // A 60 Hz screen is never exactly 60 Hz. Treating near misses as one tick each stops a slow stutter.
      left += Math.abs(frameSeconds - TICK) < 0.0016 ? TICK : Math.max(0, frameSeconds);
      // While the world stands still nothing is due, not even a tick that has found no ground (`NotHere`): it would find none again with every picture.
      let n = 0;
      while (frameSeconds > 0 && left >= TICK - 1e-9 && n < maxTicks) { copy(world.cab, before); world.step(read()); left -= TICK; n++; }
      if (left >= TICK) left = 0; // too slow to keep up: run in slow motion rather than fall further behind
      alpha = Math.max(0, Math.min(1, left / TICK));
      const now = world.cab; copy(now, out);
      if (Math.hypot(now.x - before.x, now.z - before.z) < 5) { // further than that and it was moved, not driven
        for (const k of SMOOTH) out[k] = before[k] + (now[k] - before[k]) * alpha;
        out.heading = wrapAngle(before.heading + wrapAngle(now.heading - before.heading) * alpha);
        for (let i = 0; i < 4; i++) { out.susp[i] = before.susp[i] + (now.susp[i] - before.susp[i]) * alpha; out.wheelSpin[i] = before.wheelSpin[i] + (now.wheelSpin[i] - before.wheelSpin[i]) * alpha; }
      }
      return n;
    },
  };
}
