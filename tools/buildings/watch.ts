// The city as the game builds it, cards laid on, as rows for `watch.py`:   node tools/run.mjs tools/buildings/watch.ts <file>
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { parseTile } from '../../src/map/tiles';
import { applyCards, cardOf } from '../../src/view/city/build/card';
const out: unknown[] = [];
for (const f of readdirSync('public/map/tiles').filter((x) => x.endsWith('.blt'))) { const k = f.slice(0, -4), b = readFileSync(`public/map/tiles/${f}`), c = `public/map/cards/${k}.json`, t = await parseTile(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer), d = applyCards(t, existsSync(c) ? JSON.parse(readFileSync(c, 'utf8')) : null), r = (v: number): number => Math.round(v * 100) / 100;
  for (const o of t.buildings) out.push(['map', k, o.id, r(o.base), r(o.eaves), r(o.ridge), Array.from(o.rings[0]!, r), '']);
  for (const o of d.buildings) { const q = cardOf(o as never); out.push([q ? 'card' : 'same', k, o.id, r(o.base), r(o.eaves), r(o.ridge), Array.from(o.rings[0]!, r), q ? q.card.name ?? '' : '', q ? q.card.id : 0, q?.part.base ?? 0]); } }
writeFileSync(process.argv[2]!, JSON.stringify(out)); console.log(out.length);
