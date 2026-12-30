import type { Object3D } from 'three';
import { familyCast } from './cast';

/** A fare owns its walkers until the tick that removes them. The door can
 * already be open on approach, and still be open once everyone is seated. */
export function seatedPassengers(fare?: { phase: string; people: readonly string[]; peds: readonly number[] } | null) {
  return fare && (fare.phase === 'riding' || (fare.phase === 'boarding' && !fare.peds.length)) ? fare.people : [];
}

export function seatOrder(ids: readonly string[]) {
  if (ids.length > 5) throw new RangeError('A cab seats at most five passengers');
  // Barrie is carried between the two women.
  if (ids.length === 3 && ids.includes('beryl') && ids.includes('glenda') && ids.includes('barrie'))
    return ['beryl', 'barrie', 'glenda'];
  return familyCast(ids);
}

/** Same bench, inward-facing tip-ups and shoulder spacing on both sides of the glass. */
export function sit(root: Object3D, ids: readonly string[], i: number, anchor: (name: string) => Object3D) {
  if (i >= 3) {
    const side = i === 3 ? -1 : 1;
    root.position.set(0.468 * side, 0.725, 1.045);
    root.rotation.y = -side * 1.23;
    return;
  }
  const count = ids.length;
  root.position.copy(anchor('Seat' + (count === 1 ? 'C' : count === 2 ? 'LR'[i] : 'LCR'[i])).position);
  if (count === 2) root.position.x *= ids.includes('julian') && ids.includes('dougie') ? 0.89 : 0.54;
  if (count === 3) root.position.x *= 0.865;
  if (count > 3) root.position.x *= 0.74;
  root.rotation.y = Math.PI + root.position.x * 0.33;
}
