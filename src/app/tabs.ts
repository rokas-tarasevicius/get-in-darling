/**
 * One browser has one log book, so only one tab can have the cab out: two would write over each other's nights. The tabs say on a wire of their own
 * who is driving. Whoever wants the cab as well is asked first, and then the other tab writes everything down, stops, and never writes again.
 */
import { SLUG } from '../contracts/name';

type Word = { from: string; say: 'who' | 'out' | 'home' | 'take'; /** When it was said, by the clock on the wall. */ at: number; /** When the tab that says it set off. */ since: number };
/** What a `BroadcastChannel` does. */
export interface Wire { postMessage(v: unknown): void; onmessage: ((e: MessageEvent) => void) | null; close(): void }
export interface TabsOptions { wire: Wire; id: string; /** Stop for good: the cab belongs to another tab now. `write` first, unless this tab was asleep and the other one has long since driven off. */ giveUp(write: boolean): void; /** Another tab has taken the cab out, or put it back. */ changed?(): void }

/** How long a tab may take to put its things down, milliseconds. One that has crashed never answers. */
const PATIENCE = 900;
export class Tabs {
  private other: string | null = null; private out = false; private since = 0; private gone = false; private waiting: (() => void) | null = null;
  constructor(private readonly o: TabsOptions) { o.wire.onmessage = (e) => this.hear(e.data as Word); this.say('who'); }
  /** Another tab is driving. */ get elsewhere(): boolean { return this.other !== null; }
  /** This tab had the cab, and another one has it now. */ get over(): boolean { return this.gone; }

  /** We are on the road, or back on the front page. */
  drive(out: boolean): void { if (this.gone || out === this.out) return; this.out = out; if (out) this.since = Date.now(); this.say(out ? 'out' : 'home'); }
  /** Has the other tab stop. Resolves when it has written everything down, or when it plainly is not there any more. */
  take(): Promise<void> { return new Promise((go) => { const t = setTimeout(() => this.waiting?.(), PATIENCE); this.waiting = () => { clearTimeout(t); this.waiting = null; this.other = null; go(); }; this.say('take'); }); }
  /** The page is closing. */
  close(): void { this.drive(false); this.o.wire.onmessage = null; this.o.wire.close(); }

  private say(say: Word['say']): void { try { this.o.wire.postMessage({ from: this.o.id, say, at: Date.now(), since: this.since } satisfies Word); } catch { /* It has been closed. */ } }
  private hear(w: Word): void {
    if (!w || w.from === this.o.id) return;
    if (w.say === 'who') { if (this.out) this.say('out'); return; }
    if (w.say === 'take') { if (this.out) this.stop(Date.now() - w.at < PATIENCE); return; }
    if (w.say === 'home') { if (this.other !== w.from) return; this.other = null; this.waiting?.(); this.o.changed?.(); return; }
    // Two are out: one was asleep in the background when the other set off. The player is in the one that went last. That one says so again, and the other stops.
    if (this.out) { if (w.since > this.since || (w.since === this.since && w.from > this.o.id)) this.stop(false); else return this.say('out'); }
    this.other = w.from; this.o.changed?.();
  }
  private stop(write: boolean): void { this.gone = true; this.o.giveUp(write); this.out = false; this.say('home'); }
}
/** The wire between the tabs of this browser, or null where there is none. */
export function openWire(): Wire | null { try { return typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(`${SLUG}.cab`); } catch { return null; } }
