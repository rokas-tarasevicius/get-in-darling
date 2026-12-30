/** Export survey constraints from the same map the cab uses. Run via tools/run.mjs. */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { loadManifest, loadSimMap, loadTile } from '../../../src/map';
import { fileSource } from '../../../src/map/node';
import { EdgeKind } from '../../../src/contracts/tile';
import { findPlace } from '../../../src/game/places';
const doors = JSON.parse(readFileSync('content/places.json', 'utf8'));

const dir = process.argv[2], source = fileSource('public/map');
const map = await loadSimMap(source), graph = map.graph;
const route = new Set<number>();
for (const f of readdirSync('content/rides').filter(x => x.endsWith('.ink'))) {
  const ink = readFileSync('content/rides/' + f, 'utf8');
  const stops = ['pickup', 'via', 'dropoff'].flatMap(tag => {
    const line = ink.split('\n').find(s => s.startsWith('# ' + tag + ':'));
    return line ? line.split(':')[1].split(',').map(id => findPlace(map, id.trim(), doors)!.stop) : [];
  });
  stops.forEach((p, i) => {
    route.add(p.edge);
    if (i) graph.route(stops[i - 1], p, 'cab', {
      edgeCost: id => graph.edges[id].limitMph / 20,
    })?.steps.forEach(s => route.add(s.edge));
  });
}
const story = new Set(['Caledonian Road', 'Marchmont Street', "Lamb's Conduit Street", 'Great Ormond Street',
  'Queen Square', 'Theobalds Road', 'High Holborn', 'Earnshaw Street', 'Sutton Row', 'Greek Street',
  'Shaftesbury Avenue', 'Great Newport Street', 'William IV Street', 'Strand', 'Temple Place']);
const roads = graph.edges.map(e => {
  const name = graph.names[e.name], priority = route.has(e.id) || story.has(name.replaceAll('’', "'")) ? 2
    : /^(trunk|primary|secondary|tertiary)$/.test(e.cls) || /Square$/.test(name) ? 3 : 4;
  return [name, priority, [...e.pts].filter((_, i) => i % 3 !== 1)];
});
const walls: number[][] = [];
for (const { i, j } of (await loadManifest(source)).tiles) {
  for (const { rings: [r], edges, id, base, eaves } of (await loadTile(source, i, j)).buildings) {
    edges.forEach((kind, k) => {
      if (kind === EdgeKind.Party) return;
      const b = (2 * k + 2) % r.length;
      walls.push([r[2*k], r[2*k+1], r[b], r[b+1], id, k, kind, base, eaves]);
    });
  }
}
const { minX, minZ, maxX, maxZ } = map.bounds;
const step = 4, nx = Math.ceil((maxX - minX) / step) + 1, nz = Math.ceil((maxZ - minZ) / step) + 1;
const heights = new Float32Array(nx * nz);
for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) heights[j*nx+i] = map.terrain(minX + step*i, minZ + step*j);
writeFileSync(dir + '/terrain.f32', heights);
writeFileSync(dir + '/map.json', JSON.stringify({ roads, walls, grid: [minX, minZ, nx, nz, step] }));
console.log(walls.length, 'walls,', roads.length, 'roads,', route.size, 'story edges');
