/**
 * What is in the game, counted: the numbers of the readme, so that nobody writes them down from memory.
 *   npm run numbers              a list to read
 *   npm run -s numbers -- --json the same for a script
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { loadSimMap } from '../../src/map';
import { fileSource } from '../../src/map/node';

const json = (f: string) => JSON.parse(readFileSync(f, 'utf8')), files = (dir: string, end: string) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(end)) : []);
/** Entries under `key` in all the lists of a folder that has one list for each tile of the map. Null when the folder is not here: the heavy ones live beside the repository. */
const inTiles = (dir: string, key: string) => (existsSync(`${dir}/index.json`) ? (json(`${dir}/index.json`).tiles as string[]).reduce((n, t) => n + json(`${dir}/${t}.json`)[key].length, 0) : null);

const map = await loadSimMap(fileSource(`${process.cwd()}/public/map`)), { edges, names, signals } = map.graph, drawn = json('public/map/manifest.json').tiles as { buildings?: number }[];
const area = Math.abs(map.playable.reduce((n, p, i, l) => { const q = l[(i + 1) % l.length]; return n + p.x * q.z - q.x * p.z; }, 0)) / 2;
const stations = json('content/stations.json'), radio = json('content/radio/lines.json'), clips = existsSync('public/audio/voice/index.json') ? json('public/audio/voice/index.json').clips : null;
const told = JSON.parse(execFileSync(process.execPath, ['tools/run.mjs', 'tools/story/cli.ts', 'lines', '--json'], { encoding: 'utf8', maxBuffer: 1 << 28 }));
const story = (told.lines ?? told) as { id: string; ride: string }[], presenters = (radio.lines ?? radio) as { id: string }[], voiced = clips && [...story, ...presenters].filter((l) => clips[l.id]).length;

const counted = {
  squareKilometres: Math.round(area / 1e5) / 10,
  /** Streets with a name. */ streetCount: new Set(edges.filter((e) => e.name && e.lanesFwd + e.lanesBack > 0).map((e) => names[e.name])).size,
  kilometres: Math.round(edges.filter((e) => e.lanesFwd + e.lanesBack > 0).reduce((n, e) => { let d = 0; for (let i = 3; i < e.pts.length; i += 3) d += Math.hypot(e.pts[i] - e.pts[i - 3], e.pts[i + 2] - e.pts[i - 1]); return n + d; }, 0) / 1000),
  lights: signals.length,
  /** Said by the bake of the buildings (`tools/map/bake/buildings.py`): how many have their height from the laser survey. The files the game loads do not keep it. */ laser: 73_702,
  tiles: drawn.length, buildings: drawn.reduce((n, t) => n + (t.buildings ?? 0), 0),
  measured: inTiles('public/map/fronts', 'fronts'), pictured: inTiles('public/textures/skins', 'fronts'), carded: inTiles('public/map/cards', 'cards'), road: inTiles('public/textures/floor', 'blocks'),
  landmarks: files('public/models/landmarks', '.glb').length, junctions: files('tools/map/junctions', '.json').length,
  stations: new Set(stations.entrances.map((e: { station: string }) => e.station)).size, entrances: stations.entrances.length, seen: stations.entrances.filter((e: { sure: number }) => e.sure > 0).length,
  rides: files('content/rides', '.ink').length, hails: files('content/hails', '.ink').length, hut: files('content/hut', '.ink').length, characters: files('content/characters', '.json').length,
  /** A ride speaks as a whole or not at all: see tools/voice. */ ridesSpoken: clips && files('content/rides', '.ink').filter((f) => story.some((l) => l.ride === f.slice(0, -4) && clips[l.id])).length,
  lines: story.length + presenters.length, spoken: voiced, presenters: presenters.length, radioSpoken: clips && presenters.filter((l) => clips[l.id]).length, photographers: json('public/photographers.json').length,
};
if (process.argv.includes('--json')) console.log(JSON.stringify(counted));
else for (const [k, v] of Object.entries(counted)) console.log(`${k.padEnd(18)} ${v === null ? 'not here' : v.toLocaleString('en-GB')}`);
