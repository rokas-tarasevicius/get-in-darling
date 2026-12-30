import type { Ride } from '../contracts';
import type { Door } from './places';

/** More doors for short street fares. Use the usual map coordinates and
 * snap to a real cab lane at load time, as for a named door in a script. */
export const hailDoors: Door[] = [
  { id: 'leicester-square-tube', name: 'Leicester Square station', kind: 'station', area: 'West End', at: [530034, 180856], street: 'Cranbourn Street' },
  { id: 'embankment-tube', name: 'Embankment station', kind: 'station', area: 'Charing Cross', at: [530404, 180299], street: 'Northumberland Avenue' },
  { id: 'farringdon-station', name: 'Farringdon station', kind: 'station', area: 'Farringdon', at: [531518, 181850], street: 'Farringdon Road' },
  { id: 'southwark-playhouse', name: 'Southwark Playhouse Borough', kind: 'theatre', area: 'Borough', at: [532129, 179424], street: 'Newington Causeway' },
  { id: 'brunswick-house', name: 'Brunswick House', kind: 'restaurant', area: 'Vauxhall', at: [530195, 177814], street: 'Wandsworth Road' },
  { id: 'kings-cross-road', name: 'King’s Cross Road', kind: 'street', area: 'King’s Cross', at: [530802, 182844], street: 'King’s Cross Road' },
  { id: 'russell-square-east', name: 'Russell Square', kind: 'street', area: 'Bloomsbury', at: [530081, 182061], street: 'Russell Square' },
];

/** A named street can be several miles long. A booking may want a particular
 * end of it, or the turning just before a barrier. Keep the name on the slip.
 * Coordinates are in map metres. Never store an edge number across map bakes. */
export const corners: Record<string, Record<string, [street: string, x: number, z: number]>> = {
  // The southern side of the junction at the Elephant.
  'i-had-a-speech': { elephant: ['elephant-and-castle', 1946, 1077] },
  'the-back-half': { elephant: ['elephant-and-castle', 1946, 1077] },
  // Meet at the Holborn end of Drury Lane, clear of the queue on Great Queen Street.
  'fifty-seconds-in-the-dark': { 'drury-lane': ['drury-lane', 283, -1336] },
  // Meet west of the busy crossing on Holborn Viaduct.
  'the-pillar': { 'holborn-viaduct': ['holborn-viaduct', 1509, -1545] },
  // South end by the Strand, beyond the queue at Tavistock Street.
  'pocket-dial': { 'wellington-street': ['wellington-street', 550, -901] },
  // The north bend is beyond the playable boundary. Collect them at
  // Phillimore Walk and stop at the Campden Hill end of Upper Phillimore.
  'eat-something': {
    'phillimore-gardens': ['phillimore-gardens', -4821, 564],
    'upper-phillimore-gardens': ['campden-hill-road', -4717, 254],
  },
  // The queue is in Friday Street. Meet it on the open side at Queen Victoria Street.
  'no-football': { 'friday-street': ['queen-victoria-street', 2248, -951] },
  // Meet the south end of the Pride cordon from Suffolk Place. The north approach is a one-way trap.
  trousers: { haymarket: ['haymarket', -218, -443] },
  // First part of Gray's Inn Road after passing the works in Theobalds Road.
  'he-sings': { 'grays-inn-road': ['grays-inn-road', 956, -2058] },
  // Vic sees the closed road from the top of Constitution Hill and goes round.
  'fish-knives': { 'constitution-hill': ['duke-of-wellington-place', -1502, 208] },
  // Join Bridge Street from Whitehall to miss the queue across Parliament Square.
  'permission-to-speak': { whitehall: ['whitehall', 149, -65] },
  // Start on the way onto the bridge, facing the right way.
  'services-to-traffic': { 'westminster-bridge-road': ['westminster-bridge-road', 945, 423] },
  // Enter Webber Street at the Waterloo end to take the bumps eastbound.
  'the-worst-road-in-london': { 'webber-street': ['webber-street', 1550, 272] },
  // Board at the last stop before the bridge. Return on the northbound
  // carriageway, immediately past the entrance to the underpass.
  'nine-minutes': {
    'aldwych-stop': ['aldwych', 636, -894],
    'lancaster-place-cone': ['lancaster-place', 644, -783],
    'tunnel-mouth': ['kingsway', 615, -1279],
    // Pull up at the hospital before the divider by Royal Street.
    'st-thomas': ['lambeth-palace-road', 798, 513],
  },
};

/** Start inside the map at Phillimore Walk. Elsewhere stay on the last
 * stretch of Aldwych, Wilton Crescent or Lambeth Palace Road. */
export function approach(ride: Ride, metres: number): number {
  return ['nine-minutes', 'eat-something', 'the-worst-road-in-london', 'fish-knives'].includes(ride.id) ? 55 : metres;
}

/** Approach the bridge from the north. Leave room for six turns after Tavistock Square. */
export function bookingVia(ride: Ride): string[] {
  const via = ride.via ?? [];
  // Pass the shop windows on Brompton Road, then approach the hall
  // from the south to avoid doubling back into the Knightsbridge queue.
  if (ride.id === 'two-santas' && !via.length) return ['harrods', 'exhibition-road'];
  if (ride.id === 'permission-to-speak' && via.length === 1 && via[0] === 'westminster-bridge') return ['whitehall', ...via];
  return ride.id === 'turn-round' && via.length === 1 && via[0] === 'tavistock-square'
    ? [...via, 'leigh-street', 'brunswick-square'] : via;
}
