/** What the writers ask for, and what they get:  node tools/run.mjs tools/audio/words.ts */
import { readdirSync, readFileSync } from 'node:fs';
import { takesOf } from '../../src/audio/bank';
import { cueFor } from '../../src/audio/words';

const files = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${d}/${e.name}`) : [`${d}/${e.name}`])), names = new Map<string, Set<string>>();
for (const f of ['content', 'src/story'].flatMap(files)) if (f.endsWith('.ink')) for (const [, n] of readFileSync(f, 'utf8').matchAll(/sound(?:_on|_off)?\("([^"]+)"/g)) names.set(n, (names.get(n) ?? new Set()).add(f.split('/').pop()!));
let bad = 0; for (const [n, where] of [...names].sort()) { const c = cueFor(n), ok = c && takesOf(c.sound).length; if (!ok || c?.then?.some(([sound]) => !takesOf(sound).length)) bad++; console.log(`${c === undefined ? 'NOTHING  ' : c === null ? 'a voice  ' : ok ? '         ' : 'NO FILE  '}${n.padEnd(44)} ${(c?.sound ?? '').padEnd(24)} ${[...where].join(', ')}`); }
console.log(`${names.size} names, ${bad} without a sound`);
if (bad) process.exitCode = 1;
