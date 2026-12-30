/** How long the picture that is about to be shown lasts, worked out from when the browser says it is drawing it. */
export interface Tick { /** Seconds for the game to move on by. */ dt: number; /** The page was asleep or stuck, and the time that went by did not happen. */ stalled: boolean; /** Seconds that really went by since the picture before, however long that was. */ gap: number }

/** Longer than this and we were away, not slow: unless the picture before was a long one too (`SLOW`). A machine that draws two a second is not away twice a second. */
const AWAY = 0.5, SLOW = 0.2;
/** Nobody draws for this long. The computer has been asleep. */
const ASLEEP = 10;
/** The most one picture may move the world on by. Slower than this and London slows down instead of jumping. */
const MOST = 0.1;
/** Seconds of getting only every second refresh before we look whether the screen itself has slowed down, or we have. Twice as long after each time that it was us, up to a minute. */
const DOUBT = 8, PATIENT = 60;
/** Refreshes for which nothing is drawn to find that out: the first may still be waiting for the last picture. */
const HUSH = 3;

/**
 * Turns the browser's frame times into even steps. Screens are regular but the clock that reports them is not always: some browsers
 * round to whole milliseconds. A step that is nearly a whole number of refreshes is taken as exactly that, and what is lost or gained is paid back.
 */
export class FrameClock {
  private last = NaN; private before = 0; private beaten = NaN; private readonly recent: number[] = []; private owed = 0; private doubt = 0; private wait = DOUBT; private hush = 0; /** Seconds between refreshes of this screen, as far as we can tell. */ period = 1 / 60;

  /** Leave this refresh out: with nothing to draw, the time to the next one is the screen's own. Without this look a machine that was a little too slow was taken for a slow screen, and nobody helped it. */
  get quiet(): boolean { return this.hush > 0; }
  /** Call at every refresh of the screen, drawn or not. Only this says how fast the screen is: we may be drawing less often than it asks. */
  beat(now: number): void {
    const raw = (now - this.beaten) / 1000; this.beaten = now;
    if (this.hush > 0) { if (--this.hush) return; this.doubt = 0; if (raw > this.period * 1.6 && raw < 0.05) { this.period = usual(this.recent); this.wait = DOUBT; } else { this.wait = Math.min(PATIENT, this.wait * 2); this.recent.length = 0; } return; }
    if (!(raw > 0.001) || raw > 0.05) return;
    this.recent.push(raw); if (this.recent.length > 40) this.recent.shift(); if (this.recent.length < 9) return;
    const seen = usual(this.recent); if (seen > this.period * 1.6) { if ((this.doubt += raw) >= this.wait) this.hush = HUSH; return; } this.doubt = 0; this.period = seen;
  }
  /** Call when a picture is going to be drawn. `now` in milliseconds, as given to a `requestAnimationFrame` callback. */
  next(now: number): Tick {
    const raw = (now - this.last) / 1000, { before } = this; this.last = now;
    if (!(raw > 0)) return { dt: 0, stalled: false, gap: 0 };
    this.before = raw;
    if (raw > AWAY) { this.owed = 0; return raw < ASLEEP && before > SLOW ? { dt: MOST, stalled: false, gap: raw } : { dt: 1 / 60, stalled: true, gap: raw }; }
    const n = Math.max(1, Math.round(raw / this.period)), even = n * this.period;
    let dt = Math.abs(raw - even) < this.period * 0.2 ? even : raw; this.owed += raw - dt;
    const back = Math.max(-0.0005, Math.min(0.0005, this.owed * 0.1)); dt += back; this.owed -= back;
    return { dt: Math.min(MOST, dt), stalled: false, gap: dt };
  }
  /** The next frame is the first one after a break. */
  reset(): void { this.last = this.beaten = NaN; this.before = this.owed = this.hush = 0; }
}
/** The usual time between refreshes: the average of all that came in good time. Those that took much longer than the quick ones were missed. */
function usual(all: readonly number[]): number { const s = [...all].sort((a, b) => a - b), quick = s[Math.floor(s.length / 10)], good = s.filter((v) => v > quick * 0.7 && v < quick * 1.35); return good.reduce((a, b) => a + b, 0) / good.length; }
