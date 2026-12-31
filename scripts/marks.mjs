// The list of marks by which the game knows which of the files it has kept in somebody's browser are still the right ones (`src/view/core/pantry.ts`). Made from the very files that are published.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { groupOf } from '../src/contracts/kept.ts';

const HEAVY = ['map', 'models', 'textures', 'audio'], short = (h) => h.digest('hex').slice(0, 10);
const under = (home, path) => readdirSync(join(home, path), { withFileTypes: true }).flatMap((e) => (e.isDirectory() || (e.isSymbolicLink() && statSync(join(home, path, e.name)).isDirectory()) ? under(home, `${path}/${e.name}`) : [`${path}/${e.name}`]));
/** `homes`: the folder that each site serves. A folder that is shared out among several has one mark for all its parts. */
export function marksOf(homes) {
  const groups = new Map(); for (const home of homes) for (const top of HEAVY) if (existsSync(join(home, top))) for (const f of under(home, top)) { const g = groupOf(f); if (g) (groups.get(g) ?? groups.set(g, []).get(g)).push([f, home]); }
  const of = {}; for (const [g, files] of [...groups].sort(([a], [b]) => (a < b ? -1 : 1))) { const h = createHash('sha256'); for (const [f, home] of files.sort(([a], [b]) => (a < b ? -1 : 1))) h.update(`${f}\n`).update(createHash('sha256').update(readFileSync(join(home, f))).digest()); of[g] = short(h); }
  return { id: short(createHash('sha256').update(JSON.stringify(of))), of };
}
/** Every site says which list its files belong to. */
export function stamp(homes, marks) { for (const h of homes) writeFileSync(join(h, 'kept.json'), JSON.stringify({ id: marks.id })); }
/** The page brings the list. Before the scripts, which look for it. */
export const withMarks = (html, marks) => html.replace(/<meta name="kept"[^>]*>\n?[ \t]*/, '').replace('<meta name="viewport"', `<meta name="kept" content='${JSON.stringify(marks)}' />\n    <meta name="viewport"`);
