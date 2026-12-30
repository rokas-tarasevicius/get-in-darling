import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { loadSimMap } from '../../src/map';
import { fileSource } from '../../src/map/node';
import { createSimWorld } from '../../src/sim/world';
import { HailStand, spotAt, waitAt, walled } from '../../src/game/hails';
import { newLife } from '../../src/game/life';
import { createRng } from '../../src/sim/rng';
import { approach, bookingVia } from '../../src/game/booking';
import { inside, pointAt } from '../../src/game/trip';
import { Places } from '../../src/game/places';
import { libraryOf, readContent } from '../../tools/story/files';
import { emptyLibrary, parseHeader, type RideScript } from '../../src/story';

const map = await loadSimMap(fileSource());

function booking(id: string, pickup: string, via: string[], dropoff: string): RideScript {
  const ride = parseHeader(id, `# title: At the barrier
# passengers: crystal
# pickup: ${pickup}
# via: ${via.join(', ')}
# dropoff: ${dropoff}
`, 'ride').header.ride;
  return { ride, kind: 'ride', ink: '', pace: {}, actions: [], hash: '', about: '', cast: {}, knots: [], keeps: [] };
}

it('has nobody in a story wait inside a house, or further off than a cab can pull up', () => {
  const library = libraryOf(readContent()), { rides } = library, places = new Places(map, library), lost: string[] = []; let moved = 0; expect(rides.length).toBeGreaterThan(60);
  for (const { ride } of rides) { const p = places.get(ride.pickup, ride); if (!p) continue; const s = waitAt(map, p, ride.passengers.length), o = spotAt(p), far = Math.hypot(s.x - o.x, s.z - o.z); if (far) moved++;
    ride.passengers.forEach((_, i) => { if (walled(map, s.x - Math.sin(s.heading) * i * 0.8, s.z + Math.cos(s.heading) * i * 0.8)) lost.push(`${ride.id} at ${ride.pickup}, number ${i + 1}`); }); if (far > 14.2) lost.push(`${ride.id} waits ${far.toFixed(0)} m from the stop`); }
  expect(lost).toEqual([]); expect(moved).toBeLessThan(rides.length / 3);
});

it('has nobody put an arm up inside a house', () => {
  const lost: string[] = []; let fares = 0;
  for (const at of ['garlick-hill', 'lamb', 'neal-street', 'monmouth-street', 'soho', 'seven-dials', 'brick-lane', 'covent-garden']) {
    const place = map.places.find((p) => p.id === at); if (!place) continue; const world = createSimWorld({ map, cab: place.stop }), stand = new HailStand(world, [], createRng(4), new Places(map, emptyLibrary()));
    for (let i = 0; i < 260; i++) { stand.update(1, newLife(), { month: 3, half: 'night', minutes: 1200, weekday: 5, weather: 'clear', flags: {} }, 9); for (const o of stand.offers) { fares++; if (walled(map, o.plan.from.x, o.plan.from.z)) lost.push(`${at}: ${o.plan.from.name} ${o.plan.from.x.toFixed(0)},${o.plan.from.z.toFixed(0)}`); } if (stand.offers.length) stand.clear(); }
  }
  expect(fares).toBeGreaterThan(25); expect(lost).toEqual([]);
});

it.each([
  ['no-football', 4, 25, 1000, 'farringdon-road', 'friday-street', 'queen-victoria-street'],
  ['trousers', 6, 26, 690, 'marlborough-road', 'haymarket', 'piccadilly'],
  ['fish-knives', 12, 31, 1260, 'grosvenor-crescent', 'constitution-hill', 'the-mall'],
] as const)('%s can reach its corner and leave while the street is closed', (id, month, day, minutes, from, via, to) => {
  const world = createSimWorld({ map, clock: { month, day, minutes } });
  const script = booking(id, from, [via], to);
  const places = new Places(world.map, { ...emptyLibrary(), rides: [script] });
  expect(places.missing).toEqual([]);
  const usual = places.get(via)!, corner = places.get(via, script.ride)!;
  expect(corner.id).toBe(via);
  expect(corner.stop.edge).not.toBe(usual.stop.edge);
  expect(places.get(via)).toBe(usual);
  const g = world.map.graph;
  expect(g.route(places.get(from)!.stop, corner.stop, 'cab')).toBeTruthy();
  expect(g.route(corner.stop, places.get(to)!.stop, 'cab')).toBeTruthy();
});

it('makes room for the requested turns without changing the booking or other fares', () => {
  const { ride } = booking('turn-round', 'euston', ['tavistock-square'], 'russell-square');
  expect(bookingVia(ride)).toEqual(['tavistock-square', 'leigh-street', 'brunswick-square']);
  expect(bookingVia({ ...ride, id: 'other' })).toEqual(['tavistock-square']);
});

it('takes the Santas past the windows and comes up to the hall from the south', () => {
  const s = booking('two-santas', 'lanesborough', [], 'albert-hall');
  const places = new Places(map, { ...emptyLibrary(), rides: [s] });
  const via = bookingVia(s.ride);
  expect(via).toEqual(['harrods', 'exhibition-road']);
  const [shop, road, hall] = [...via, s.ride.dropoff].map((id) => places.get(id, s.ride)!.stop);
  expect(map.graph.route(shop, road, 'cab')!.streets.map((a) => a.name)).not.toContain('Knightsbridge');
  expect(map.graph.route(road, hall, 'cab')!.length).toBeLessThan(600);
  expect(bookingVia({ ...s.ride, via: ['harrods'] })).toEqual(['harrods']);
});

it('approaches the bridge from Whitehall and keeps the return trip on the same bank until then', () => {
  const s = booking('permission-to-speak', 'marlborough-road', ['westminster-bridge'], 'lambeth-palace-road');
  const places = new Places(map, { ...emptyLibrary(), rides: [s] });
  expect(bookingVia(s.ride)).toEqual(['whitehall', 'westminster-bridge']);
  const from = places.get('marlborough-road')!.stop, via = places.get('whitehall', s.ride)!.stop;
  const to = places.get('westminster-bridge')!.stop;
  const roads = [map.graph.route(from, via, 'cab')!, map.graph.route(via, to, 'cab')!].flatMap((r) => r.streets.map((a) => a.name));
  expect(roads).toContain('Parliament Street');
  expect(roads).not.toContain('Great George Street');
});

it('meets the bus on the last stretch of Aldwych and stops short of the hospital divider', () => {
  const s = booking('nine-minutes', 'aldwych-stop', ['lancaster-place-cone'], 'st-thomas');
  const places = new Places(map, { ...emptyLibrary(), rides: [s], places: JSON.parse(readFileSync('content/places.json', 'utf8')) });
  expect(places.missing).toEqual([]);
  expect(approach(s.ride, 125)).toBe(55);
  const from = places.get('aldwych-stop', s.ride)!.stop, cone = places.get('lancaster-place-cone', s.ride)!.stop;
  const route = map.graph.route(from, cone, 'cab')!;
  expect(route.length).toBeLessThan(180);
  expect(route.streets.map((a) => a.name)).not.toContain('Waterloo Bridge');
  const bridge = places.get('waterloo-bridge')!.stop, hospital = places.get('st-thomas', s.ride)!.stop;
  expect(map.graph.route(bridge, hospital, 'cab', { arrive: hospital.heading })!.length).toBeLessThan(1400);
});

it('starts the hospital approach beyond the bend and reaches Webber Street from Waterloo', () => {
  const s = booking('the-worst-road-in-london', 'st-thomas', ['webber-street', 'sawyer-street'], 'copperfield-street');
  const places = new Places(map, { ...emptyLibrary(), rides: [s] });
  expect(approach(s.ride, 195)).toBe(55);
  const from = places.get('st-thomas')!.stop, via = places.get('webber-street', s.ride)!.stop;
  expect(map.graph.route(from, via, 'cab')!.length).toBeLessThan(1300);
});

it('collects the party and reaches the side gate without crossing the map boundary', () => {
  const world = createSimWorld({ map, clock: { month: 8, day: 30, minutes: 1325 } });
  const script = booking('eat-something', 'phillimore-gardens', ['upper-phillimore-gardens'], 'peel-street');
  const places = new Places(world.map, { ...emptyLibrary(), rides: [script] });
  const stops = [script.ride.pickup, ...bookingVia(script.ride), script.ride.dropoff].map((id) => places.get(id, script.ride)!.stop);
  for (const p of stops) expect(inside(map, p.x, p.z, 5)).toBe(true);
  for (let i = 1; i < stops.length; i++) {
    const route = world.map.graph.route(stops[i - 1], stops[i], 'cab')!;
    for (let t = 0; t < route.length; t += 5) {
      const p = pointAt(route.pts, t);
      expect(inside(map, p.x, p.z, 2)).toBe(true);
    }
  }
});

it.each([
  ['before-the-starter', 'leicester-square-tube', 'dean-street'],
  ['heritage-features', 'farringdon-station', 'clerkenwell-green'],
  ['it-is-a-thank-you', 'embankment-tube', 'trafalgar-square'],
  ['table-nine', 'brunswick-house', 'vauxhall'],
  ['the-back-half', 'southwark-playhouse', 'elephant'],
  ['i-had-a-speech', 'ministry-of-sound', 'elephant'],
  ['post', 'kings-cross', 'kings-cross-road'],
  ['bike', 'lambs-conduit-street', 'russell-square-east'],
])('can offer a short street fare from the right kerb for %s', (id, from, to) => {
  const world = createSimWorld({ map });
  const { header } = parseHeader(id, `# title: Another cab\n# passengers: crystal\n# from: ${from}\n# to: ${to}\n`, 'hail');
  const hail: RideScript = { ...booking(id, from, [], to), kind: 'hail', hail: header.hail };
  const places = new Places(world.map, { ...emptyLibrary(), hails: [hail] });
  const stand = new HailStand(world, [hail], createRng(1), places);
  const at = spotAt(places.get(from)!);
  const offer = stand.plant(at, newLife(), { month: 3, half: 'night', minutes: 1200, weekday: 5, weather: 'rain', flags: {} }, id);
  expect(offer?.plan.to).toBe(to);
  const stop = places.get(to, hail.ride)!.stop;
  const route = world.map.graph.route(at, stop, 'cab', { heading: at.heading, arrive: stop.heading })!;
  expect(route.length).toBeGreaterThanOrEqual(600);
  expect(route.length).toBeLessThanOrEqual(1000);
});
