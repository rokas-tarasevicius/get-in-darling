import type { CabFittings } from '../../contracts';
import type { Action, Bindings } from './bindings';

export const EXTRAS = ['mirror', 'lights', 'brassHorn', 'jump'] as const;
const primary: Partial<Record<Action, string>> = { camera: 'PadCameraHold', light: 'PadLightHold', horn: 'PadHornHold', boost: 'PadBoostHold' };
const isExtra = (a: Action | null): a is keyof CabFittings => EXTRAS.some(k => k === a);

/** A short press retains the original job, a hold operates the extra. Follow remapped buttons.
 * Until the part is fitted even short presses still work immediately. No chords or D-pad conflicts. */
export class PadHolds {
  private readonly waiting = new Map<string, { tap: Action; hold: Action; seconds: number }>();
  clear(): void { this.waiting.clear(); }
  start(code: string, action: Action, bindings: Bindings, fitted?: CabFittings): boolean {
    const name = primary[action], hold = name && bindings.find(name);
    if (!hold || !isExtra(hold) || !fitted?.[hold]) return false;
    this.waiting.set(code, { tap: action, hold, seconds: 0 });
    return true;
  }
  poll(dt: number, down: Set<string>, pressed: (a: Action) => void, held: Set<Action>): void {
    for (const [code, b] of this.waiting) {
      const threshold = 0.34;
      if (!down.delete(code)) {
        if (b.seconds < threshold) pressed(b.tap);
        this.waiting.delete(code);
      } else {
        if (b.seconds < threshold && b.seconds + dt >= threshold) pressed(b.hold);
        b.seconds += dt;
        if (b.seconds >= threshold) held.add(b.hold);
      }
    }
  }
}
