/** Ink source to something the game can play. Used by the tools and by the Vite plugin; the full Ink compiler never reaches the browser. */
import { Compiler, CompilerOptions } from 'inkjs/full';
import { GATES, gateMark, hash, parseHeader, speakingTime, type Header, type Problem, type ScriptKind } from '../../src/story/format';
import { InkRide } from '../../src/story/ink';
import type { Pace, RideScript } from '../../src/story/script';
import { monthFor, randomAnswers, rng } from './random';

export interface Compiled { id: string; header: Header; script: RideScript | null; problems: Problem[]; knots: { name: string; line: number }[] }

/** Knots written in the file itself, in order, with the line each starts on. */
export function knotsIn(source: string): { name: string; line: number }[] {
  return source.split(/\r?\n/).flatMap((row, i) => { const m = /^\s*={2,}\s*(?!function\b)([A-Za-z0-9_]+)/.exec(row); return m ? [{ name: m[1], line: i + 1 }] : []; });
}

export function compileRide(id: string, source: string, prelude: string, kind: ScriptKind = 'ride'): Compiled {
  const { header, problems } = parseHeader(id, source, kind), knots = knotsIn(source), rows = source.split(/\r?\n/), added: number[] = [];
  const full = [...rows.flatMap((row, i) => { const k = kind === 'scene' ? undefined : knots.find((x) => x.line === i + 1 && (GATES as readonly string[]).includes(x.name)); if (k) added.push(i + 1); return k ? [row, gateMark(k.name)] : [row]; }), prelude].join('\n');
  const say = (message: string, kind: number): void => {
    // Ink says: ERROR: line 12: message
    const m = /^(?:ERROR|WARNING|TODO|RUNTIME ERROR|RUNTIME WARNING):?\s*(?:line (\d+))?:?\s*(.*)$/s.exec(message);
    let line = Number(m?.[1] ?? 1);
    if (kind === 0) return;
    for (const a of added) if (line > a) line--;
    problems.push({ level: kind === 2 ? 'error' : 'warn', line: Math.min(line, rows.length), text: `Ink: ${m?.[2] ?? message}` });
  };
  let ink: string | null = null;
  try {
    const story = new Compiler(full, new CompilerOptions(null, [], true, say, null)).Compile();
    ink = problems.some((p) => p.level === 'error' && p.text.startsWith('Ink:')) ? null : (story.ToJson() as string);
  } catch (e) {
    if (!problems.some((p) => p.text.startsWith('Ink:'))) problems.push({ level: 'error', line: 1, text: `Ink: ${String((e as Error).message).slice(0, 300)}` });
  }
  if (!header.ok || !ink) return { id, header, script: null, problems, knots };
  const script: RideScript = { kind, ...(header.hail ? { hail: header.hail } : {}), ...(header.scene ? { scene: header.scene } : {}), ride: header.ride, keeps: header.keeps, cast: header.cast, about: header.about, knots: knots.map((k) => k.name), actions: rows.flatMap((r) => { const m = /^\s*[*+][*+\s]*(?:\([A-Za-z0-9_]+\)\s*)?(?:\{[^{}]*\}\s*)*\[([^\]]+)\]\s*(?:#.*|->.*|\/\/.*)?$/.exec(r); return m ? [m[1].replace(/[ \t]+/g, ' ').trim()] : []; }), pace: {}, hash: hash(source), ink };
  script.pace = measure(script);
  return { id, header, script, problems, knots };
}

/** Reads the ride a couple of dozen times to learn how much is still to come from every point in it, skipping whatever is only said when there is time. */
export function measure(script: RideScript, times = 24): Pace {
  interface Point { key: string; talk: number; quiet: number; near: { place: string; talk: number; quiet: number } | null }
  interface Sum { talk: number; quiet: number; n: number; stops: number; near: Map<string, { talk: number; quiet: number; n: number }> }
  const sum = new Map<string, Sum>(), doors = new Map<string, number>();
  for (let w = 0; w < times; w++) {
    let at = ''; const count = (n: number): void => { if (at) doors.set(at, Math.max(doors.get(at) ?? 0, n)); }; let moves = 0;
    const r = rng(w + 1), ink = new InkRide(script, { ...randomAnswers(r, monthFor(script, w)), time_for: () => false }, (o) => { if (o.kind === 'gets_in' || o.kind === 'gets_out') count(++moves); }, w + 1);
    let talk = 0, quiet = 0, last = '\0', ending = false, open: Point[] = [];
    const mark = (key: string): void => { if (!ending && !open.some((p) => p.key === key)) open.push({ key, talk, quiet, near: null }); };
    const close = (stop: boolean): void => {
      for (const p of open) { const s = sum.get(p.key) ?? { talk: 0, quiet: 0, n: 0, stops: 0, near: new Map() }; s.talk += talk - p.talk; s.quiet += quiet - p.quiet; s.n++; if (stop) s.stops++; if (p.near) { const n = s.near.get(p.near.place) ?? { talk: 0, quiet: 0, n: 0 }; n.talk += p.near.talk; n.quiet += p.near.quiet; n.n++; s.near.set(p.near.place, n); } sum.set(p.key, s); }
      open = [];
    };
    try {
      for (let step = 0; step < 1200; step++) {
        const s = ink.next(), u = s.kind === 'pause' ? s.until : null;
        if (u && u.kind !== 'seconds' && u.kind !== 'exactly') { at = u.kind === 'at' ? `@${u.place}` : ''; moves = 0; }
        if (u?.kind === 'gate') { close(false); last = u.gate; mark(last); if (last === 'kerb') { close(false); ending = true; } continue; }
        const knot = ink.knot || last.replace('\0', ''); if (knot !== last) { last = knot; mark(knot); }
        if (s.kind === 'line') { talk += speakingTime(s.line.text, s.line.emotion) + 0.4; mark(s.line.id); }
        else if (u?.kind === 'at') { close(true); mark(`@${u.place}`); }
        else if (u?.kind === 'near') { for (const p of open) p.near ??= { place: u.place, talk: talk - p.talk, quiet: quiet - p.quiet }; }
        else if (u) quiet += u.kind === 'seconds' || u.kind === 'exactly' ? u.seconds : 0;
        else if (s.kind === 'choices') { talk += 3.5; ink.choose(s.choices[Math.floor(r() * s.choices.length)].index); }
        else if (s.kind === 'end') break;
      }
    } catch { /* The checker reports it. */ }
    close(false);
  }
  const to = (n: number): number => +n.toFixed(1);
  return Object.fromEntries([...sum].map(([k, s]) => { const near = [...s.near].sort((a, b) => b[1].n - a[1].n)[0]; return [k, { talk: to(s.talk / s.n), quiet: to(s.quiet / s.n), ...(s.stops > s.n / 2 ? { stop: true } : {}), ...(doors.get(k) ? { doors: doors.get(k) } : {}), ...(near && near[1].n > s.n / 2 ? { near: { place: near[0], talk: to(near[1].talk / near[1].n), quiet: to(near[1].quiet / near[1].n) } } : {}) }]; }));
}
