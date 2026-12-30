/** Audit the released tile and simulation pair, including features displaced onto adjacent tiles. */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { loadSimMap, loadTile } from '../../../src/map';
import { fileSource } from '../../../src/map/node';
import { GroundMat, type Prop, type TileData } from '../../../src/contracts/tile';
import { Surface } from '../../../src/contracts/map';
import { GroundIndex } from '../../../src/view/city/build/ground';

type Point = { x: number; z: number };
type Observation = Point & {kind: string; model?: string; value?: string; species?: string; height?: number; radius?: number};
type Review = {props: Observation[]; absentTrees?: [number, number, number, number][]; details: {kind: string; pts: [number, number][]}[]};
const root = join(process.env.BL_STREETS ?? 'data/work/streets', 'ground/corrections/reviewed');
const source = fileSource(process.env.BL_GROUND_PREVIEW ?? 'public/map');
const map = await loadSimMap(source);
const tiles = new Map<string, TileData>();
async function tileAt(x: number, z: number): Promise<TileData> {
  const i = Math.floor(x/256), j = Math.floor(z/256), key = i + '_' + j;
  if (!tiles.has(key)) tiles.set(key, await loadTile(source, i, j));
  return tiles.get(key)!;
}
const dist = (a: Point, b: Point) => Math.hypot(a.x-b.x, a.z-b.z);
let matched = 0, missing = 0, ticks = 0, problems = 0;
const used = new Set<Prop>();
const faces: Record<string, string> = {
  'regulatory--no-entry': 'NO ENTRY', 'regulatory--parking': 'PARKING',
  'regulatory--cycle-contraflow': 'CYCLE CONTRAFLOW', 'regulatory--loading-only': 'LOADING ONLY',
  'regulatory--maximum-speed-limit-20': '20',
};
for (const file of readdirSync(root).filter(f => f.endsWith('.json')).sort()) {
  const reviews = JSON.parse(readFileSync(join(root, file), 'utf8')).items as Review[];
  for (const review of reviews) {
    for (const [x, z, height, radius] of review.absentTrees ?? []) {
      const tile = await tileAt(x, z);
      const tree = tile.trees.find(t => dist(t,{x, z}) < .08);
      // A newer survey can replace the generic tree. Check for the old footprint and any orphan solid.
      const stale = tree?.species === 'generic' && Math.abs(tree.height-height) < .06 && Math.abs(tree.radius-radius) < .06;
      const ghost = !tree && map.solidsNear(x, z, 1).some(s => s.kind === 'tree' &&
        dist({x, z}, {x: (s.minX+s.maxX)/2, z: (s.minZ+s.maxZ)/2}) < .08);
      if (stale || ghost) {
        console.error(stale ? 'Unremoved tree:' : 'Tree collision without a trunk:', x, z);
        problems++;
      }
    }
    for (const p of review.props) {
      const kind = p.model === 'westminster-lantern' ? 'lamp-ornate' : p.kind;
      const candidates = new Set<TileData>();
      for (const dx of [-2, 2]) for (const dz of [-2, 2]) candidates.add(await tileAt(p.x+dx, p.z+dz));
      if (kind === 'tree') {
        const tree = [...candidates].flatMap(t => t.trees).find(t => dist(t,p) < .08 &&
          t.species === p.species && Math.abs(t.height-p.height!) < .06 && Math.abs(t.radius-p.radius!) < .06);
        const solids = map.solidsNear(p.x,p.z,.1).filter(s => s.kind === 'tree' &&
          dist(p, {x:(s.minX+s.maxX)/2, z:(s.minZ+s.maxZ)/2}) < .08);
        if (tree && solids.length === 1) matched++;
        else {
          console.error('Reviewed tree or its trunk missing:', p.x, p.z);
          problems++;
        }
        continue;
      }
      const q = [...candidates].flatMap(t => t.props).filter(prop => !used.has(prop) && prop.kind === kind &&
        (!p.value || prop.text === faces[p.value]) && dist(prop,p) <= 1.8)
        .sort((a,b) => dist(a,p)-dist(b,p))[0];
      if (!q) {
        console.log('Skipped or unsupported:', p.value ?? kind, p.x, p.z);
        missing++;
        continue;
      }
      matched++;
      used.add(q);
      const solid = ['roadworks', 'hoarding', 'scaffold'].includes(kind) ? 'wall' : kind === 'bollard' ? 'bollard' : 'post';
      const paired = map.solidsNear(q.x, q.z, 1).some(s => s.kind === solid &&
        dist(q, {x: (s.minX+s.maxX)/2, z: (s.minZ+s.maxZ)/2}) < .06);
      if (!paired) {
        console.error('Prop without corresponding solid:', kind, q.x, q.z);
        problems++;
      }
    }
    for (const m of review.details) {
      if (m.kind !== 'blip') continue;
      const [[x,z], [u,v]] = m.pts;
      const tile = await tileAt((x+u)/2, (z+v)/2);
      const found = tile.marks.some(q => q.kind === 'single-yellow' && q.pts.length === 6 &&
        Math.abs(q.pts[1] - map.terrain(x,z) - .125) < .04 &&
        Math.hypot(q.pts[0]-x, q.pts[2]-z, q.pts[3]-u, q.pts[5]-v) < .04);
      if (found) ticks++;
      else {
        console.error('Missing kerb tick:', x, z);
        problems++;
      }
    }
  }
}
// A market's stone finish must not turn its raised footway into a driveable road.
// Sample inside the reviewed polygon on a world grid, including across tile seams.
const materials = join(root, '..', 'materials');
const indices = new Map<TileData, GroundIndex>();
let raised = 0;
for (const file of (existsSync(materials) ? readdirSync(materials) : []).filter(f => f.endsWith('.json'))) {
  const patches = JSON.parse(readFileSync(join(materials, file), 'utf8')).items as {kind: string; pts: [number, number][]}[];
  for (const {kind, pts} of patches) {
    if (kind !== 'pedestrian-setts') continue;
    const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]);
    const before = raised;
    for (let z = Math.ceil(Math.min(...zs)); z < Math.max(...zs); z += 2) {
      const cuts: number[] = [];
      for (let i=0; i<pts.length; i++) {
        const [a,b] = pts[i], [c,d] = pts[(i+1)%pts.length];
        if ((b > z) !== (d > z)) cuts.push(a + (z-b)*(c-a)/(d-b));
      }
      cuts.sort((a,b) => a-b);
      for (let i=1; i<cuts.length; i+=2) {
        if (cuts[i]-cuts[i-1] < 1) continue;
        const x = (cuts[i]+cuts[i-1])/2, tile = await tileAt(x,z);
        if (!indices.has(tile)) indices.set(tile, new GroundIndex(tile.ground));
        const material = indices.get(tile)!.at(x,z)?.mat, surface = map.surface(x,z);
        if (material === GroundMat.Setts && surface === Surface.Pavement) raised++;
        else {
          console.error('Unexpected pedestrian setts:', x, z, material, Surface[surface]);
          problems++;
        }
      }
    }
    if (before === raised) throw Error('No verified raised setts in '+file);
  }
}
console.log({tiles: tiles.size, matched, missing, ticks, raised, problems});
if (problems || !matched) process.exitCode = 1;
