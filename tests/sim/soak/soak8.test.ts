import { expect, it } from 'vitest';
import { gridMap } from '../../fixtures/gridMap';
import { monkey } from '../../fixtures/proving';

// Part 8 of 8, in separate files so they run side by side. `npm run soak` drives a thousand minutes between them, `npm run check` a hundred.
const seeds = process.env.SOAK ? 25 : 2;
it(`survives ${seeds * 5} minutes of random driving, part 8`, { timeout: 900_000 }, () => { const r = monkey(gridMap(), seeds, 8000); expect(r.problems).toEqual([]); expect(r.crashes).toBeGreaterThan(seeds * 5); });
