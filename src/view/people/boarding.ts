import type { Ped, CabState } from '../../contracts/sim';
import { cast, lookFor, walkingChild, type Look } from './cast';

/** A hail from the crowd is given a script (and therefore a new speaker ID)
 * at the door. Follow that person's full seed across the change of ID. */
export class Boarding {
  private incoming?: { seed: number; until: number };
  private riding?: { id: string; look: Look };
  private departures = new WeakMap<Ped, { id: number; look: Look }>();

  observe(peds: readonly Ped[], time: number, cab: Pick<CabState, 'x' | 'z' | 'heading' | 'doorsOpen'>) {
    if (this.incoming && time > this.incoming.until) this.incoming = undefined;
    // Other cabs are boarding people too. Match the kerb-side
    // rear door used by Fare.walkOver, which stops the lead passenger 35cm away.
    if (!cab?.doorsOpen && !this.riding) return; // The test pavement has no cab.
    let nearest = 0.55;
    for (const p of peds) {
      if (!p.underTen && p.anim === 'enter' && cab?.doorsOpen > 0) {
        const c = Math.cos(cab.heading),
          s = Math.sin(cab.heading);
        const d = Math.hypot(p.x - cab.x + 1.5 * c + 0.5 * s, p.z - cab.z + 1.5 * s - 0.5 * c);
        if (d < nearest) {
          nearest = d;
          // About 0.9 s between disappearing from the street and closing the door.
          this.incoming = p.character ? undefined : { seed: p.look, until: time + 2 };
        }
      }
      if (p.anim === 'exit' && this.riding?.id === p.character) this.departures.set(p, { id: p.id, look: this.riding.look });
    }
  }

  street(p: Ped) {
    if (p.underTen && !p.character) return walkingChild(p.look);
    const leaving = this.departures.get(p);
    return leaving?.id === p.id ? leaving.look : lookFor(p.character, p.look);
  }

  seat(ids: readonly string[]) {
    if (ids.length && this.incoming) {
      this.riding = Object.hasOwn(cast, ids[0]) ? undefined : { id: ids[0], look: lookFor('', this.incoming.seed) };
      this.incoming = undefined;
    }
    if (this.riding && !ids.includes(this.riding.id)) this.riding = undefined;
    return ids.map((id) => (this.riding?.id === id ? this.riding.look : lookFor(id)));
  }
}

const manifests = new WeakMap<object, Boarding>();
export function boarding(city: object): Boarding {
  let manifest = manifests.get(city);
  if (!manifest) manifests.set(city, (manifest = new Boarding()));
  return manifest;
}
