/** List the cab's streets in driving order. No private story text goes into the list. */
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { RoadClass } from '../../../src/contracts';
import { loadSimMap } from '../../../src/map';
import { fileSource } from '../../../src/map/node';

const [dir, story] = process.argv.slice(2);
if (!story) throw Error('Pass the shared streets and story directories');
const first = ['Kensington High Street', "King's Road", 'Edgware Road', 'Borough High Street', 'Baker Street',
  'Marylebone Road', 'Marylebone High Street', 'New Bond Street', 'Knightsbridge', 'Brompton Road', 'Victoria Street',
  'Clerkenwell Road', 'Old Street', 'Shoreditch High Street', 'Curtain Road', 'Great Eastern Street', 'Bishopsgate',
  'Whitechapel High Street', 'Upper Thames Street', 'Lower Thames Street', 'Tooley Street', 'Southwark Street'];
const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const hand = new Set([
  'Lower Marsh', 'Whitehall', 'Parliament Street', 'Trafalgar Square', 'Waterloo Road', 'Westminster Bridge Road', 'The Cut',
  'Oxford Street', 'Tottenham Court Road', 'New Oxford Street', 'Great Marlborough Street',
  'Saffron Hill', 'Snow Hill', 'Charterhouse Street', 'Fleet Street', 'Farringdon Road', 'Cheapside',
  'Earnshaw Street', 'High Holborn', 'St Giles High Street', 'Drury Lane', 'Kingsway', 'Holborn', 'Endell Street',
  'Wardour Street', 'Brewer Street', 'Rupert Street', 'Great Windmill Street', 'Archer Street', 'Peter Street',
  'Caledonian Road', 'Percy Circus', 'Pentonville Road', "Gray's Inn Road", 'Euston Road',
  'Regent Street', 'Piccadilly', 'Haymarket', 'Jermyn Street', 'Glasshouse Street',
  'Shaftesbury Avenue', 'Charing Cross Road', 'Cambridge Circus', 'Great Newport Street', 'Cranbourn Street',
  'Coventry Street', 'Earlham Street', 'Sutton Row', 'Marchmont Street', "Lamb's Conduit Street", 'Great Ormond Street',
  'Queen Square', 'Theobalds Road', 'Southampton Row', 'Judd Street',
  'Greek Street', 'Frith Street', 'Dean Street', 'Romilly Street', 'Moor Street', 'Bateman Street', 'Manette Street',
  'Soho Square', 'Carlisle Street', "St Martin's Lane", 'William IV Street', 'Strand', 'Wellington Street',
  'Bow Street', 'Temple Place', 'Long Acre', 'Garrick Street', 'Berwick Street', 'Broadwick Street', 'Poland Street',
  'Beak Street', 'Lexington Street', 'Great Pulteney Street', "D'Arblay Street", 'Noel Street', 'Old Compton Street',
].map(plain));
// Per-lane demand used by src/sim/traffic/fleet.ts, weighted by the length driven.
const flow: Record<RoadClass, number> = { motorway: 1.3, trunk: 1.2, primary: 1.05, secondary: .95, tertiary: .7,
  unclassified: .42, residential: .28, living_street: .03, service: .01, pedestrian: 0 };
const { graph } = await loadSimMap(fileSource('public/map'));
const roads = new Map<string, { name: string; traffic: number; edges: number[] }>();
for (const e of graph.edges) {
  if (!e.name || (!e.cab && !e.cabBack) || e.tunnel || e.layer < 0) continue;
  const name = graph.names[e.name], id = plain(name);
  if (!id || hand.has(id)) continue;
  const item = roads.get(id) ?? { name, traffic: 0, edges: [] as number[] };
  item.traffic += Math.round(e.length * (e.lanesFwd + e.lanesBack) * flow[e.cls]);
  item.edges.push(e.id);
  roads.set(id, item);
}
const places: { id: string; street: string; at: number[] }[] = JSON.parse(readFileSync(join(story, 'places.json'), 'utf8'));
const rides: { pickup: string; via?: string[]; dropoff: string }[] = JSON.parse(readFileSync(join(story, 'rides.json'), 'utf8'));
const stops = new Set(rides.flatMap(r => [r.pickup, ...r.via ?? [], r.dropoff]));
const wanted = [...first], missing = new Set<string>();
for (const id of stops) {
  const p = places.find(q => q.id === id);
  if (!p) throw Error('Unresolved story stop');
  if (hand.has(plain(p.street))) continue;
  if (roads.has(plain(p.street))) { wanted.push(p.street); continue; }
  missing.add(p.street);
  const near = graph.nearestEdge(p.at[0]-530000, 180000-p.at[1], { profile: 'cab', maxDist: 70 });
  if (near) wanted.push(graph.names[graph.edges[near.edge].name]);
}
for (const name of first) if (!roads.has(plain(name))) missing.add(name);
const priority = [...new Set(wanted.map(plain))];
const rank = (id: string) => priority.includes(id) ? priority.indexOf(id) : priority.length;
const order = [...roads.entries()].sort(([a, x], [b, y]) => rank(a)-rank(b) || y.traffic-x.traffic || a.localeCompare(b));
const queue = [];
for (const [id, road] of order) {
  // Each disconnected namesake needs its own survey. The hand tool normally picks the longest.
  const todo = new Set(road.edges);
  while (todo.size) {
    const edge = todo.values().next().value!, visit = [edge];
    todo.delete(edge);
    while (visit.length) {
      const e = graph.edges[visit.pop()!];
      for (const n of [e.a, e.b]) for (const next of graph.nodes[n].edges) if (todo.delete(next)) visit.push(next);
    }
    queue.push({ name: road.name, edge, traffic: road.traffic, priority: rank(id) < first.length ? 1 : rank(id) < priority.length ? 2 : 3 });
  }
}
const path = join(dir, 'photos', 'streets.json');
writeFileSync(path + '.tmp', JSON.stringify({ queue, missing: [...missing], stops: stops.size, hand: [...hand] }));
renameSync(path + '.tmp', path);
console.log(roads.size, 'named roads,', queue.length, 'connected stretches,', stops.size, 'story stops,', missing.size, 'missing names');
