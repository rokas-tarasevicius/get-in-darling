import type { WeatherState } from '../contracts';

/**
 * Things you both see and hear. The amber lamp and the relay behind the dash, the blade and its squeak, only agree if both keep
 * the same time, so these follow `src/view/cab` to the letter. Change one, change the other.
 */

/** Whether the indicator lamp is lit. `time` is the frame's animation clock, `FrameInput.time`. */
export const blinkOn = (time: number): boolean => time % 0.8 < 0.4;

/** Wipers in turns a second: out and back is one turn. */
export const wipeRate = (w: Pick<WeatherState, 'rain' | 'snow'>): number => { const p = Math.max(w.rain, w.snow * 0.64); return p > 0.01 ? 0.46 + 1.1 * p : 0; };
/** Runs the wipers. They always finish the stroke they are on. */
export class Wipers {
  /** 0 to 1 through a turn: out until a half, then back. 0 is parked. */ turn = 0; /** Turns a second while moving. */ rate = 0;
  step(dt: number, w: Pick<WeatherState, 'rain' | 'snow'>): 'out' | 'back' | null {
    const want = wipeRate(w), was = this.turn; if (!want && !was) { this.rate = 0; return null; }
    this.rate = want || this.rate || 0.46; this.turn += dt * this.rate; const over = this.turn >= 1; if (over) this.turn = want ? this.turn % 1 : 0;
    return (was === 0 && this.turn > 0) || (over && want) ? 'out' : was < 0.5 && this.turn >= 0.5 ? 'back' : null;
  }
}
