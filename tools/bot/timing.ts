import type { GameController } from '../../src/game';
import type { StoryRide } from '../../src/story';

export interface Timing {
  seconds: number;
  /** Whole gaps over forty seconds, measured from the end of one line to the start of the next. */
  quiet: number[];
  /** Approach lines the cab beat to the door. Traffic interruptions do not count. */
  skipped: string[];
}
export interface RideTiming extends Timing { id: string; /** Road dialogue still playing once parked, before the goodbye. */ overrun: number }
export interface ShiftTiming extends Timing { rides: RideTiming[] }

const empty = (): Timing => ({ seconds: 0, quiet: [], skipped: [] });
const gap = (row: Timing, seconds: number): void => { if (seconds > 40 + 1e-6) row.quiet.push(seconds); };

/** One clock for the entire shift, another for each script. A linked booking
 * has one receipt but two scripts. The shift includes time looking for a fare. */
export class Stopwatch {
  readonly shift: ShiftTiming = { ...empty(), rides: [] };
  private current?: RideTiming;
  private script?: StoryRide;
  private lastLine = 0;
  private lastRideLine = 0;
  private counted = 0;

  observe(game: GameController, seconds: number): void {
    const dt = seconds - this.shift.seconds;
    this.shift.seconds = seconds;
    const fare = game.inside.fare, riding = fare?.phase === 'riding' ? fare : null;
    const script = riding?.story, id = script?.ride.id ?? riding?.id;
    const speaking = !!game.view.state.story?.line;
    if (speaking) { gap(this.shift, seconds - this.lastLine - dt); this.lastLine = seconds; }
    // Saving during departure restores the goodbye. Keep that reprise in
    // the same row until the receipt actually changes hands.
    if (fare?.phase === 'leaving') return;
    if (this.current && this.current.id !== id) this.closeRide();
    // Unscripted street fares have an empty id and still take time. Their
    // whole journey counts as one gap if it lasts over forty seconds.
    if (id === undefined) return;
    if (!this.current) {
      this.current = { ...empty(), id, overrun: 0 };
      this.shift.rides.push(this.current);
      this.lastRideLine = 0;
    }
    this.current.seconds += dt;
    if (!script) return;
    if (script !== this.script) { this.script = script; this.counted = 0; }
    if (speaking) { gap(this.current, this.current.seconds - this.lastRideLine - dt); this.lastRideLine = this.current.seconds; }
    if (fare?.arrived && script.part === 'road') this.current.overrun += dt;
    while (this.counted < script.skipped.length) {
      const id = script.skipped[this.counted++].id;
      this.current.skipped.push(id);
      this.shift.skipped.push(id);
    }
  }
  private closeRide(): void {
    if (this.current) gap(this.current, this.current.seconds - this.lastRideLine);
    this.current = undefined;
    this.script = undefined;
  }
  finish(): ShiftTiming {
    this.closeRide();
    gap(this.shift, this.shift.seconds - this.lastLine);
    return this.shift;
  }
}
