/** Where everybody begins: on Westminster Bridge on a bright winter morning, with Big Ben straight ahead and somebody half way over with an arm out. */
import type { P2, Place, SimMap } from '../contracts';
import { FIRST_FARE } from './hails';
import { kerbOn } from './places';
import { crow } from './trip';

export type Stand = P2 & { heading: number };
const BRIDGE = 'westminster-bridge';
/** In the left lane going west: any nearer and the usual camera cuts the top off the tower. */ export const START: Stand = { x: 572, z: 342.8, heading: (271 * Math.PI) / 180 };
/** For the front page: the same spot on the other side of the road, nose to the lens and the tower behind the roof. */ export const FRONT: Stand = { x: 572, z: 334.7, heading: (91.3 * Math.PI) / 180 };
/** Morning, because then the sun is on this side of the tower. By three it stands behind it. */
export const OPENING = { minutes: 10 * 60 + 5, hail: FIRST_FARE, /** Right under the tower and along the river. The other way is Parliament Square, and there everybody stands. */ to: 'embankment-tube' };

export interface Opening { cab: Stand; front: Stand; /** Where the first passenger stands. */ kerb: Place }
/** Null on a map without the bridge: the small ones in tests. */
export function openingOn(map: SimMap): Opening | null {
  const bridge = map.places.find((p) => p.id === BRIDGE && crow(p.stop, START) < 250), stop = bridge && kerbOn(map, BRIDGE, { x: 430, z: 350 });
  return bridge && stop ? { cab: START, front: FRONT, kerb: { ...bridge, stop } } : null;
}
/** Where a cruise from here begins. The map's own stop on the bridge faces away from everything people come for. */
export const standAt = (map: SimMap, p: Place): Stand => (p.id === BRIDGE && openingOn(map)?.cab) || p.stop;
export const atOpening = (c: Stand, at: Stand = START): boolean => crow(c, at) < 4 && Math.cos(c.heading - at.heading) > 0.98;
