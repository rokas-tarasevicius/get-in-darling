import { describe, expect, it } from 'vitest';
import { map, midLane, rig, run } from './rig';

describe('buses', () => {
  it('stop at their stops, kerb side, open the doors, and move on', () => {
    const r = rig({ seed: 1, density: 0 }), { traffic } = r, opened = new Map<number, number>(), left = new Set<number>(), stood: number[] = []; for (let i = 0; i < 60 && traffic.cars.length < 5; i++) traffic.fleet.spawn(true, 'bus');
    expect(traffic.cars.length).toBeGreaterThan(1); for (const b of traffic.cars) expect(b.label).toMatch(/^321 {2}\w/);
    run(r, 120, () => { for (const b of traffic.cars) if (b.halt?.kind === 'bus' && b.halt.stopped) stood[b.id] = Math.max(stood[b.id] ?? 0, b.halt.stood ?? 0); for (const k of traffic.calls) if (k.open && !opened.has(k.stop)) { const s = map.busStops!.find((b) => b.id === k.stop)!; opened.set(k.stop, Math.hypot(k.x - s.x, k.z - s.z)); } for (const b of traffic.cars) if (opened.size && !b.halt && b.speed > 3) left.add(b.id); });
    expect(opened.size).toBeGreaterThan(0); for (const off of opened.values()) expect(off).toBeLessThan(5); expect(left.size).toBeGreaterThan(0); for (const s of stood.filter((q) => q > 0)) expect(s, 'seconds at the stop').toBeGreaterThan(3.5);
  });
});

describe('a dead end', () => {
  it('is something a car reverses out of, and carries on', () => {
    const r = rig({ seed: 3, density: 0, at: 'hut' }), { traffic } = r, mews = midLane('Vinegar Yard', { x: -190, z: 110 }, 1), e = map.graph.edges[map.graph.lanes[mews.lane].edge], into = map.graph.links.find((k) => k.to === mews.lane && k.car)!;
    const w = traffic.fleet.make('car'), seg = traffic.net.lane(into.from); w.place(seg, Math.max(6, seg.len - 12), 0, 2); w.route = [into.from, mews.lane]; w.occupied = true; traffic.cars.push(w);
    let inside = false, back = 0, out = false, letOut = false; run(r, 75, () => { if (w.plan[0].lane?.edge === e.id && w.s > 8) inside = true; back = Math.min(back, w.speed); if (traffic.calls.some((c) => c.vehicle === w.id && c.open)) letOut = true; if (inside && w.plan[0].lane && w.plan[0].lane.edge !== e.id && w.speed > 1) out = true; });
    expect(inside).toBe(true); expect(letOut).toBe(true); expect(back).toBeLessThan(-0.8); expect(out).toBe(true);
  });
});
