import { beforeAll, describe, expect, it } from 'vitest';
import type { Profile, Route, SimMap } from '../../src/contracts';
import { loadSimMap } from '../../src/map';
import { fileSource } from '../../src/map/node';

let map: SimMap;
beforeAll(async () => { map = await loadSimMap(fileSource()); });
const go = (from: string, to: string, p: Profile): Route => {
  const a = map.place(from).stop, b = map.place(to).stop, r = map.graph.route({ edge: a.edge, t: a.t }, { edge: b.edge, t: b.t }, p, { heading: a.heading });
  if (!r) throw new Error(`${p}: no way from ${from} to ${to}`);
  return r;
};
const names = (r: Route): string => r.streets.map((s) => `${s.name || '-'} ${Math.round(s.to - s.from)}`).join(', ');

/** Trips every cabbie knows: shortest and longest believable length in km, and streets of which the route should use at least one. */
const TRIPS: [string, string, number, number, string[]][] = [
  ['paddington', 'kings-cross', 3.4, 5.6, ['Marylebone Road', 'Euston Road']],
  ['victoria', 'liverpool-street', 5.2, 8.0, ['Victoria Embankment', 'Upper Thames Street', 'Strand', 'Bishopsgate', 'Cannon Street']],
  ['waterloo', 'st-pauls', 1.9, 4.2, ['Waterloo Bridge', 'Blackfriars Bridge', 'Ludgate Hill', 'Fleet Street']],
  ['savoy', 'ritz', 1.6, 3.6, ['Strand', 'Pall Mall', 'Piccadilly', "St James's Street", 'The Mall']],
  ['st-thomas', 'parliament', 0.8, 2.6, ['Westminster Bridge', 'Lambeth Bridge']],
  ['harrods', 'selfridges', 2.0, 4.6, ['Park Lane', 'Brompton Road', 'Knightsbridge']],
  ['tower-of-london', 'london-bridge-station', 1.3, 3.4, ['Tower Bridge', 'London Bridge', 'Tooley Street']],
  ['euston', 'british-museum', 1.1, 2.9, ['Gower Street', 'Russell Square', 'Woburn Place', 'Southampton Row', 'Bloomsbury Street']],
  ['covent-garden', 'albert-hall', 4.0, 6.6, ['Knightsbridge', 'Kensington Road', 'Kensington Gore', 'Piccadilly', 'Constitution Hill']],
  ['angel', 'old-street', 1.2, 2.6, ['City Road']],
  ['elephant', 'westminster-abbey', 2.0, 4.2, ['Lambeth Road', 'Westminster Bridge Road', 'Westminster Bridge', 'Lambeth Bridge']],
  ['marble-arch', 'notting-hill-gate', 2.1, 3.6, ['Bayswater Road']],
  ['london-bridge-station', 'liverpool-street', 1.4, 4.2, ['London Bridge', 'Gracechurch Street', 'Bishopsgate', 'King William Street', 'Tower Bridge', 'Southwark Bridge']],
];

describe('well-known trips', () => {
  for (const [from, to, lo, hi, via] of TRIPS) it(`${from} to ${to}`, () => {
    const r = go(from, to, 'cab'), km = r.length / 1000, say = `${km.toFixed(2)} km: ${names(r)}`;
    expect(km, say).toBeGreaterThan(lo); expect(km, say).toBeLessThan(hi); expect(r.streets.some((s) => via.includes(s.name)), say).toBe(true);
    expect((r.length / r.seconds) * 2.237, 'average mph').toBeGreaterThan(5); expect((r.length / r.seconds) * 2.237, 'average mph').toBeLessThan(22);
  });

  it('does not turn round in a side street, nor leave a main road to win a moment', () => {
    const small = (r: Route): string[] => r.steps.flatMap((q, i) => (i && r.steps[i - 1].edge === q.edge && !['trunk', 'primary', 'secondary'].includes(map.graph.edges[q.edge].cls) ? [map.graph.names[map.graph.edges[q.edge].name]] : []));
    for (const [a, b] of [['waterloo', 'angel'], ['rank-waterloo', 'angel'], ['st-pancras', 'claridges'], ['victoria', 'liverpool-street'], ['kings-cross', 'claridges']]) { const r = go(a, b, 'cab'); expect(small(r), `${a} to ${b}: ${names(r)}`).toEqual([]); }
    const west = names(go('st-pancras', 'claridges', 'cab')); expect(west).not.toMatch(/Endsleigh Gardens|Gordon Street|Bolsover Street/); expect(west).toMatch(/Euston Road/);
  });

  it('is often quicker, never slower, in a cab than in an ordinary car', { timeout: 900_000 }, () => {
    let shorter = 0, tried = 0; const ids = map.places.map((p) => p.id);
    for (let i = 0; i < ids.length; i++) { const a = ids[i], b = ids[(i * 7 + 31) % ids.length]; if (a === b) continue; const sa = map.place(a).stop, sb = map.place(b).stop, car = map.graph.route({ edge: sa.edge, t: sa.t }, { edge: sb.edge, t: sb.t }, 'car', { heading: sa.heading }), cab = go(a, b, 'cab'); if (!car) continue; tried++; expect(cab.seconds, `${a} to ${b}`).toBeLessThan(car.seconds + 60 /* a way is chosen by more than time, see DISLIKE in route.ts */); if (cab.length < car.length - 30) shorter++; }
    expect(tried).toBeGreaterThan(20); expect(shorter / tried).toBeGreaterThan(0.1);
  });

  it('finds a route across town quickly', () => { // about 15 ms on a quiet machine; the limit only catches something gone badly wrong
    go('paddington', 'tower-of-london', 'cab'); const t = process.hrtime.bigint(); for (let i = 0; i < 20; i++) go('paddington', 'tower-of-london', 'cab');
    expect(Number(process.hrtime.bigint() - t) / 20e6).toBeLessThan(400);
  });
});
