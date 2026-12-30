/** What the driver's feet ask of the cab. Throttle and brake are never both above 0. */
export interface Feet { throttle: number; brake: number; /** In reverse gear: the throttle drives backwards. */ reverse: boolean }
/** How far down the two pedals are, 0 to 1. */
export interface Press {
  go: number; stop: number;
  /** A key or button is doing it. That is always meant, even in the first frame when it has hardly moved the pedal. */ goKey?: boolean; stopKey?: boolean;
  /** The brake key went down since the last frame, perhaps before the pedal had come all the way up. */ again?: boolean;
}

/** Speeds in m/s. Every state is left at a wider speed than it is entered, so a speed that jitters around zero cannot swap the pedals to and fro. */
const STOPPED = 0.4, ROLLING = 0.8, NEARLY = 0.3, KNOCKED = 1.5;
/** Seconds the brake is held at a standstill before it becomes reverse. */
const HOLD = 0.25 - 1e-6;
/** A trigger is meant once it passes the first, and until it drops below the second. Anything less is a finger resting on it. */
const MEANT = 0.2, RESTING = 0.12;
/** With a finger resting on both, the one that counts goes on counting until the other is this much heavier. */
const HEAVIER = 0.05;

/**
 * Two pedals, from any device. The accelerator goes forwards, and first stops a cab that rolls backwards. The brake stops the cab, and only from a
 * standstill does it become reverse, if it is squeezed and not just coming up. With both down the brake wins, and a cab at rest stays put until one of
 * them is let go. A finger that only rests on a trigger takes nothing away from the other one, and on the brake alone it is a light brake.
 */
export class Pedals {
  /** In reverse gear. */ private back = false; /** The accelerator is stopping a cab that rolls backwards. */ private catching = false;
  /** Which pedals are meant, not just rested on. */ private goes = false; private stops = false; /** Which ones count: 1 accelerator, 2 brake, 3 both. */ private feet = 0;
  private still = true; /** Seconds at a standstill with the same pedals down. */ private waited = 0; /** The brake went down at a standstill, by itself. */ private afresh = false; /** Where the brake was a frame ago. */ private last = 0;

  /** One frame. `speed` is forwards; `ground` is in any direction, because a cab in a spin has not stopped. */
  step(p: Press, speed: number, dt: number, ground = Math.abs(speed)): Feet {
    let { go, stop } = p; const v = speed || 0, was = this.feet;
    this.goes = go > 0 && (!!p.goKey || go > (this.goes ? RESTING : MEANT)); this.stops = stop > 0 && (!!p.stopKey || stop > (this.stops ? RESTING : MEANT));
    if (go > 0 && stop > 0 && !(this.goes && this.stops)) { if (this.stops || (!this.goes && stop > go + (was >= 2 ? -HEAVIER : HEAVIER))) go = 0; else stop = 0; }
    this.feet = (go > 0 ? 1 : 0) + (stop > 0 ? 2 : 0); const fresh = stop > 0 && (!!p.again || was < 2);
    this.still = !(ground >= (this.still ? ROLLING : STOPPED));
    this.waited = this.feet === was && this.still ? this.waited + dt : 0;
    this.afresh = !go && (fresh ? !(ground >= STOPPED) : this.afresh && this.still);
    const squeezed = (!!p.stopKey || stop > MEANT) && stop >= this.last; this.last = p.stop;
    if (go > 0) {
      this.catching = v < (this.catching ? -NEARLY : was % 2 ? -KNOCKED : -STOPPED);
      if (!this.catching) this.back = false;
    } else {
      this.catching = false;
      if (this.stops) this.back = this.back ? v < (fresh ? STOPPED : KNOCKED) : squeezed && (this.afresh || this.waited >= HOLD);
      else if (v > ROLLING || this.waited >= HOLD) this.back = false; // at rest with nobody really on the pedals: back in drive
    }
    const brake = this.catching ? Math.max(go, stop) : this.back && this.stops ? 0 : stop;
    return { throttle: brake > 0 ? 0 : this.back ? stop : go, brake, reverse: this.back };
  }
}
