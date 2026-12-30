import type { Desk } from './mix';
import { clamp, type Rig } from './rig';

/** Things that happen once in a while, somewhere out there. */
export class Chance {
  hushed = false;
  private readonly waits = new Map<string, number>();
  constructor(readonly rig: Rig, readonly desk: Desk) {}
  /** Counts down a named wait and says when it is over. `every` seconds on average, never less than half that and never more than one and a half. */
  due(name: string, dt: number, every: number): boolean {
    const w = this.waits.get(name); if (w === undefined) { this.waits.set(name, every * this.rig.random()); return false; } if (every > 1e5) return false;
    // A wait that was set when this was rare is cut short when it becomes common.
    const left = Math.min(w, every * 1.6) - dt; if (left > 0) { this.waits.set(name, left); return false; } this.waits.set(name, every * (0.5 + this.rig.random())); return true;
  }
  /** Makes the next one come soon. */ hurry(name: string, seconds = 0.5): void { this.waits.set(name, seconds); }
  /** Somewhere between two numbers. */ between(a: number, b: number): number { return a + (b - a) * this.rig.random(); }
  /** Plays one take of a sound out in the street. `level` is what reaches the ears, `d` how far off it sounds in metres: the top goes, the echo grows. */
  say(name: string, level: number, o: { d?: number; pan?: number; rate?: number; top?: number; send?: number; after?: number } = {}): void {
    if (this.hushed) return;
    const { rig, desk } = this, d = o.d ?? 20;
    rig.shot(name, { level, to: desk.out.city, pan: clamp(o.pan ?? this.between(-0.75, 0.75), -1, 1), rate: o.rate ?? this.between(0.95, 1.05), lowpass: o.top ?? 15000 / (1 + d / 70), send: o.send ?? -8 + Math.min(6, d / 30), sendTo: desk.echo.input, when: o.after ? rig.now + o.after : undefined });
  }
  reset(): void { this.waits.clear(); }
}
