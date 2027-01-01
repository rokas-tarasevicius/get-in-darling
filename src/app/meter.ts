/**
 * The number on the front page while London is on its way: which part of the waiting is over. Bytes alone do not say that: they came in by leaps, and then it stood at 76 while the
 * world was put together. So it is a share of time: what has gone by, against that and what the line and the work still take, as far as anybody can tell by now.
 */
export interface Left { /** Seconds since the page was asked for, bytes that have come since, bytes still to come. */ seconds: number; got: number; bytes: number; /** Seconds of work that are left on a good computer once everything is here. */ work: number; /** Nothing gets through. */ stuck: boolean }
/** What a line is taken for before it has shown what it is: bytes a second, and for how many seconds that guess counts. */
const GUESS = 2.5e6, TRUST = 0.7;
/** Work goes on while the bytes come, and several things at once: only this part of it is added to what the line takes. The same when the line is done, or the number would stand still there. */ const BESIDE = 0.6;

export class Meter {
  private best = 0;
  /** 0 to 1, and never backwards. */
  read({ seconds, got, bytes, work, stuck }: Left): number {
    if (stuck) return this.best; const rate = (got + GUESS * TRUST) / (seconds + TRUST), line = bytes / Math.max(1, rate), left = line + work * BESIDE;
    return (this.best = Math.max(this.best, Math.min(1, seconds / Math.max(1e-6, seconds + left))));
  }
}
