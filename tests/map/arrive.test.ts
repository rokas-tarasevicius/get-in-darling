import { expect, it } from 'vitest';
import { headingOf, wrapAngle } from '../../src/contracts';
import { loadSimMap } from '../../src/map';
import { fileSource } from '../../src/map/node';

const map = await loadSimMap(fileSource('public/map'));

it('comes to a stop with the kerb on the left, unless that is a long way round', () => {
  let right = 0, before = 0, bot = 0, n = 0, worst = 0; const all = map.places;
  for (let i = 0; i < all.length; i += 2) {
    const a = all[i].stop, b = all[(i * 11 + 29) % all.length].stop; if (a.edge === b.edge) continue;
    const faces = (r: { pts: Float32Array } | null): boolean => { const p = r!.pts, k = p.length; let i = k - 6; while (i > 3 && Math.hypot(p[k - 3] - p[i], p[k - 1] - p[i + 2]) < 3) i -= 3; return Math.abs(wrapAngle(headingOf(p[k - 3] - p[i], p[k - 1] - p[i + 2]) - b.heading)) < 1.3; };
    const plain = map.graph.route({ edge: a.edge, t: a.t }, { edge: b.edge, t: b.t }, 'cab', { heading: a.heading }), own = map.graph.route({ edge: a.edge, t: a.t }, { edge: b.edge, t: b.t }, 'cab', { heading: a.heading, arrive: b.heading }); if (!plain || !own) continue; const round = map.graph.route({ edge: a.edge, t: a.t }, { edge: b.edge, t: b.t }, 'cab', { heading: a.heading, arrive: b.heading, wrongSide: 150 });
    n++; if (faces(plain)) before++; if (faces(own)) right++; if (faces(round)) bot++; worst = Math.max(worst, own.seconds - plain.seconds);
  }
  expect(n).toBeGreaterThan(60); expect(right).toBeGreaterThan(before); expect(right / n).toBeGreaterThan(0.75); expect(bot / n).toBeGreaterThan(0.9); /* the 40 seconds the right kerb is worth, and what the plain way is disliked for: turning round in a side street */ expect(worst).toBeLessThan(105);
});
