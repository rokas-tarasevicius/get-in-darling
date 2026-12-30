/** Read the published graph and kerbs without running or writing to the bake. */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadManifest, loadSimMap, loadTile } from '../../../src/map';
import { fileSource } from '../../../src/map/node';
import { findPlace } from '../../../src/game/places';

const dir = join(process.env.BL_STREETS ?? 'data/work/streets', 'ground');
mkdirSync(dir, { recursive: true });
const source = fileSource(process.env.BL_MAP ?? 'public/map');
const map = await loadSimMap(source), { graph } = map;
const doors = JSON.parse(readFileSync('content/places.json', 'utf8'));
const story = new Set<number>();
const run = new Set(["Caledonian Road", "Marchmont Street", "Lamb's Conduit Street", "Great Ormond Street", "Queen Square", "Theobalds Road",
  "High Holborn", "Earnshaw Street", "Sutton Row", "Greek Street", "Shaftesbury Avenue", "Great Newport Street", "William IV Street", "Strand", "Temple Place"]);
for (const file of readdirSync('content/rides').filter(name => name.endsWith('.ink'))) {
  const ink = readFileSync(join('content/rides', file), 'utf8');
  const stops = ['pickup', 'via', 'dropoff'].flatMap(k => ink.match(new RegExp('^# ' + k + ': (.+)$', 'm'))?.[1].split(',') ?? [])
    .map(s => {
      const stop = findPlace(map, s.trim(), doors)?.stop;
      if (!stop) throw Error('Unresolved ride stop in ' + file + ' ' + s);
      return stop;
    });
  stops.forEach((s, i) => {
    story.add(s.edge);
    const prev = stops[i-1];
    if (!prev) return;
    // Cancel the speed weighting so a faster detour is not preferred over the shorter route.
    const path = graph.route(prev, s, 'cab', {edgeCost: id => graph.edges[id].limitMph / 20});
    if (!path) throw Error('Unroutable ride leg in ' + file + ' at stop ' + (i+1));
    path.steps.forEach(step => story.add(step.edge));
  });
}
const xz = (pts: Float32Array) => Array.from(pts).filter((_, i) => i % 3 !== 1).map(n => Math.round(n*100)/100);
const roads = graph.edges.filter(e => !e.tunnel && e.layer >= 0).map(e => {
  const name = graph.names[e.name], pts = xz(e.pts);
  const priority = story.has(e.id) || run.has(name.replaceAll('’', "'")) ? 2 :
    ['trunk', 'primary', 'secondary', 'tertiary'].includes(e.cls) || /Square$/.test(name) ? 3 : 4;
  return { name, id: e.id, cls: e.cls, priority, pts, width: e.width, borough: graph.boroughs[e.borough], oneway: e.oneway, bridge: e.bridge };
});
writeFileSync(join(dir, 'roads.json'), JSON.stringify(roads));
if (process.argv.includes('--routes-only')) {
  console.log(roads.length, 'roads,', story.size, 'ride edges');
  process.exit(0);
}
const index = await loadManifest(source);
const kerbs: number[][] = [];
const peaks: {x: number; z: number; height: number; radius: number}[] = [];
const check: {kind: string; pts: number[]; text?: string}[] = [];
for (const { i, j } of index.tiles) {
  const tile = await loadTile(source, i, j);
  kerbs.push(...tile.kerbs.map(xz));
  // The laser pass samples centres of metre grid cells. A mapped tree can also
  // land there by chance, so these are candidates for inspection only.
  for (const {x, z, height, radius, species} of tile.trees) {
    if (species === 'generic' && Number.isInteger(x-.5) && Number.isInteger(z-.5)) {
      peaks.push({x, z, height: Math.round(height*10)/10, radius: Math.round(radius*10)/10});
    }
  }
  for (const mark of tile.marks) {
    if (mark.kind === 'centre' || mark.kind === 'lane' || mark.kind === 'parking' && !mark.text ||
      mark.kind === 'text' && ['20', '30', '40', 'KEEP CLEAR'].includes(mark.text ?? '')) {
      check.push({kind: mark.kind, pts: xz(mark.pts), ...(mark.text ? {text: mark.text} : {})});
    }
  }
}
writeFileSync(join(dir, 'kerbs.json'), JSON.stringify(kerbs));
writeFileSync(join(dir, 'peaks.json'), JSON.stringify(peaks));
writeFileSync(join(dir, 'paint.json'), JSON.stringify(check));
console.log(roads.length, 'roads,', story.size, 'ride edges,', kerbs.length, 'kerb lines');
