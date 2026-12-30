// Which tile holds each building of the map, and what is left of the ids a list of cards is about: node tools/run.mjs tools/buildings/where.ts out.json
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseTile } from '../../src/map/tiles';

const dir = 'public/map/tiles/', out: Record<string, string> = {};
for (const f of readdirSync(dir)) { if (!f.endsWith('.blt')) continue; const raw = readFileSync(dir + f), t = await parseTile(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer); for (const b of t.buildings) out[b.id] = f.slice(0, -4); }
writeFileSync(process.argv[2], JSON.stringify(out)); console.log(Object.keys(out).length, 'buildings');
