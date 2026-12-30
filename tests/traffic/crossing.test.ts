import { describe, expect, it } from 'vitest';
import type { VehicleKind } from '../../src/contracts';
import type { Car } from '../../src/sim/traffic/car';
import type { CrossingInfo, Walker } from '../../src/sim/traffic/net';
import { map, midLane, rig, run, type Rig } from './rig';

/** One vehicle coming down Saffron Road towards the zebra at 20 mph, with nobody else about. */
const approach = (kind: VehicleKind, back = 45): { r: Rig; c: Car; zebra: CrossingInfo; past: () => number } => {
  const r = rig({ seed: 3, density: 0, at: 'hut' }), zebra = r.traffic.net.crossings.find((k) => k.kind === 'zebra')!, lane = midLane('Saffron Road', { x: -55, z: 85 }, 1), seg = r.traffic.net.lane(lane.lane);
  r.traffic.net.complete(zebra); const at = seg.cuts.find((k) => k.crossing === zebra)!.s, c = r.traffic.fleet.make(kind); c.temper.cheek = 0.1; c.temper.courtesy = 0.8; c.place(seg, Math.max(1, at - back), 0, 8); r.traffic.cars.push(c);
  return { r, c, zebra, past: () => (c.plan[0] === seg ? c.s + c.nose - at : 99) };
};

describe('zebra crossings', () => {
  it('have drivers stop for someone waiting at the kerb, let them over, and go', () => {
    for (const kind of ['car', 'bus', 'cab'] as const) {
      const { r, c, zebra, past } = approach(kind, 38), w: Walker = { ped: 1, u: 0, dir: 1, speed: 1.35, on: false }; zebra.walkers.push(w); let waited = 0, nearest = -99; const mine = zebra.cuts.find((k) => k.seg === c.plan[0])!.u;
      // They wait at the kerb until the driver has plainly stopped, then walk over. The driver may go once they are clear of that side.
      run(r, 24, () => { if (c.speed < 0.1 && past() < 0 && ++waited > 30) w.on = true; if (w.on) w.u += w.speed / zebra.length / 60; if (w.u < mine + 0.1) nearest = Math.max(nearest, past()); if (w.u >= 1) zebra.walkers.length = 0; });
      expect(waited, kind).toBeGreaterThan(30); expect(nearest, `${kind} stopped short of the stripes`).toBeLessThan(-1.4); expect(past(), `${kind} went on afterwards`).toBeGreaterThan(5); zebra.walkers.length = 0;
    }
  });

  it('are driven straight over when there is nobody there', () => {
    const { r, c, past } = approach('car'); let slowest = 99; run(r, 7, () => { if (past() < 3) slowest = Math.min(slowest, c.speed); }); expect(slowest).toBeGreaterThan(5); expect(past()).toBeGreaterThan(5);
  });

  it('tell people when it is safe to step out', () => {
    const { r, zebra, c } = approach('car', 60), seg = c.plan[0]; r.traffic.step(1 / 60, []); expect(r.traffic.clearToCross(zebra, 1, 1.35, 0.5)).toBe(true); // far enough to stop
    c.place(seg, seg.cuts.find((k) => k.crossing === zebra)!.s - 9, 0, 9); r.traffic.step(1 / 60, []); expect(r.traffic.clearToCross(zebra, 1, 1.35, 0.5)).toBe(false); // cannot stop now
    expect(map.crossings!.some((k) => k.kind === 'zebra')).toBe(true);
  });
});

describe('people in the road', () => {
  it('and a driver they have held up: that driver goes before the next lot, but never waits for somebody who is waiting for them', () => {
    // Somewhere people cross with no crossing, right in front of a car that has been standing there for them.
    const { r, c } = approach('car'), net = r.traffic.net, seg = c.plan[0], s = c.s + c.nose + 3, at = seg.path.at(s, { x: 0, y: 0, z: 0, h: 0, i: 0 }), rx = Math.cos(at.h), rz = Math.sin(at.h);
    const k = net.addCrossing({ id: 90001, kind: 'informal', edge: seg.lane!.edge, t: 0, ax: at.x - rx * 3, az: at.z - rz * 3, bx: at.x + rx * 6, bz: at.z + rz * 6, length: 9, signal: -1, island: false, walkers: [], cuts: [] }); net.complete(k); expect(k.cuts.some((q) => q.seg === seg)).toBe(true);
    c.speed = 0; c.acc = 0; c.why = 'person'; c.held = 0; expect(r.traffic.clearToCross(k, 1, 1.35, 0.5)).toBe(true);
    c.held = 9; expect(r.traffic.clearToCross(k, 1, 1.35, 0.5)).toBe(false); expect(r.traffic.clearToCross(k, 1, 1.35, 0.5, 0.5)).toBe(true); // from the white line
  });

  it('make drivers stop, even away from a crossing', () => {
    const { r, c } = approach('van'), p = c.point(30), ped = { id: 9, x: p.x, y: p.y, z: p.z, heading: 0, speed: 0, anim: 'idle' as const, look: 1, character: '', phase: 0, hailing: false }; let near = 99;
    for (let i = 0; i < 9 * 60; i++) { r.traffic.step(1 / 60, [ped]); near = Math.min(near, Math.hypot(c.x - ped.x, c.z - ped.z) - c.hl); }
    expect(c.speed).toBe(0); expect(near).toBeGreaterThan(0.5); expect(near).toBeLessThan(4);
  });
});
