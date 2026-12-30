import { SFX, takesOf } from './bank';
import { WORLD, type Desk } from './mix';
import { LoopVoice, type Playing, type Rig } from './rig';
import { cueFor, downThePhone, type Cue } from './words';

export { cueFor, downThePhone, type Cue } from './words';

/** The levels in the word list are for the street, which the desk lifts; the story has a way in of its own and has to lift itself. */
const LIFT = WORLD;

/** The interface's own noises, by the names `UiActions.noise` uses. */
const UI: Record<string, [string, number]> = { tick: ['ui/tick', -34], pick: ['ui/pick', -30], open: ['ui/open', -31], close: ['ui/close', -32], print: ['meter/print', -28], tear: ['ui/tear', -29], stamp: ['ui/stamp', -25], plate: ['ui/plate', -28], slip: ['ui/slip', -33], wiper: ['wiper/out', -32], shutter: ['story/camera', -28], chalk: ['ui/chalk', -31], ratchet: ['ui/ratchet', -33] };

/** Sounds asked for by name: the story's, the interface's and the meter's. */
export class Cues {
  private readonly going = new Map<string, { cue: Cue; loop: LoopVoice | null; one: Playing | null; wait: number; phone: boolean }>(); private fare: number | null = null; private tune: Playing | null = null;
  /** Names nobody has given a sound. `tools/audio/words.ts` lists what the writers ask for. */ readonly unknown = new Set<string>();
  /** `person` plays what somebody has recorded for a noise, and says whether there was anything. */
  constructor(private readonly rig: Rig, private readonly desk: Desk, private readonly phone: () => AudioNode, private readonly person: (name: string) => boolean = () => false) {}
  /** The story is told to the player, wherever the camera is: its noises are as near as its voices, and only the street's have a window in the way. */
  private to(phone: boolean): AudioNode { return phone ? this.phone() : this.desk.story; }
  private once(c: Cue, phone: boolean): Playing | null {
    const { rig, desk } = this, outside = c.where === 'out', near = desk.earsInside, pan = phone || c.where === 'dash' ? 0.1 : outside ? -0.35 + 0.2 * rig.random() : (rig.random() - 0.5) * 0.5;
    const one = (sound: string, level: number, when?: number): Playing | null => {
      const o = { level, to: this.to(phone), rate: c.rate, pan, when, lowpass: Math.min(c.lowpass ?? 19000, outside && !phone ? 13000 - 8500 * near : 19000), ...(outside && !phone ? { send: -7, sendTo: desk.echo.input } : phone ? {} : { send: -6, sendTo: desk.cabin }) };
      if (/^horn\//.test(sound)) return rig.hold(sound, { ...o, length: c.length ?? 0.55 });
      // A piece out of something that goes on for ever comes and goes. Cut off, it sounds like a fault.
      const goes = SFX[takesOf(sound)[0]]?.l, own = sound === c.sound, length = own && c.length ? c.length : goes ? 3.5 : undefined;
      return rig.shot(sound, { ...o, ...(length && { length }), ...(own && c.from && { from: c.from }), ...(length && (goes || length > 1.4) && { fade: 0.5 }) });
    }, level = c.level + LIFT;
    // One pair of hands: a new tune on the keyboard ends the old one.
    const hands = /^story.keys-/.test(c.sound); if (hands) this.tune?.stop(0.12);
    const first = one(c.sound, level); if (hands) this.tune = first; if (first) for (const [sound, after, db] of c.then ?? []) one(sound, level + db, rig.now + after); return first;
  }
  /** `on` true starts a sound that goes on, false stops it, left out plays it once. Answers false when it does not know the name. */
  story(name: string, on?: boolean): boolean {
    if (on === false) { const g = this.going.get(name); if (g) { g.loop?.set(-99); g.one?.stop(0.25); const { loop } = g; if (loop) setTimeout(() => loop.dispose(), 1500); this.going.delete(name); } return true; }
    if (on === undefined && this.person(name)) return true;
    const cue = cueFor(name); if (cue === undefined) { this.unknown.add(name); return false; } if (!cue) return true; const phone = downThePhone(name);
    if (!on && this.person(name)) return true;
    if (!on) { const all = [cue.sound, ...(cue.then ?? []).map((t) => t[0])]; if (all.every((n) => takesOf(n).some((t) => this.rig.bank.ready(t)))) this.once(cue, phone); else void this.rig.bank.load(...all).then(() => this.once(cue, phone)); return true; }
    if (!this.going.has(name)) this.going.set(name, { cue, loop: null, one: null, wait: 0, phone }); return true;
  }
  ui(kind: string): void { const u = UI[kind]; if (u) this.rig.shot(u[0], { level: u[1], to: this.desk.ui, rate: 0.96 + 0.08 * this.rig.random() }); }
  /** Tell it what is on the meter, in pence, or null when it is off. It ticks, starts and stops by itself. */
  meter(pence: number | null): void {
    const was = this.fare; if (pence === was) return; this.fare = pence; const at = { to: this.desk.in.cab, pan: 0.12 };
    if (was === null) this.rig.shot('meter/start', { level: -32, ...at }); else if (pence === null) this.rig.shot('meter/stop', { level: -32, ...at }); else if (pence > was) this.rig.shot('meter/tick', { level: -38, ...at, rate: 0.97 + 0.06 * this.rig.random() });
  }
  /** The receipt, and how they paid. */
  paid(how: 'card' | 'cash' | 'declined' = 'card'): void { const { rig, desk } = this, to = desk.in.cab, t = rig.now; if (how === 'cash') rig.shot('story/coins', { level: -31, to, pan: -0.1 }); else { rig.shot('card/beep', { level: -34, to, pan: 0.1 }); rig.shot(how === 'card' ? 'card/ok' : 'card/no', { level: -33, to, pan: 0.1, when: t + 0.7 }); } if (how !== 'declined') rig.shot('meter/print', { level: -34, to, pan: 0.12, when: t + (how === 'card' ? 1.5 : 0.8) }); }
  update(dt: number, looped: (name: string) => boolean): void {
    for (const g of this.going.values()) { if (looped(g.cue.sound)) { g.loop ??= new LoopVoice(this.rig, g.cue.sound, this.to(g.phone), { filter: 'lowpass', tau: 0.3 }); g.loop.set(g.cue.level + LIFT, g.cue.rate ?? 1, Math.min(g.cue.lowpass ?? 19000, g.cue.where === 'out' ? 13000 - 8500 * this.desk.earsInside : 19000)); } else if ((g.wait -= dt) <= 0) { g.one = this.once(g.cue, g.phone); g.wait = g.one ? g.one.length + (g.cue.again ?? 1) : 0.2; } }
  }
  clear(): void { for (const n of [...this.going.keys()]) this.story(n, false); this.fare = null; }
}
