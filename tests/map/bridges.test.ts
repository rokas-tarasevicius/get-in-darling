import { beforeAll, describe, expect, it } from 'vitest';
import { EdgeKind, GroundMat, NO_INPUT, TILE, wrapAngle, type RoadGraph, type SimMap, type SimWorld } from '../../src/contracts';
import { loadSimMap, loadTile } from '../../src/map';
import { along, project } from '../../src/map/line';
import { fileSource } from '../../src/map/node';
import { insideRing } from '../../src/sim/vehicle/collide';
import { createSimWorld } from '../../src/sim/world';

// A point just inside each end, so divided carriageways can be picked independently.
const crossings: [string, number, number, number, number][] = [
  ['Chelsea Bridge', -1448, 2102, -1418, 2310],
  ['Vauxhall Bridge', 38, 1752, 240, 1892],
  ['Lambeth Bridge', 288, 1025, 507, 1055],
  ['Westminster Bridge', 348, 335, 576, 340],
  ['Waterloo Bridge', 683, -700, 972, -211],
  ['Blackfriars Bridge', 1645, -817, 1648, -555],
  ['Southwark Bridge', 2397, -699, 2331, -506],
  ['London Bridge', 2832, -616, 2776, -345],
  ['Tower Bridge', 3729, -407, 3621, -131],
  ['Victoria Embankment', 599, -607, 787, -723],
  ['Upper Thames Street', 2350, -842, 2505, -808],
  ['Thames Street', 2750, -730, 2963, -682],
  ['Euston Underpass', -882, -2265, -567, -2399],
  ['Fleet Street', 1131, -1114, 1348, -1169],
  ['Savoy Court', 494, -736, 506, -715],
  ['Savoy Place', 408, -523, 473, -572],
  ['Portland Mews', -586, -1146, -559, -1117],
  ['Marylebone Flyover', -3077, -1705, -2802, -1744],
  ['Hopton Street', 1792, -384, 1788, -464],
];

// Through the junction below the flyover and past reported story bot stalls.
const approaches: [string, number, number, string, number, number][] = [
  ['Edgware Road', -2973, -1744, 'Edgware Road', -2879, -1645],
  ['Harrow Road', -2961, -1713, 'Marylebone Road', -2829, -1741],
  ['Marylebone Road', -2840, -1712, 'Harrow Road', -2970, -1687],
  ['Saffron Hill', 1466, -1831, 'Saffron Hill', 1425, -1909],
  ['Snow Hill', 1696, -1517, 'Snow Hill', 1608, -1563],
  ['Smithfield Street', 1685, -1556, 'Snow Hill', 1608, -1563],
];

function endpoint(g: RoadGraph, name: string, x: number, z: number, dx: number, dz: number) {
  let best = 18, at = { edge: -1, t: 0 };
  for (const e of g.edges) {
    if (!g.names[e.name].endsWith(name)) continue;
    const { dist, t } = project(e.pts, x, z);
    if (dist >= best) continue;
    const dir = along(e.pts, t);
    if (dir.dx * dx + dir.dz * dz > 0 ? e.cab : e.cabBack) { best = dist; at = { edge: e.id, t }; }
  }
  if (at.edge < 0) throw new Error(`No cab lane on ${name} near ${x}, ${z}`);
  return at;
}

/** Each way over each of them is a test of its own: together they take longer than one test may on a busy machine. */
const runs = approaches.slice();
for (const [name, ax, az, bx, bz] of crossings) runs.push([name, ax, az, name, bx, bz], [name, bx, bz, name, ax, az]);

describe('drives the cab both ways on the Thames bridges, under them and through difficult approaches', () => {
  let map: SimMap, world: SimWorld;
  beforeAll(async () => { map = await loadSimMap(fileSource()); world = createSimWorld({ map }); }, 900_000);
  it.each(runs)('%s (%i,%i) to %s (%i,%i)', { timeout: 900_000 }, (from, ax, az, to, bx, bz) => {
    const g = map.graph, c = world.cab, dx = bx - ax, dz = bz - az;
    const a = endpoint(g, from, ax, az, dx, dz), b = endpoint(g, to, bx, bz, dx, dz);
    const route = g.route(a, b, 'cab', { heading: Math.atan2(dx, -dz) });
    const distance = Math.hypot(dx, dz);
    if (!route || Math.abs(route.length - distance) > 35) throw new Error(`detour ${route?.length}`);
    const p = route.pts, start = along(p, 0);
    world.placeCab(start.x, start.z, Math.atan2(start.dx, -start.dz));
    let t = 0, error = 0;
    for (let tick = 0; tick < 60 * (10 + distance / 5); tick++) {
      if (tick % 6 === 0) {
        const q = project(p, c.x, c.z); t = q.t;
        error = Math.max(error, q.dist, Math.abs(c.y - along(p, t).y));
        if (t >= route.length - 3) break;
      }
      const target = along(p, t + 6);
      const angle = wrapAngle(Math.atan2(target.x - c.x, c.z - target.z) - c.heading);
      world.step({ ...NO_INPUT, throttle: c.speed < 8 ? 0.55 : 0, steer: Math.max(-1, Math.min(1, 2 * angle)) });
    }
    // 1.6: a lamp of Waterloo Bridge stands in a lane (773, -543), and the cab is eased round it.
    if (t < route.length - 3 || error > 1.6) throw new Error(`reached ${t.toFixed(0)}/${route.length.toFixed(0)} m at ${c.x.toFixed(0)},${c.z.toFixed(0)}, max offset ${error.toFixed(1)} m`);
  });
});

it('leaves the deck open through both drawn towers, including parts above the river', async () => {
  const src = fileSource(), map = await loadSimMap(src);
  for (const [x, z] of [[3688, -303], [3658, -226]]) {
    const tile = await loadTile(src, Math.floor(x / TILE), Math.floor(z / TILE));
    const deck = map.ground(x, z, 14).y;
    expect(deck).toBeGreaterThan(10);
    const above = tile.buildings.filter((b) => insideRing(b.rings[0], x, z) && !b.rings.slice(1).some((r) => insideRing(r, x, z)) && b.ridge > deck);
    expect(above.length).toBeGreaterThan(0);
    for (const b of above) {
      expect(b.base).toBeGreaterThan(deck + 5);
      expect(b.edges).not.toContain(EdgeKind.Side);
      expect(b.edges).not.toContain(EdgeKind.Front);
    }
  }
});

it('supports Marylebone Flyover from below without obstructing the crossing', async () => {
  const map = await loadSimMap(fileSource());
  for (const [x, z] of [[-3020, -1700], [-2993, -1700], [-2964, -1700], [-2927.6, -1706], [-2895, -1709], [-2865, -1717]]) {
    const y = map.terrain(x, z), top = map.ground(x, z, y + 7).y;
    expect(top - y).toBeGreaterThan(3.4);
    expect(map.solidsNear(x, z, 1).some((w) => w.kind === 'wall' && insideRing(w.ring, x, z) &&
      w.minY < y && w.maxY > top - 1.6 && w.maxY < top - 0.8)).toBe(true);
  }
});

it('opens the whole west end of Westminster Bridge between the parapets', async () => {
  // A lane-centre drive misses the short pieces of embankment wall that
  // used to poke through between the lanes and across the cycle tracks.
  const { position, mat, normal } = (await loadTile(fileSource(), 1, 1)).ground;
  const blocks: number[] = [];
  for (let i = 0; i < position.length; i += 3) {
    if (mat![i / 3] !== GroundMat.Concrete || Math.abs(normal![i + 1]) > 0.1) continue;
    const x = position[i], y = position[i + 1], z = position[i + 2];
    if (x > 339 && x < 341 && z > 326 && z < 342 && y > 9 && y < 11) blocks.push(z);
  }
  expect(blocks).toEqual([]);
});

it('keeps the Tower Bridge edge solid but leaves the blue ironwork exposed', async () => {
  const src = fileSource(), map = await loadSimMap(src);
  const axis = 21.5 * Math.PI / 180, dx = Math.sin(axis), dz = -Math.cos(axis);
  const deck = (s: number) => map.ground(3673 + dx * s, -265 + dz * s, 13).y;
  const ends = new Set<string>();
  let slab = 0, covered = 0;
  for (const j of [-2, -1]) {
    const { position, mat, normal } = (await loadTile(src, 14, j)).ground;
    for (let i = 0; i < position.length; i += 3) {
      if (mat![i / 3] !== GroundMat.Concrete || Math.abs(normal![i + 1]) > 0.1) continue;
      const x = position[i] - 3673, z = position[i + 2] + 265;
      const s = dx * x + dz * z, side = dx * z - dz * x;
      if (Math.abs(s) > 158 || Math.abs(side) < 7 || Math.abs(side) > 11.8) continue;
      const rise = position[i + 1] - deck(s);
      if (Math.abs(s) < 154.98) {
        if (Math.abs(rise - 0.12) < 0.2) slab++;
        if (rise > 0.45) covered++;
      } else if (rise > 0.8) ends.add([Math.sign(s), Math.sign(side)].join());
    }
  }
  expect(slab).toBeGreaterThan(150);
  expect(covered).toBe(0);
  expect(ends.size).toBe(4);
  for (const s of [-140, -80, -20, 0, 20, 80, 140]) for (const side of [-9, 9]) {
    const walls = map.solidsNear(3673 + dx * s - dz * side, -265 + dz * s + dx * side, 2);
    const y = deck(s);
    expect(walls.some((w) => w.kind === 'wall' && w.minY < y && w.maxY > y + 0.8)).toBe(true);
  }
});
