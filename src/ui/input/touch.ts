import type { Action } from './bindings';
import { shapeStick } from './shaping';

export type TouchLayout = 'two-handed' | 'one-handed';
/** CSS pixels a thumb slides, from wherever it lands, to full lock or full power: about 11 mm on any phone. */
export const TRAVEL = 72;
/** The Savoy turn is all or nothing, so on that button a lean is enough. */
const LEAN = 24, LOOK_TRAVEL = 220;
/** A thumb at rest in the one-handed layout drives this hard, easing off to hold about 20 mph (m/s). */
const GENTLE = 0.35, CRUISE = 9.5;
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** Both pedals under one thumb. `up` is -1 to 1 from where it landed: resting gives `rest`, up gives more, a short pull lifts off, a longer one brakes. */
export function thumbPedals(up: number, rest: number): { go: number; stop: number } {
  if (up > 0.12) return { go: Math.min(1, rest + ((1 - rest) * (up - 0.12)) / 0.88), stop: 0 };
  if (up > -0.25) return { go: rest * Math.min(1, (up + 0.25) / 0.13), stop: 0 };
  return { go: 0, stop: up > -0.35 ? 0 : Math.min(1, 0.1 + (0.9 * (-up - 0.35)) / 0.65) };
}

/** Where a finger came down. */
export interface Landing { /** The button under it, or null for the bare view. */ action: Action | null; layout: TouchLayout; width: number; height: number; /** x of the gap between brake and accelerator. */ split?: number; mouse?: boolean }
interface Finger {
  action: Action | null; x: number; y: number; /** Where it landed, dragged along once it goes past the end of the travel, so that turning back answers at once. */ ox: number; oy: number;
  /** It may drive when nobody else does. */ able: boolean; looks: boolean; one: boolean; mouse: boolean; split: number | null; /** Which thumb it is, if it landed on the bare view and clearly to one side. */ side: 'left' | 'right' | null;
}

/** What every finger on the glass is doing. A finger keeps the job it landed on until it lifts, and a job that is taken is not given to a second finger until the first one lets go. */
export class Fingers {
  /** Buttons that went down since somebody last emptied this. */ readonly pressed: Action[] = [];
  /** The finger that steers. */ driver: Readonly<Finger> | null = null;
  /** The side of the screen the driving thumb is on. */ side: 'left' | 'right' = 'right';
  /** How much further than usual a thumb slides to full lock: 1 is `TRAVEL`. */ slack = 1;
  private only: 'left' | 'right' | null = null;
  /** The one hand somebody drives with. The buttons stay on its side even when its thumb reaches across. */
  set hand(h: 'left' | 'right' | null) { this.only = h; if (h) this.side = h; }
  private readonly down = new Map<number, Finger>();

  land(id: number, x: number, y: number, at: Landing): void {
    this.lift(id);
    const { action, mouse = false } = at, one = at.layout === 'one-handed', off = x / at.width - 0.5, f: Finger = { action, x, y, ox: x, oy: y, able: false, looks: false, one, mouse, split: null, side: action || Math.abs(off) <= 0.17 ? null : off < 0 ? 'left' : 'right' };
    if (action === 'accelerate' || action === 'brake') f.split = at.split ?? null;
    else if (action) f.able = one && (action === 'savoy' || action === 'handbrake' || action === 'horn' || action === 'boost' || action === 'jump' || action === 'brassHorn'); // with one thumb the button has to steer as well
    else if (!mouse && (one ? y > at.height * 0.3 : x < at.width / 2)) f.able = true;
    else f.looks = !this.looker;
    if (f.able && !this.driver) this.drive(f);
    if (action) this.pressed.push(action);
    this.down.set(id, f);
  }
  slide(id: number, x: number, y: number): void {
    const f = this.down.get(id); if (!f) return;
    f.x = x; f.y = y;
    if (f === this.driver) { const r = this.reach(f); f.ox = clamp(f.ox, x - r, x + r); f.oy = clamp(f.oy, y - TRAVEL, y + TRAVEL); }
    if (f.split !== null) { const over: Action | null = x < f.split - 6 ? 'brake' : x > f.split + 6 ? 'accelerate' : f.action; if (over && over !== f.action) { f.action = over; this.pressed.push(over); } }
  }
  /** If it was driving, a thumb that is already waiting on the glass takes over. */
  lift(id: number): void {
    const f = this.down.get(id); this.down.delete(id); if (!f || f !== this.driver) return;
    this.driver = null; const others = [...this.down.values()].filter((g) => g.able), next = others.findLast((g) => !g.action) ?? others.at(-1); if (next) this.drive(next);
  }
  /** Every finger is off the glass. */ clear(): void { this.down.clear(); this.driver = null; }
  /** Every finger loses its job. The mouse may go on looking round. */ dismiss(): void { for (const [id, f] of this.down) if (!f.mouse) this.down.delete(id); this.driver = null; }

  get steer(): number { const d = this.driver; return d ? shapeStick((d.x - d.ox) / this.reach(d), 0.08, 0) : 0; }
  /** The pedals under the driving thumb in the one-handed layout. The two-handed ones are buttons. */
  pedals(speed: number): { go: number; stop: number } {
    const d = this.driver; if (!d?.one) return { go: 0, stop: 0 };
    return thumbPedals((d.oy - d.y) / TRAVEL, d.action && d.action !== 'savoy' ? 0 : GENTLE * clamp((CRUISE - speed) / 3, 0, 1)); // sounding the horn at a red light must not creep over the line
  }
  /** Buttons being held. */ *held(): Iterable<Action> { for (const f of this.down.values()) if (f.action) yield f.action; }
  /** How far the view has been dragged, -1 to 1 with up positive, or null if nobody is dragging it. */
  get look(): { x: number; y: number } | null { const f = this.looker; return f ? { x: clamp((f.x - f.ox) / LOOK_TRAVEL, -1, 1), y: clamp((f.oy - f.y) / LOOK_TRAVEL, -1, 1) } : null; }
  private get looker(): Finger | undefined { for (const f of this.down.values()) if (f.looks) return f; return undefined; }
  /** This finger drives from now on, measured from where it is. */
  private drive(f: Finger): void { this.driver = f; f.ox = f.x; f.oy = f.y; if (f.side && !this.only) this.side = f.side; }
  private reach(f: Readonly<Finger>): number { return f.action === 'savoy' ? LEAN : TRAVEL * this.slack; }
}
