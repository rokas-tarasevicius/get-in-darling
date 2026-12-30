import { expect, it } from 'vitest';
import { loadTile } from '../../src/map';
import { project } from '../../src/map/line';
import { fileSource } from '../../src/map/node';

it('keeps kerb paint clear of the zebra and signal zigzags at Russell Square', async () => {
  const src = fileSource();
  const tiles = await Promise.all([[-1, -8], [0, -8], [0, -9]].map(([i, j]) => loadTile(src, i, j)));
  const marks = tiles.flatMap((t) => t.marks);
  const kerb = marks.filter((m) => /-(yellow|red)$/.test(m.kind));
  for (const [x, z] of [[-14.6, -1984.27], [131.92, -2086.36], [83.84, -1857.38]]) {
    const rows = marks.filter((m) => m.kind === 'zigzag' && Math.hypot(m.pts[0] - x, m.pts[2] - z) < 10);
    expect(rows.length).toBeGreaterThanOrEqual(2);
    for (const { pts, width } of rows) {
      expect(width).toBeCloseTo(0.15);
      expect(pts.length).toBeGreaterThanOrEqual(9);
      for (let i = 0; i < pts.length; i += 3) {
        // Two metres forward and half a metre across, rounded to centimetres.
        if (i) expect(Math.abs(Math.hypot(pts[i] - pts[i - 3], pts[i + 2] - pts[i - 1]) - Math.hypot(2, 0.5))).toBeLessThan(0.02);
        expect(kerb.some((m) => project(m.pts, pts[i], pts[i + 2]).dist < 0.3)).toBe(false);
      }
    }
  }
});
