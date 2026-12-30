import { describe, expect, it } from 'vitest';
import { gridMap } from '../fixtures/gridMap';
import { Net } from '../../src/sim/traffic/net';
import { GREEN, Signals } from '../../src/sim/traffic/signals';

const setUp = () => { const map = gridMap(), net = new Net(map), signals = new Signals(map, net); return { map, net, signals }; };

describe('signals', () => {
  it('runs the British sequence: red, red with amber for 2 s, green, amber for 3 s, red', () => {
    const { signals } = setUp(), seen: [string, number][] = [];
    for (let t = 0; t < 300; t += 0.1) { signals.tick(t); const c = signals.phase(0, 0); if (seen.at(-1)?.[0] === c) seen.at(-1)![1] += 0.1; else seen.push([c, 0.1]); }
    const next: Record<string, string> = { red: 'red-amber', 'red-amber': 'green', green: 'amber', amber: 'red' };
    for (let i = 1; i < seen.length; i++) expect(seen[i][0]).toBe(next[seen[i - 1][0]]);
    const middle = seen.slice(1, -1);
    for (const [c, s] of middle) { if (c === 'red-amber') expect(s).toBeCloseTo(2, 0); if (c === 'amber') expect(s).toBeCloseTo(3, 0); }
  });

  it('never shows green to two paths that cross unless one of them gives way', () => {
    const { map, net, signals } = setUp();
    for (let t = 0; t < 120; t += 0.5) {
      signals.tick(t);
      for (const k of map.graph.links) if (k.signal >= 0 && signals.link(k) === GREEN) for (const m of net.meetsOf(net.link(k.id))) if (m.rank === 0 && !m.merge && signals.link(m.other.link!) === GREEN) expect([k.turn, m.other.link!.turn].sort()).toEqual(['right', 'right']);
    }
  });

  it('shows the green man only while nothing on green drives over the crossing, and long enough to get over', () => {
    const { map, net, signals } = setUp();
    for (const c of net.crossings.filter((k) => k.signal >= 0)) {
      net.complete(c); let walk = 0, run = 0, longest = 0;
      for (let t = 0; t < 200; t += 0.25) {
        signals.tick(t); const s = signals.walk(c);
        if (s === 'stop') { run = 0; continue; }
        walk += s === 'walk' ? 0.25 : 0; run += 0.25; longest = Math.max(longest, run);
        for (const cut of c.cuts) if (cut.seg.link && cut.seg.link.signal === c.signal) expect(signals.link(cut.seg.link)).not.toBe(GREEN);
      }
      expect(walk).toBeGreaterThan(10);
      expect(longest).toBeGreaterThan(((c.island ? 0.6 : 1) * c.length) / 1.2 + 3);
    }
    expect(map.crossings!.length).toBeGreaterThan(5);
  });
});

describe('the network', () => {
  it('finds where crossings cut lanes and links', () => {
    const { net } = setUp();
    for (const c of net.crossings) { net.complete(c); expect(c.cuts.length, `crossing ${c.id}`).toBeGreaterThan(1); for (const k of c.cuts) { expect(k.u).toBeGreaterThan(-0.03); expect(k.u).toBeLessThan(1.03); } }
  });

  it('agrees both ways about who gives way', () => {
    const { map, net } = setUp(); let gives = 0;
    for (const k of map.graph.links) for (const m of net.meetsOf(net.link(k.id))) {
      const back = net.meetsOf(m.other).find((q) => q.other === net.link(k.id));
      if (back) expect(back.rank + m.rank === 0).toBe(true);
      if (m.rank === -1) gives++;
    }
    expect(gives).toBeGreaterThan(50);
  });
});
