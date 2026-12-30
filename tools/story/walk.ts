import type { Flag } from '../../src/story/ink';
import type { RideScript } from '../../src/story/script';
import { STYLES, playRide, type Answers } from './drive';
import { rng } from './random';

export interface Walked { heard: Set<string>; problems: Map<string, { n: number; how: string }>; /** Seconds. */ typical: number; kerb: number; quiet: number; worstQuiet: number }

/** Puts parts of a long walk back together. */
export function join(parts: Walked[]): Walked {
  const mean = (f: (w: Walked) => number): number => parts.reduce((n, w) => n + f(w), 0) / parts.length, problems: Walked['problems'] = new Map();
  for (const p of parts) for (const [t, e] of p.problems) { const seen = problems.get(t); if (seen) seen.n += e.n; else problems.set(t, { ...e }); }
  return { heard: new Set(parts.flatMap((p) => [...p.heard])), problems, typical: mean((w) => w.typical), kerb: mean((w) => w.kerb), quiet: mean((w) => w.quiet), worstQuiet: Math.max(...parts.map((w) => w.worstQuiet)) };
}
/** Plays one ride over and over against every kind of driver. */
export function walkRide(script: RideScript, times: number, flags: Map<string, Flag[]>, first = 1, next?: RideScript): Walked {
  const heard = new Set<string>(), problems: Walked['problems'] = new Map(), lengths: number[] = [], kerbs: number[] = [], quiets: number[] = []; let worst = 0;
  for (let i = 0; i < times; i++) {
    const seed = first + i, r = rng(seed * 101), style = STYLES[i % STYLES.length], answers: Answers = i % 5 === 3 ? 'nothing' : i % 5 === 4 ? 'late' : 'random', saves = i % 3 === 2;
    const p = playRide(script, { next, style, seed, answers, saves, flags: Object.fromEntries([...flags].filter(() => r() < 0.7).map(([k, v]) => [k, v[Math.floor(r() * v.length)]])) });
    for (const h of p.heard) heard.add(h.id);
    for (const t of p.problems) { const e = problems.get(t); if (e) e.n++; else problems.set(t, { n: 1, how: `--drive ${style} --seed ${seed}${answers === 'random' ? '' : ` --say ${answers}`}${saves ? ' and saving' : ''}` }); }
    // What is typical is what ordinary drivers get. The worst silence is anybody's.
    if (style === 'smooth' || style === 'rough' || style === 'fast') { lengths.push(p.seconds); kerbs.push(p.atKerb); quiets.push(p.longestQuiet); } worst = Math.max(worst, p.longestQuiet);
  }
  const mid = (a: number[]): number => [...a].sort((x, y) => x - y)[a.length >> 1] ?? 0;
  return { heard, problems, typical: mid(lengths), kerb: mid(kerbs), quiet: mid(quiets), worstQuiet: worst };
}
