import { beforeAll, describe, expect, it } from 'vitest';
import type { SimMap } from '../../src/contracts';
import { loadSimMap } from '../../src/map';
import { fileSource } from '../../src/map/node';
import { mouth, STATIONS } from '../../src/map/stations';
import { audit, town, who } from './audit';

let map: SimMap; beforeAll(async () => { map = await loadSimMap(fileSource()); });

describe('the crowds of the stations', () => {
  it.each([['kings-cross-st-pancras-2', 'in the middle of its square, 40 m from any kerb'], ['oxford-circus-4', 'in Argyll Street, where no car goes'], ['old-street-1', 'in the middle of the old roundabout'], ['tower-hill-1', 'on the terrace above the road'], ['kings-cross-1', 'under the arches of the model'], ['elephant-castle-2', 'under the teal glass of the model'], ['holborn-1', 'on an ordinary pavement']])('come and go by the real door: %s, %s', (id) => {
    const m = mouth(STATIONS.entrances.find((e) => e.id === id)!), t = town({ map, clock: { month: 6, day: 4, minutes: 1050 }, cab: { x: m.x + m.nx * 12, z: m.z + m.nz * 12, heading: 0 } }); let most = 0;
    const r = audit(t, 12, (k) => { if (k > 120 && k % 60 === 0) most = Math.max(most, t.crowd.people.filter((p) => p.live && Math.hypot(p.x - m.x, p.z - m.z) < 14).length); });
    console.log(`${id}: ${most} at the door, ${r.people.toFixed(0)} people in all`); expect(most).toBeGreaterThan(5); expect(r.inSolid.length, who(r.inSolid)).toBeLessThan(12); /* a shoulder against the end of the stair's own wall now and then, nobody through it */ expect(r.jumps, who(r.jumps)).toEqual([]);
  });
});
