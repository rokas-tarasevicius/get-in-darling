/** Check the shipped geometry with the game's own loader. Run with node tools/run.mjs tools/map/audit.ts. */
import { EdgeKind, GroundMat, KERB, Surface, type Prop } from '../../src/contracts';
import { loadManifest, loadSimMap, loadTile } from '../../src/map';
import { openBlt } from '../../src/map/blt';
import { Ground } from '../../src/map/ground';
import type { Pieces } from '../../src/map';
import type { SimHead } from '../../src/map/head';
import { insideRing } from '../../src/sim/vehicle/collide';
import { fileSource } from '../../src/map/node';

const src = fileSource(process.env.BL_MAP ?? 'public/map'), map = await loadSimMap(src), man = await loadManifest(src);
// Deck triangles are stored separately, at the same centimetre positions in
// both files. Compare each layer separately, even on the hidden street below.
const data = await openBlt<SimHead>(await src('sim.blt')), streets = new Ground(data.head, map.arrived as Pieces);
const dv = data.floats('deckv'), deckVertices = new Set<string>();
const vertex = (v: Float32Array, i: number) => [v[i], v[i + 1], v[i + 2]].map((x) => Math.round(100 * x)).join(',');
for (let k = 0; k < dv.length; k += 3) deckVertices.add(vertex(dv, k));
const paved = new Set([GroundMat.Asphalt, GroundMat.BusLane, GroundMat.CycleLane, GroundMat.Setts]);
const road = new Set([Surface.Road, Surface.BusLane, Surface.CycleLane, Surface.Setts, Surface.Crossing]);
let decks = 0, deckMisses = 0, seen = 0, missed = 0, bases = 0, wrong = 0, fronts = 0, off = 0;
const problems: Record<string, number> = {};
const traffic = new Map<number, Prop[]>(), pedestrians = new Map<number, Prop[]>();
for (const { i, j } of man.tiles) {
  const { ground, buildings, props } = await loadTile(src, i, j), p = ground.position, ix = ground.index;
  for (const p of props) {
    if (p.kind !== 'signal' && p.kind !== 'signal-ped') continue;
    const heads = p.kind === 'signal' ? traffic : pedestrians;
    if (!heads.has(p.variant)) heads.set(p.variant, []);
    heads.get(p.variant)!.push(p);
  }
  // Stay 20 cm inside each face to allow for packed outline simplification.
  for (let k = 0; k < ix.length; k += 3) {
    const a = ix[k] * 3, b = ix[k + 1] * 3, c = ix[k + 2] * 3, mat = ground.mat![ix[k]];
    if (!paved.has(mat) && mat !== GroundMat.Paving && mat !== GroundMat.Plaza || ground.normal![a + 1] < 0.9) continue;
    const dx = p[b] - p[a], dz = p[b + 2] - p[a + 2], ex = p[c] - p[a], ez = p[c + 2] - p[a + 2];
    const longest = Math.max(Math.hypot(dx, dz), Math.hypot(ex, ez), Math.hypot(dx - ex, dz - ez));
    if (Math.abs(dx * ez - dz * ex) <= 0.6 * longest) continue;
    const x = p[a] + (dx + ex) / 3, z = p[a + 2] + (dz + ez) / 3, y = (p[a + 1] + p[b + 1] + p[c + 1]) / 3;
    if (deckVertices.has(vertex(p, a)) && deckVertices.has(vertex(p, b)) && deckVertices.has(vertex(p, c))) {
      decks++;
      if (paved.has(mat) !== road.has(map.ground(x, z, y).surface)) deckMisses++;
      continue;
    }
    const surface = streets.street(x, z);
    seen++;
    // The same granite appears flush on the carriageway and raised on
    // pedestrian streets. Use the drawn corners, independent of sim labels.
    const raisedSetts = mat === GroundMat.Setts && [a, b, c].filter((v) =>
      p[v + 1] - map.terrain(p[v], p[v + 2]) > KERB / 2).length >= 2;
    if ((paved.has(mat) && !raisedSetts) !== road.has(surface)) {
      missed++;
      const pair = GroundMat[mat] + ' -> ' + Surface[surface];
      problems[pair] = (problems[pair] ?? 0) + 1;
      if (process.env.VERBOSE) console.log(pair, x.toFixed(2), z.toFixed(2), y.toFixed(2));
    }
  }
  for (const b of buildings) {
    const r = b.rings[0], foot = b.foot;
    if (!foot || !b.levels) continue;
    let low = Infinity;
    for (let k = 0; k < b.edges.length; k++) {
      if (b.edges[k] !== EdgeKind.Front) continue;
      const m = (k + 1) % b.edges.length, dx = r[2 * m] - r[2 * k], dz = r[2 * m + 1] - r[2 * k + 1], len = Math.hypot(dx, dz);
      if (len < 2.5) continue;
      const x = r[2 * k] + dx / 2 - 0.8 * dz / len, z = r[2 * k + 1] + dz / 2 + 0.8 * dx / len;
      const y = map.terrain(x, z);
      if (Math.max(foot[k], foot[m]) > y + 2.5) continue;
      const pavement = map.ground(x, z, y).y;
      low = Math.min(low, pavement);
      fronts++;
      if (Math.abs((foot[k] + foot[m]) / 2 - pavement) > 0.4) off++;
    }
    if (Number.isFinite(low)) {
      bases++;
      if (Math.abs(b.base - low) > 1.2) wrong++;
    }
  }
}
// Check phase as well as distance. A neighbouring junction may have a
// perfectly visible signal showing a different colour.
const fence = map.playable.flatMap(({ x, z }) => [x, z]);
const approaches = new Set<string>();
let missingHeads = 0, crossings = 0, missingPedestrians = 0;
for (const lane of map.graph.lanes) {
  const key = [lane.edge, lane.dir].join(',');
  const x = lane.pts.at(-3)!, z = lane.pts.at(-1)!;
  const link = lane.links.find((l) => l.signal >= 0);
  if (!link || approaches.has(key) || !insideRing(fence, x, z)) continue;
  approaches.add(key);
  const lamps = traffic.get(8 * link.signal + link.phases[0]);
  if (lamps?.some((p) => Math.hypot(x - p.x, z - p.z) < 18)) continue;
  missingHeads++;
  if (process.env.VERBOSE) console.log('signal', map.graph.names[map.graph.edges[lane.edge].name], x, z);
}
for (const c of map.crossings ?? []) {
  if (c.kind !== 'signal' || !insideRing(fence, c.ax, c.az)) continue;
  crossings++;
  const signal = map.graph.signals[c.signal];
  const lamps = signal && pedestrians.get(8 * c.signal + signal.phases.length - 1);
  if (lamps?.some((p) => Math.min(Math.hypot(p.x - c.ax, p.z - c.az), Math.hypot(p.x - c.bx, p.z - c.bz)) < 7)) continue;
  missingPedestrians++;
  if (process.env.VERBOSE) console.log('signal-ped', c.signal, c.ax, c.az);
}
console.log({ approaches: approaches.size, missingHeads, crossings, missingPedestrians });
console.log({ seen, missed, decks, deckMisses, problems, bases, wrong, fronts, off });
if (!seen || missed / seen > 0.00005 || !decks || deckMisses / decks > 0.01 || !bases || wrong / bases > 0.02 || off / fronts > 0.02) process.exitCode = 1;
