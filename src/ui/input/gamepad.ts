import { shapeLook, shapeStick } from './shaping';

/** The parts of the browser's `Gamepad` used here. */
export interface PadLike { readonly index: number; readonly id: string; readonly mapping: string; readonly connected: boolean; readonly buttons: readonly { readonly pressed: boolean; readonly value: number }[]; readonly axes: readonly number[] }
/** A pad in the standard layout: 17 buttons from 0 to 1, and left x, left y, right x, right y with down positive. */
export interface PadReading { buttons: number[]; sticks: number[] }

/** Hat switch positions clockwise from up, as d-pad buttons. */
const HAT = [[12], [12, 15], [15], [15, 13], [13], [13, 14], [14], [14, 12]];

/** Reads any pad as if it had the standard layout. For pads the browser does not know, a guess from the two shapes nearly all of them have. */
export function standardise(p: PadLike): PadReading {
  const b = (i: number): number => { const k = p.buttons[i]; return k ? Math.max(0, Math.min(1, k.value || (k.pressed ? 1 : 0))) : 0; };
  const a = (i: number): number => p.axes[i] || 0, sticks = (...i: number[]): number[] => i.map((k) => Math.max(-1, Math.min(1, a(k))));
  const all = (n: number): number[] => Array.from({ length: 17 }, (_, i) => (i < n ? b(i) : 0));
  if (p.mapping === 'standard') return { buttons: all(17), sticks: sticks(0, 1, 2, 3) };
  if (p.axes.length >= 6 && p.axes.length < 10 && p.buttons.length <= 11) {
    // Xbox pads through the plain Linux driver: triggers and d-pad are axes. A trigger rests at -1, but reads 0 until it is first touched.
    const pull = (i: number): number => (a(i) ? (Math.max(-1, Math.min(1, a(i))) + 1) / 2 : 0), way = (i: number, s: number): number => (a(i) * s > 0.5 ? 1 : 0);
    return { buttons: [b(0), b(1), b(2), b(3), b(4), b(5), pull(2), pull(5), b(6), b(7), b(9), b(10), way(7, -1), way(7, 1), way(6, -1), way(6, 1), b(8)], sticks: sticks(0, 1, 3, 4) };
  }
  const buttons = all(12);
  if (p.buttons.length >= 12) [buttons[0], buttons[1], buttons[2]] = [b(1), b(2), b(0)]; // older PlayStation and Logitech pads count left, bottom, right, top
  if (p.axes.length >= 10) { const at = a(9); if (at && Math.abs(at) <= 1.05) for (const i of HAT[Math.round((at + 1) * 3.5) % 8]) buttons[i] = 1; } // past 1 is let go, 0 is not touched yet
  else for (let i = 12; i < 17; i++) buttons[i] = b(i);
  return { buttons, sticks: sticks(0, 1, 2, p.axes.length > 5 ? 5 : 3) };
}

/** A button goes down at a firmer push than it comes up at, so a finger resting on a trigger does not chatter. */
const DOWN = 0.35, UP = 0.2, STIRRED = 0.25;
/** The same for noticing a finger on a trigger at all, or a light touch would make the brake lights flicker. */
const TOUCHED = 0.065, CLEAR = 0.035;

/** Whichever gamepad was used last. Pads may come and go at any time, and something that is not really a pad is left alone until it moves. */
export class Pads {
  /** Codes of the buttons that went down at the last poll. */ pressed: string[] = [];
  /** The pad in use, for its name and its motors. */ pad: PadLike | null = null;
  steer = 0; look = { x: 0, y: 0 }; /** Anything held or pushed right now. */ busy = false; /** The sticks as they are: left x, left y, right x, right y, down positive. */ sticks: readonly number[] = [0, 0, 0, 0];
  get buttons(): readonly number[] { return this.values; }
  private values: number[] = []; private readonly down = new Set<number>(); private readonly touched = new Set<number>(); private readonly muted = new Set<number>();
  private readonly known = new Map<number, { id: string; centred: boolean[] }>();

  /** `sharp` is 1 for the usual steering, less for lazier and more for sharper. */
  poll(list: readonly (PadLike | null)[], deadzone: number, sharp = 1): void {
    const live = Array.from(list).filter((p): p is PadLike => !!p?.connected).map((pad) => {
      const r = standardise(pad); if (pad.mapping === 'standard') return { pad, r };
      // An axis that has never been near its middle is not a stick. Odd devices turn up as pads with one stuck at the end.
      let k = this.known.get(pad.index); if (k?.id !== pad.id) this.known.set(pad.index, (k = { id: pad.id, centred: [] }));
      const { centred } = k; r.sticks = r.sticks.map((v, i) => ((centred[i] ||= Math.abs(v) < STIRRED) ? v : 0));
      return { pad, r };
    });
    const stirred = live.filter(({ r }) => r.buttons.some((v) => v >= DOWN) || r.sticks.some((v) => Math.abs(v) > STIRRED));
    const same = (l: { pad: PadLike }): boolean => l.pad.index === this.pad?.index && l.pad.id === this.pad.id;
    const now = stirred.find(same) ?? stirred[0] ?? live.find(same) ?? live.find((l) => l.pad.mapping === 'standard');
    if (!now || !same(now)) { this.down.clear(); this.touched.clear(); this.muted.clear(); }
    this.pad = now?.pad ?? null; this.pressed = []; this.values = now?.r.buttons ?? [];
    this.values.forEach((v, i) => {
      if (v < CLEAR) this.touched.delete(i); else if (v >= TOUCHED) this.touched.add(i);
      if (v < UP) { this.down.delete(i); this.muted.delete(i); } else if (v >= DOWN && !this.down.has(i)) { this.down.add(i); this.pressed.push(`Pad${i}`); }
    });
    const [x, , lx, ly] = (this.sticks = now?.r.sticks ?? [0, 0, 0, 0]);
    this.steer = shapeStick(x, deadzone, undefined, Math.max(0.3, Math.min(0.9, 0.6 * sharp))); this.look = shapeLook(lx, -ly, deadzone);
    this.busy = this.down.size > 0 || this.steer !== 0 || this.look.x !== 0 || this.look.y !== 0;
  }
  /** Buttons held down, as codes. */
  *held(): Iterable<string> { for (const i of this.down) if (!this.muted.has(i)) yield `Pad${i}`; }
  /** How far a button or trigger is pressed. Only the very ends are trimmed: the least touch is nothing, and all the way is all the way. */
  pedal(code: string): number { const i = +code.slice(3), v = this.touched.has(i) && !this.muted.has(i) ? this.values[i] : 0; return v > 0.97 ? 1 : v; }
  /** Ignores a button until it is let go. */
  mute(code: string): void { this.muted.add(+code.slice(3)); }
  /** Ignores everything that is down until it is let go, but for the triggers: menus have no use for those, so a foot already on one is there to drive. */
  hush(): void { for (const i of this.down) if (i !== 6 && i !== 7) this.muted.add(i); }
}
