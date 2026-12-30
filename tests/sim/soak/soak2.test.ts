import { expect, it } from 'vitest';
import { gridMap } from '../../fixtures/gridMap';
import { monkey } from '../../fixtures/proving';

// Part 2 of 8, in separate files so they run side by side. `npm run soak` drives a thousand minutes between them, `npm run check` a hundred.
const seeds = process.env.SOAK ? 25 : 3;
it(`survives ${seeds * 5} minutes of random driving, part 2`, { timeout: 900_000 }, () => { const r = monkey(gridMap(), seeds, 2000); expect(r.problems).toEqual([]); expect(r.crashes).toBeGreaterThan(seeds * 5); });
