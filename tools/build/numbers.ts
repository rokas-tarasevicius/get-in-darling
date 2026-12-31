/**
 * What is in the game, counted: the numbers of the readme, so that nobody writes them down from memory.
 *   npm run numbers              a list to read
 *   npm run -s numbers -- --json the same for a script
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import type { P2 } from '../../src/contracts';
import { loadSimMap } from '../../src/map';
import { fileSource } from '../../src/map/node';
import { loadManifest, loadTile } from '../../src/map/tiles';

const json = (f: string) => JSON.parse(readFileSync(f, 'utf8')), files = (dir: string, end: string) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(end)) : []);
/** Entries under `key` in all the lists of a folder that has one list for each tile of the map. Null when the folder is not here: the heavy ones live beside the repository. */
const inTiles = (dir: string, key: string) => (existsSync(`${dir}/index.json`) ? (json(`${dir}/index.json`).tiles as string[]).reduce((n, t) => n + json(`${dir}/${t}.json`)[key].length, 0) : null);

const source = fileSource(`${process.cwd()}/public/map`), map = await loadSimMap(source), { edges, names, signals } = map.graph;
/** The map goes further than a cab can: the city has to stand behind the last street too. So most things are counted twice, inside the outline the cab can drive in and on the whole map. Only the first may stand beside `squareKilometres`. */
const line = map.playable, sides = line.map((a, i) => [a, line[(i + 1) % line.length]!] as const), area = Math.abs(sides.reduce((n, [p, q]) => n + p.x * q.z - q.x * p.z, 0)) / 2;
const inside = (x: number, z: number): boolean => { let w = 0; for (const [a, b] of sides) { const s = (b.x - a.x) * (z - a.z) - (x - a.x) * (b.z - a.z); if (a.z <= z && b.z > z && s > 0) w++; else if (a.z > z && b.z <= z && s < 0) w--; } return w !== 0; };
/** Metres of a straight line inside the outline, cut exactly where it crosses. */
function within(a: P2, b: P2): number {
  const dx = b.x - a.x, dz = b.z - a.z, cuts = [0, 1]; for (const [p, q] of sides) { const ex = q.x - p.x, ez = q.z - p.z, d = dx * ez - dz * ex; if (Math.abs(d) < 1e-12) continue; const t = ((p.x - a.x) * ez - (p.z - a.z) * ex) / d, u = ((p.x - a.x) * dz - (p.z - a.z) * dx) / d; if (t > 0 && t < 1 && u >= 0 && u <= 1) cuts.push(t); }
  cuts.sort((x, y) => x - y); let n = 0; for (let i = 1; i < cuts.length; i++) { const m = (cuts[i - 1]! + cuts[i]!) / 2; if (inside(a.x + dx * m, a.z + dz * m)) n += cuts[i]! - cuts[i - 1]!; } return n * Math.hypot(dx, dz);
}
let kilometres = 0, wholeKilometres = 0; const metres = new Map<string, number>(), everywhere = new Set<string>();
for (const e of edges) { if (e.lanesFwd + e.lanesBack === 0) continue; const name = e.name ? names[e.name]! : null; if (name) everywhere.add(name); let here = 0;
  for (let i = 3; i < e.pts.length; i += 3) { const a = { x: e.pts[i - 3]!, z: e.pts[i - 1]! }, b = { x: e.pts[i]!, z: e.pts[i + 2]! }; wholeKilometres += Math.hypot(b.x - a.x, b.z - a.z) / 1000; here += within(a, b); } kilometres += here / 1000; if (name) metres.set(name, (metres.get(name) ?? 0) + here); }
const tiles = (await loadManifest(source)).tiles, here = { buildings: 0, trees: 0, lamps: 0, phoneBoxes: 0, postBoxes: 0, lights: signals.filter((s) => inside(s.x, s.z)).length }; let wholeBuildings = 0;
for (const { i, j } of tiles) { const t = await loadTile(source, i, j); wholeBuildings += t.buildings.length;
  for (const b of t.buildings) { const r = b.rings[0]!; let x = 0, z = 0; for (let k = 0; k < r.length; k += 2) { x += r[k]!; z += r[k + 1]!; } if (inside((2 * x) / r.length, (2 * z) / r.length)) here.buildings++; }
  for (const p of t.trees) if (inside(p.x, p.z)) here.trees++; for (const p of t.lamps) if (inside(p.x, p.z)) here.lamps++; for (const p of t.props) if (inside(p.x, p.z)) { if (p.kind === 'phonebox') here.phoneBoxes++; if (p.kind === 'pillarbox') here.postBoxes++; } }
/** Said by the rule that made them on 28 December 2026: narrow corner faces that took over the wall beside them. Nobody read them off a photograph, and the files do not tell them from the others. */ const CORNERS = 6323;
const fronts = inTiles('public/map/fronts', 'fronts'), stations = json('content/stations.json'), radio = json('content/radio/lines.json'), clips = existsSync('public/audio/voice/index.json') ? json('public/audio/voice/index.json').clips : null;
const told = JSON.parse(execFileSync(process.execPath, ['tools/run.mjs', 'tools/story/cli.ts', 'lines', '--json'], { encoding: 'utf8', maxBuffer: 1 << 28 }));
const story = (told.lines ?? told) as { id: string; ride: string }[], presenters = (radio.lines ?? radio) as { id: string }[], voiced = clips && [...story, ...presenters].filter((l) => clips[l.id]).length;

const counted = {
  squareKilometres: Math.round(area / 1e5) / 10,
  /** Streets with a name, and at least twenty metres of them inside. */ streets: [...metres.values()].filter((m) => m >= 20).length, kilometres: Math.round(kilometres),
  /** By the middle of the outline. */ ...here,
  wholeStreets: everywhere.size, wholeKilometres: Math.round(wholeKilometres), wholeBuildings, wholeLights: signals.length, tiles: tiles.length,
  /** Said by the bake of the buildings (`tools/map/bake/buildings.py`): how many have their height from the laser survey. The files the game loads do not keep it. */ laser: 73_702,
  /** Read off photographs, by eye or by program. */ measured: fronts && fronts - CORNERS, corners: CORNERS, pictured: inTiles('public/textures/skins', 'fronts'), carded: inTiles('public/map/cards', 'cards'), road: inTiles('public/textures/floor', 'blocks'),
  landmarks: files('public/models/landmarks', '.glb').length, junctions: files('tools/map/junctions', '.json').length,
  stations: new Set(stations.entrances.map((e: { station: string }) => e.station)).size, entrances: stations.entrances.length, seen: stations.entrances.filter((e: { sure: number }) => e.sure > 0).length,
  rides: files('content/rides', '.ink').length, hails: files('content/hails', '.ink').length, hut: files('content/hut', '.ink').length, characters: files('content/characters', '.json').length,
  /** A ride speaks as a whole or not at all: see tools/voice. */ ridesSpoken: clips && files('content/rides', '.ink').filter((f) => story.some((l) => l.ride === f.slice(0, -4) && clips[l.id])).length,
  lines: story.length + presenters.length, spoken: voiced, presenters: presenters.length, radioSpoken: clips && presenters.filter((l) => clips[l.id]).length, photographers: json('public/photographers.json').length,
};
/** What the list is about from this line on. */ const HEADS: Record<string, string> = { squareKilometres: 'Where a cab can drive', wholeStreets: 'The whole map, which goes on beyond it', laser: 'What was measured or built, on the whole map', rides: 'Who gets in, and what they say' };
if (process.argv.includes('--json')) console.log(JSON.stringify(counted));
else for (const [k, v] of Object.entries(counted)) console.log(`${HEADS[k] ? `${k === 'squareKilometres' ? '' : '\n'}${HEADS[k]}\n` : ''}  ` + `${k.padEnd(18)} ${v === null ? 'not here' : v.toLocaleString('en-GB')}`);
