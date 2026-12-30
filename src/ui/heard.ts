/** What a driver hears in the street and has to act on, for whoever cannot hear it: a siren coming up, a horn that means them. Shown with “Write sounds down”. */
import type { SimEvents, SimWorld } from '../contracts';

type World = Pick<SimWorld, 'cab' | 'vehicles' | 'time'>;
/** Metres. */
const SIREN = 85, HORN = 14;
/** Seconds before the same thing is written down again. */
const AGAIN = { siren: 25, horn: 12 };

export function sideOf(cab: { x: number; z: number; heading: number }, at: { x: number; z: number }): string {
  const dx = at.x - cab.x, dz = at.z - cab.z, ahead = dx * Math.sin(cab.heading) - dz * Math.cos(cab.heading), right = dx * Math.cos(cab.heading) + dz * Math.sin(cab.heading);
  return Math.abs(ahead) >= Math.abs(right) ? (ahead > 0 ? 'ahead' : 'behind you') : right > 0 ? 'on your right' : 'on your left';
}
export class Heard {
  private readonly sirens = new Map<number, number>(); private horned = -Infinity;
  constructor(private readonly world: World, private readonly say: (words: string) => void) {}
  /** Every now and then, while somebody is driving. */
  listen(): void {
    const { cab, vehicles, time } = this.world;
    for (const v of vehicles) {
      if (!v.siren || Math.hypot(v.x - cab.x, v.z - cab.z) > SIREN || time - (this.sirens.get(v.id) ?? -Infinity) < AGAIN.siren) continue;
      if (this.sirens.size > 20) this.sirens.clear(); this.sirens.set(v.id, time); this.say(`siren ${sideOf(cab, v)}`);
    }
  }
  horn(e: SimEvents['horn']): void {
    const { cab, time } = this.world; if ((e.why !== 'hurry' && e.why !== 'anger') || Math.hypot(e.x - cab.x, e.z - cab.z) > HORN || time - this.horned < AGAIN.horn) return;
    this.horned = time; this.say(`horn ${sideOf(cab, e)}`);
  }
}
