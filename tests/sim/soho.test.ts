import { describe, expect, it } from 'vitest';
import { NO_INPUT } from '../../src/contracts';
import { loadSimMap } from '../../src/map';
import { fileSource } from '../../src/map/node';
import { createRng } from '../../src/sim/rng';
import { createSimWorld } from '../../src/sim/world';
import { Pedals } from '../../src/ui/input/pedals';
import { monkey } from '../fixtures/proving';

const map = await loadSimMap(fileSource());

describe('the cab on real streets', () => {
  it('survives 25 minutes of random driving from random corners', { timeout: 900_000 }, () => { const r = monkey(map, 5, 40, true); expect(r.problems).toEqual([]); expect(r.crashes).toBeGreaterThan(50); });
  it('gets round on one button nearly anywhere, three times out of four in under three seconds', { timeout: 900_000 }, () => {
    const r = createRng(11), lanes = map.graph.lanes.filter((l) => l.length > 24 && map.graph.edges[l.edge].width > 4), world = createSimWorld({ map }), times: number[] = [], stuck: string[] = [], { bounds: b } = map; let took = 0, tries = 0; world.on('savoyTurn', (e) => { took = e.seconds; });
    while (tries < 60) {
      const l = r.pick(lanes), i = 3 * r.int(1, l.pts.length / 3 - 2), x = l.pts[i], z = l.pts[i + 2]; if (x < b.minX + 40 || x > b.maxX - 40 || z < b.minZ + 40 || z > b.maxZ - 40) continue;
      tries++; took = 0; world.placeCab(x, z, Math.atan2(l.pts[i + 3] - x, z - l.pts[i + 5])); const speed = r.pick([0, 4, 8]); for (let k = 0; k < 200 && world.cab.speed < speed; k++) world.step({ ...NO_INPUT, throttle: 1 });
      for (let t = 0; t < 12 * 60 && !took; t++) world.step({ ...NO_INPUT, savoy: true }); if (took) times.push(took); else stuck.push(`${map.graph.names[map.graph.edges[l.edge].name]} at ${x.toFixed(0)}, ${z.toFixed(0)}`);
    }
    times.sort((a, c) => a - c); expect(times.length, stuck.join('; ')).toBeGreaterThanOrEqual(57); expect(times[30]).toBeLessThan(2.5); expect(times[45]).toBeLessThan(3);
  });
  // Players sat here with the pedal down and the cab not moving: on the pavement outside L'Eto, and in front of the three posts at the corner of the Cafe Boheme.
  it.each([['outside L\'Eto', -250, -1005], ['at the Cafe Boheme corner', -182, -1041]])('is never held fast for long, whichever way it drives in and however the pedals are pressed: %s', { timeout: 900_000 }, (_n, x, z) => {
    const all: number[] = [], bad: string[] = [];
    for (const [how, go, back] of [['held', 9, 0], ['forwards and back', 0.9, 0.7], ['short presses', 0.45, 0.3]] as const) for (let k = 0; k < 8; k++) {
      const w = createSimWorld({ map, seed: 3, cab: { x, z, heading: (k * Math.PI) / 4 } }), c = w.cab, feet = new Pedals(); let ax = c.x, az = c.z, since = 0, worst = 0, at = '';
      for (let i = 0; i < 15 * 60; i++) {
        const t = i / 60, beat = t % (go + back + 0.3), goKey = !back || t < 3 || beat < go, stopKey = !goKey && beat > go + 0.15 && beat < go + 0.15 + back, f = feet.step({ go: goKey ? 1 : 0, stop: stopKey ? 1 : 0, goKey, stopKey }, c.speed, 1 / 60, Math.hypot(c.vx, c.vz));
        w.step({ ...NO_INPUT, ...f }); if (Math.hypot(c.x - ax, c.z - az) > 1) { ax = c.x; az = c.z; since = t; } else if (t - since > worst) { worst = t - since; at = `${c.x.toFixed(1)}, ${c.z.toFixed(1)}`; }
      }
      all.push(worst); if (worst > 7.5) bad.push(`${how}, ${k * 45} degrees: ${worst.toFixed(1)} s at ${at}`);
    }
    expect(bad).toEqual([]); expect(all.reduce((a, b) => a + b, 0) / all.length).toBeLessThan(4.2); // it was 5 to 12 s on average, and 20 at worst
  });
});
