import { describe, expect, it } from 'vitest';
import { NO_INPUT } from '../../src/contracts';
import { loadSimMap } from '../../src/map';
import { fileSource } from '../../src/map/node';
import { gridMap } from '../fixtures/gridMap';
import { createRng } from '../../src/sim/rng';
import { Net, type Walker } from '../../src/sim/traffic/net';
import { GREEN, Signals } from '../../src/sim/traffic/signals';
import { createTraffic } from '../../src/sim/traffic';
import { createSimWorld } from '../../src/sim/world';
import type { Inside } from './rig';

/** Lights notice the player's cab. They may bend their rhythm for it, never the rules. */
describe('lights that notice the cab', () => {
  const setUp = () => { const map = gridMap(), net = new Net(map), signals = new Signals(map, net); return { map, net, signals }; };

  it('comes round for the cab in a few seconds, wherever in its cycle it is asked', () => {
    const { map, signals } = setUp(); let worst = 0, sum = 0, n = 0;
    for (const g of map.graph.signals) for (let at = 0; at < 66; at += 3) {
      const links = map.graph.links.filter((k) => k.signal === g.id && k.turn === 'straight'); if (!links.length) continue; signals.settle(g.id);
      let t = 1000 + at; signals.tick(t); while (!signals.hurry(g.id, links[0].phases) && t < 1200) signals.tick((t += 1 / 60)); worst = Math.max(worst, t - 1000 - at); sum += t - 1000 - at; n++;
    }
    expect(n).toBeGreaterThan(40); expect(worst).toBeLessThan(15.5); expect(sum / n).toBeLessThan(7);
  });

  it('keeps every amber, red with amber and least green, however it is pushed about', () => {
    const { map, signals } = setUp(), rng = createRng(11), group = map.graph.signals[0], phases = group.phases.map((_, i) => i).filter((i) => !group.phases[i].people), spells = phases.map(() => ({ colour: '', since: 0, seen: 0 })); let want = [phases[0]], push = 0; const short: string[] = [];
    for (let t = 0; t < 1500; t += 1 / 60) {
      if (rng() < 1 / 400) { want = [rng.pick(phases)]; push = rng() < 0.4 ? 0 : rng() < 0.5 ? 1 : 2; }
      signals.tick(t); if (push === 1) signals.hurry(0, want); else if (push === 2 && signals.shows(0, want) === GREEN) signals.hold(0, 1 / 60);
      phases.forEach((p, i) => { const s = spells[i], c = signals.phase(0, p); if (c === s.colour) return; const long = t - s.since, least = { red: 0, 'red-amber': 1.9, green: 4.9, amber: 2.9 }[s.colour] ?? 0, next: Record<string, string> = { red: 'red-amber', 'red-amber': 'green', green: 'amber', amber: 'red' };
        if (s.seen > 0) { if (long < least) short.push(`${s.colour} for ${long.toFixed(1)} s`); if (c !== next[s.colour]) short.push(`${s.colour} to ${c}`); } s.colour = c; s.since = t; s.seen++; });
      const lit = phases.filter((p) => signals.phase(0, p) !== 'red' && signals.phase(0, p) !== 'red-amber'); if (lit.length > 1) short.push(`${lit.length} at once`);
    }
    expect(spells.every((s) => s.seen > 20)).toBe(true); expect([...new Set(short)]).toEqual([]);
  });

  // Trafalgar Square, a Saturday in July: the player stood behind a bus that had no room beyond the light, and asked for that light every 18 seconds. The one that would have let everybody go was passed over each time, for 25 minutes.
  it('passes nobody over for more than two rounds, however long the player goes on asking', async () => {
    const map = await loadSimMap(fileSource()), net = new Net(map), signals = new Signals(map, net), links = map.graph.links.filter((k) => signals.team(k.signal) === signals.team(868) && k.signal >= 0), lights = [...new Set(links.flatMap((k) => k.phases.map((p) => `${k.signal}/${p}`)))], last = new Map(lights.map((l) => [l, 0])); let worst = 0, who = '', asked = -99, mine = 0;
    for (let i = 0; i < 1500 * 20; i++) {
      const t = i / 20; signals.tick(t); if (i % 7 === 0) signals.tally(868); if (t - asked > 18 && signals.hurry(868, [0])) asked = t; if (signals.shows(868, [0]) === GREEN) mine++;
      for (const l of lights) { const [g, p] = l.split('/').map(Number); if (signals.shows(g, [p]) === GREEN) last.set(l, t); else if (t - last.get(l)! > worst) { worst = t - last.get(l)!; who = l; } }
    }
    expect(lights.length, lights.join()).toBeGreaterThan(3); expect(worst, who).toBeLessThan(150); expect(mine / 20 / 1500).toBeGreaterThan(0.25);
  });

  it('gives whoever has stepped out all the time they need to get over', () => {
    const { map, net, signals } = setUp(), c = net.crossings.find((k) => k.signal >= 0 && k.cuts.length >= 0)!; net.complete(c); const phases = [...new Set(map.graph.links.filter((k) => k.signal === c.signal && c.cuts.some((q) => q.seg.link === k)).flatMap((k) => k.phases))]; let tried = 0, least = Infinity;
    for (let from = 0; from < 130; from += 0.5) {
      signals.settle(c.signal); let t = 500 + from; signals.tick(t); if (signals.walk(c) !== 'walk') continue; tried++;
      const w: Walker = { ped: 1, u: 0.1, dir: 1, speed: 1.2, on: true }; c.walkers.push(w); const began = t; while (!signals.hurry(c.signal, phases) && t < began + 60) signals.tick((t += 1 / 60)); least = Math.min(least, t - began); c.walkers.length = 0;
    }
    expect(tried).toBeGreaterThan(5); expect(least).toBeGreaterThan(((c.island ? 0.6 : 1) * c.length) / 1.2 - 0.5);
  });
});

describe('fairness', () => {
  it('gives whoever was passed over for the player their turn next, not a whole round later', async () => {
    const map = await loadSimMap(fileSource()), net = new Net(map), wait = (repay: boolean): number => {
      // Tower Hill: while Mansell Street has the green, the bridge asks for it. St Katharine's Way would have been next.
      const lights = new Signals(map, net), set = map.graph.signals.reduce((a, b) => (Math.hypot(a.x - 3785, a.z + 679) < Math.hypot(b.x - 3785, b.z + 679) ? a : b)); let t = 0; const tick = (): void => { lights.tick((t += 1 / 30)); };
      expect(set.phases.length).toBeGreaterThan(3); while (lights.phase(set.id, 1) !== 'green') tick(); for (let i = 0; i < 30 * 8; i++) tick(); const from = t; while (!lights.hurry(set.id, [0])) tick(); expect(lights.phase(set.id, 0)).toBe('green'); for (let i = 0; i < 30 * 6; i++) tick();
      while (lights.phase(set.id, 2) !== 'green' && t < from + 200) { if (repay) lights.repay(set.id, true); tick(); } return t - from;
    };
    const fair = wait(true), unfair = wait(false); expect(fair).toBeLessThan(26); expect(unfair).toBeGreaterThan(fair + 20);
  });

  it('comes round again for a cab that let a green go by with its doors open', async () => {
    // Great Peter Street, a passenger getting in at the stop line: with the doors shut again the cab used to be taken for parked, and sat out a whole round.
    const map = await loadSimMap(fileSource()); let t!: Inside; const w = createSimWorld({ map, seed: 1, density: { traffic: 0, people: 0 }, cab: { x: -73.9, z: 787.3, heading: 1.47 }, traffic: (h) => (t = createTraffic(h) as Inside) }), at = (): string => t.signal(367, 1), still = { ...NO_INPUT, brake: 1 };
    let i = 0; const until = (done: () => boolean, most: number): number => { let n = 0; for (; n < most * 60 && !done(); n++, i++) w.step(still); return n / 60; };
    until(() => at() === 'green', 60); w.cab.doorsOpen = 1; until(() => false, 7); expect(until(() => at() !== 'green', 60)).toBeLessThan(40); w.cab.doorsOpen = 0; expect(until(() => at() === 'green', 60)).toBeLessThan(24);
  });

  it('leaves the lights to everybody else once the cab is parked', async () => {
    // By Paddington, handbrake on, with a green light ahead that used to be held for as long as the cab stood there: Craven Road waited five minutes.
    const map = await loadSimMap(fileSource()); let t!: Inside; const x = -3471.24, z = -1269.95, w = createSimWorld({ map, seed: 30, clock: { month: 3, day: 10, weekday: 2, minutes: 480 }, density: { traffic: 0, people: 0 }, cab: { x, z, heading: 2.374 }, traffic: (h) => (t = createTraffic(h) as Inside) });
    const sets = map.graph.signals.filter((s) => Math.hypot(s.x - x, s.z - z) < 200), red = new Map<string, number>(); let worst = 0; expect(sets.length).toBeGreaterThan(3);
    for (let i = 0; i < 200 * 60; i++) { w.step({ ...NO_INPUT, brake: 1, handbrake: true }); if (i % 6) continue; for (const s of sets) s.phases.forEach((_, p) => { const k = `${s.id}/${p}`, n = t.signal(s.id, p) === 'green' ? 0 : (red.get(k) ?? 0) + 0.1; red.set(k, n); worst = Math.max(worst, n); }); }
    expect(worst).toBeLessThan(120);
  });
});
