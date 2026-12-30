// Can the game build these cards? node tools/run.mjs tools/buildings/check.ts file.json …      one JSON line for each file: { file, tile, faults }
import { readFileSync } from 'node:fs';
import type { CardFile } from '../../src/contracts/card';
import { parseTile } from '../../src/map/tiles';
import { torn } from './claimed';
import { cardFaults } from './faults';

for (const file of process.argv.slice(2)) {
  const f = JSON.parse(readFileSync(file, 'utf8')) as CardFile; let raw: Buffer; try { raw = readFileSync(`public/map/tiles/${f.tile}.blt`); } catch { console.log(JSON.stringify({ file, tile: f.tile, faults: Object.fromEntries(f.cards.map((c) => [c.id, ['there is no such tile']])) })); continue; }
  const t = await parseTile(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer), faults: Record<string, string[]> = {}; for (const c of f.cards) { let l: string[]; try { l = cardFaults(c, t); const gap = torn(c); if (gap) l.push(gap); } catch (e) { l = [String((e as Error).message).slice(0, 200)]; } if (l.length) faults[c.id] = l; } console.log(JSON.stringify({ file, tile: f.tile, faults }));
}
