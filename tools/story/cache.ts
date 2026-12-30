/** Remembers compiled scripts between runs, so only the ones that changed are compiled again. */
import { mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import type { ScriptKind } from '../../src/story/format';
import { compileRide, type Compiled } from './compile';

const DIR = 'node_modules/.cache/game/ink', OLD = 4 * 86400e3;
let stamp: string | null = null;
/** Changes when the compiler or the format does, so a stale answer can never come back. */
function compilerStamp(): string {
  if (stamp) return stamp; const h = createHash('sha1');
  for (const f of ['tools/story/compile.ts', 'tools/story/random.ts', 'src/story/format.ts', 'src/story/ink.ts', 'src/story/script.ts', 'node_modules/inkjs/package.json']) h.update(readFileSync(f));
  return (stamp = h.digest('hex'));
}
export function compileCached(id: string, source: string, prelude: string, kind: ScriptKind): Compiled {
  let file: string;
  try { file = join(DIR, `${createHash('sha1').update([compilerStamp(), id, kind, prelude, source].join('\0')).digest('hex')}.json`); } catch { return compileRide(id, source, prelude, kind); }
  try { return JSON.parse(readFileSync(file, 'utf8')) as Compiled; } catch { /* not there yet */ }
  const c = compileRide(id, source, prelude, kind);
  try { mkdirSync(DIR, { recursive: true }); const tmp = `${file}.${process.pid}`; writeFileSync(tmp, JSON.stringify(c)); renameSync(tmp, file); if (parseInt(file.slice(-9, -7), 16) === 0) tidy(); } catch { /* no room: it only means compiling again */ }
  return c;
}
function tidy(): void { const now = statSync(DIR).mtimeMs; for (const f of readdirSync(DIR)) { const p = join(DIR, f); if (now - statSync(p).mtimeMs > OLD) rmSync(p, { force: true }); } }
