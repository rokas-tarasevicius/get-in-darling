/** node tools/run.mjs tools/streets/photos/fronts.ts "$STREETS" */
import { mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { EdgeKind, type Building } from '../../../src/contracts';
import { loadManifest, loadSimMap, loadTile } from '../../../src/map';
import { findPlace } from '../../../src/game/places';
import { fileSource } from '../../../src/map/node';

const dir = process.argv[2];
if (!dir) throw Error('Pass the shared streets directory');
const out = dir + '/photos';
mkdirSync(out, { recursive: true });
const source = fileSource('public/map');
const map = await loadSimMap(source);
const { graph, terrain } = map;
const doors = JSON.parse(readFileSync('content/places.json', 'utf8'));
const story = new Set<number>();
for (const file of readdirSync('content/rides').filter(f => f.endsWith('.ink'))) {
  const text = readFileSync('content/rides/' + file, 'utf8');
  const stops = ['pickup', 'via', 'dropoff'].flatMap(tag =>
    [...text.matchAll(new RegExp('^# *' + tag + ': *(.+)$', 'gm'))]
      .flatMap(m => m[1].split(',')).map(id => findPlace(map, id.trim(), doors)!.stop));
  stops.forEach((stop, i) => {
    story.add(stop.edge);
    if (!i) return;
    const trip = graph.route(stops[i - 1], stop, 'cab');
    if (!trip) throw Error('Disconnected stops in ' + file);
    for (const s of trip.steps) story.add(s.edge);
  });
}
const run = new Set(['Caledonian Road', 'Marchmont Street', "Lamb's Conduit Street", 'Great Ormond Street', 'Queen Square',
  'Theobalds Road', 'High Holborn', 'Earnshaw Street', 'Sutton Row', 'Greek Street', 'Shaftesbury Avenue',
  'Great Newport Street', 'William IV Street', 'Strand', 'Temple Place']);
const priority = new Map<number, number>();
const cell = (x: number, z: number) => Math.floor(x / 12) * 10000 + Math.floor(z / 12);
for (const e of graph.edges) {
  const name = graph.names[e.name].replaceAll('’', "'");
  const rank = story.has(e.id) || run.has(name) ? 2 :
    /^(motorway|trunk|primary|secondary|tertiary)$/.test(e.cls) || / Square$| Circus$/.test(name) ? 3 : 4;
  if (rank === 4) continue;
  const p = e.pts;
  for (let i = 3; i < p.length; i += 3) {
    const dx = p[i] - p[i - 3], dz = p[i + 2] - p[i - 1], n = Math.ceil(Math.hypot(dx, dz) / 6) || 1;
    for (let k = 0; k <= n; k++) {
      const at = cell(p[i - 3] + dx * k / n, p[i - 1] + dz * k / n);
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
        const key = at + a * 10000 + b;
        priority.set(key, Math.min(priority.get(key) ?? 4, rank));
      }
    }
  }
}
// Include the far pavements around Oxford St, Regent St, Leicester Sq and Charing Cross Rd.
function rank(x: number, z: number) {
  if (z > -1475 - x * 0.185 && z < -540 && x > -1110 + 0.77 * (z + 1260) && x < -36 + 0.32 * (z + 1400)) return 1;
  return priority.get(cell(x, z)) ?? 4;
}
const round = (v: number) => +v.toFixed(2);
function runs(h: Building, tile: string) {
  const n = h.edges.length, ring = h.rings[0];
  const point = (i: number) => [round(ring[2 * (i % n)]), round(ring[2 * (i % n) + 1])];
  const vector = (i: number) => {
    const [x, z] = point(i), [u, v] = point(i + 1);
    return Math.atan2(v - z, u - x);
  };
  // Start at a break so the last and first edge can form one run.
  const front = (i: number) => h.edges[i % n] === EdgeKind.Front;
  const close = (i: number, j: number) => Math.cos(vector(i) - vector(j)) > Math.cos(7 * Math.PI / 180);
  let start = 0;
  while (start < n && front(start) && front(start + n - 1) && close(start, start + n - 1)) start++;
  const result = [];
  for (let i = start; i < start + n;) {
    if (!front(i)) { i++; continue; }
    const first = i, edges = [i++ % n], a = point(first);
    while (i < start + n && front(i) && close(first, i) && close(i - 1, i)) {
      const [x, z] = point(i + 1), dx = x - a[0], dz = z - a[1];
      if (edges.some(e => {
        const [u, v] = point(e + 1);
        return Math.abs((u - a[0]) * dz - (v - a[1]) * dx) > 0.25 * Math.hypot(dx, dz);
      })) break;
      edges.push(i++ % n);
    }
    const b = point(i), dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
    if (!length) continue;
    const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2;
    const shops = h.shops.filter(s => edges.includes(s.edge)).map(s => {
      const [u, v] = point(s.edge), offset = ((u - a[0]) * dx + (v - a[1]) * dz) / length;
      return { ...s, from: round(s.from + offset), to: round(s.to + offset) };
    });
    const key = tile + '/' + h.id + '_' + edges[0];
    result.push({ key, priority: Math.min(rank(x, z), rank(a[0], a[1]), rank(b[0], b[1])), tile, building: h.id, edges, a, b,
      length: +length.toFixed(4), base: round(h.base), eaves: round(h.eaves), ridge: round(h.ridge), levels: h.levels,
      style: h.style, shops, pavement: round(terrain(x - 1.5 * dz / length, z + 1.5 * dx / length) + 0.12) });
  }
  return result;
}
const fronts: ReturnType<typeof runs> = [], rings: number[][][] = [];
for (const { i, j, buildings } of (await loadManifest(source)).tiles) {
  if (!buildings) continue;
  const tile = await loadTile(source, i, j);
  for (const h of tile.buildings) {
    rings.push(h.rings.map(r => [...r].map(round)));
    fronts.push(...runs(h, i + '_' + j));
  }
}
function first(f: typeof fronts[number]) {
  // Work outwards from the opening shot, keeping neighbours together for camera reuse.
  const x = (f.a[0] + f.b[0]) / 2, z = (f.a[1] + f.b[1]) / 2;
  if (f.priority === 1 && x > -530 && x < -140 && Math.abs(z + 893 + 0.37 * (x + 487)) < 16) return -1e8 + x;
  return Math.floor(x / 64) * 100000 + z;
}
fronts.sort((a,b) => a.priority - b.priority || first(a) - first(b));
if (new Set(fronts.map(f => f.key)).size !== fronts.length) throw Error('Duplicate front key');
for (const [name, data] of Object.entries({ rings, fronts })) {
  const file = out + '/' + name + '.json';
  writeFileSync(file + '.tmp', JSON.stringify(data));
  renameSync(file + '.tmp', file);
}
console.log('Fronts by priority', [1,2,3,4].map(k => fronts.filter(f => f.priority === k).length), 'buildings', rings.length);
