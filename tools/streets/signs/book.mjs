// Packs everything the city needs to know about chains into one file: node tools/streets/signs/book.mjs
// Reads content/brands.json and the logos, writes public/textures/signs/book.json. tests/chains.test.ts says when it is out of date.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url)), SIGNS = `${ROOT}public/textures/signs/`;

/** Shape and colours of a logo. Null for a picture that is not drawn in outlines. */
function mark(file) {
  if (!file || !file.endsWith('.svg') || !existsSync(`${ROOT}public/${file}`)) return undefined; const s = readFileSync(`${ROOT}public/${file}`, 'utf8'), box = /viewBox="([^"]+)"/.exec(s)?.[1].trim().split(/[\s,]+/).map(Number); if (!box || !(box[2] > 0) || !(box[3] > 0)) return undefined;
  const inks = [...new Set([...s.matchAll(/(?:fill|stroke)="([^"]+)"/g)].map((m) => m[1].toLowerCase()).filter((c) => c !== 'none'))]; return { file: file.replace('textures/signs/', ''), aspect: Math.round((box[2] / box[3]) * 1000) / 1000, inks: inks.length ? inks : ['#000000'] };
}

export function book() {
  const b = JSON.parse(readFileSync(`${ROOT}content/brands.json`, 'utf8')), brands = {};
  for (const [id, v] of Object.entries(b.brands).sort(([p], [q]) => (p < q ? -1 : 1))) {
    const boards = Object.fromEntries(Object.entries(v.stationBoards ?? {}).map(([name, f]) => [name, mark(f)]).filter(([, m]) => m)), { x0, x1, kind, ...shop } = v.shop; void x0; void x1;
    brands[id] = { name: v.name, shop: { ...shop, kind }, lit: v.lit, ...(v.blade ? { blade: { shape: v.blade.shape, colour: v.blade.colour, lit: v.blade.lit } } : {}), ...(v.operator ? { operator: true } : {}), ...(mark(v.logo) ? { mark: mark(v.logo) } : {}), ...(Object.keys(boards).length ? { boards } : {}) };
  }
  return { v: 1, tiles: readdirSync(SIGNS).filter((f) => /^-?\d+_-?\d+\.json$/.test(f)).map((f) => f.slice(0, -5)).sort(), hide: b.hide, brands };
}
export const text = () => JSON.stringify(book()) + '\n';
if (process.argv[1] === fileURLToPath(import.meta.url)) { writeFileSync(`${SIGNS}book.json`, text()); const b = book(); console.log(`${Object.keys(b.brands).length} chains, ${b.tiles.length} tiles, ${Math.round(text().length / 1024)} KB`); }
