import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { loadSimMap } from '../../src/map';
import { BARRIERS, BARRIER_SIZE, barrierParts } from '../../src/map/barriers';

it('stands the bridge barriers on the deck, solid, and clear of every lane', async () => {
  const map = await loadSimMap(async (p) => { const b = readFileSync('public/map/' + p); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; });
  expect(new Set(BARRIERS.map((b) => b.bridge)).size).toBe(6); expect(BARRIER_SIZE.rail[1]).toBe(1);
  for (const p of barrierParts()) {
    const y = map.ground(p.x, p.z, p.maxY + 1).y; expect(p.minY, `${p.x},${p.z}`).toBeLessThan(y + .1); expect(p.maxY).toBeGreaterThan(y + .3); expect(map.solidsNear(p.x, p.z, .1).some((s) => s.kind === 'railing')).toBe(true);
    for (const l of map.graph.lanes) for (let k = 0; k + 5 < l.pts.length; k += 3) { const q = l.pts; if (Math.abs(q[k] - p.x) + Math.abs(q[k + 2] - p.z) > p.l + 30 || Math.abs(q[k + 1] - y) > 3) continue; const fx = Math.sin(p.heading), fz = -Math.cos(p.heading), dx = (q[k] + q[k + 3]) / 2 - p.x, dz = (q[k + 2] + q[k + 5]) / 2 - p.z; if (Math.abs(dx * fx + dz * fz) < p.l) expect(Math.abs(-dx * fz + dz * fx), `${p.x},${p.z}`).toBeGreaterThan(1.5); }
  }
});
