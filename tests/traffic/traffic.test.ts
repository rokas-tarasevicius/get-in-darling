import { describe, expect, it } from 'vitest';
import { cabBox, deepest, gap, map, rig, run } from './rig';

describe('traffic keeps moving and keeps its distance', () => {
  it('is the same every time for the same seed, and different for another', () => {
    const print = (seed: number): string => { const r = rig({ seed }); run(r, 12); return r.world.vehicles.map((v) => `${v.id}:${v.x.toFixed(6)},${v.z.toFixed(6)},${v.heading.toFixed(6)}`).join('|'); };
    const a = print(5); expect(print(5)).toBe(a); expect(print(6)).not.toBe(a);
  });

  it('never drives one vehicle through another, or through the cab, and never jumps', () => {
    const r = rig({ seed: 2, density: 1 }), was = new Map<number, [number, number, number]>(); let worst = 0, worstCab = 1, moved = 0, jump = 0, twist = 0;
    run(r, 45, (i) => {
      for (const c of r.traffic.cars) {
        const p = was.get(c.id); if (p) { jump = Math.max(jump, Math.hypot(c.x - p[0], c.z - p[1]) - Math.abs(c.speed) / 60); twist = Math.max(twist, Math.abs(Math.atan2(Math.sin(c.heading - p[2]), Math.cos(c.heading - p[2])))); }
        was.set(c.id, [c.x, c.z, c.heading]); if (i % 6 === 0) { worstCab = Math.min(worstCab, gap(c, cabBox(r))); moved += Math.max(0, c.speed); }
      }
      if (i % 6 === 0) worst = Math.min(worst, deepest(r));
    });
    expect(worst).toBeGreaterThan(-0.05); expect(worstCab).toBeGreaterThan(-0.05); expect(moved / 450 / r.traffic.cars.length).toBeGreaterThan(2);
    expect(jump).toBeLessThan(0.05); expect(twist).toBeLessThan(0.09);
  });

  it('keeps cars out of bus lanes and off taxi-only streets, and no patient driver jumps a light', () => {
    const r = rig({ seed: 4, density: 1.2, clock: { month: 12 } }), was = new Map<number, number>(); let checked = 0;
    run(r, 60, () => {
      for (const c of r.traffic.cars) {
        const seg = c.plan[0]; if (!c.priv && (seg.lane ? seg.lane.kind !== 'all' || !r.traffic.net.allows(r.traffic.net.dirId(seg.lane), false) : !seg.link!.car)) throw new Error(`${c.kind} ${c.id} is somewhere only cabs may go`);
        // The moment the front bumper crosses a stop line.
        const next = c.plan[1]?.link, to = seg.lane && next && next.signal >= 0 ? seg.len - c.s - c.nose : NaN, before = was.get(c.id) ?? NaN;
        if (!c.two && !c.siren && c.temper.cheek < 0.3 && before > 0 && to <= 0) { checked++; expect(['green', 'amber']).toContain(r.world.signal(next!.signal, next!.phases[0])); }
        was.set(c.id, to);
      }
    });
    expect(checked).toBeGreaterThan(0);
  });

  it('is quieter at four in the morning than at half past five in the afternoon', () => {
    const night = rig({ density: 1, clock: { minutes: 240, weekday: 2 } }), day = rig({ density: 1, clock: { minutes: 1050, weekday: 2 } });
    expect(night.world.vehicles.length).toBeLessThan(day.world.vehicles.length / 2); expect(map.graph.edges.length).toBeGreaterThan(30);
  });
});
