/**
 * npm run bot -- --shift jan-night --seed 7 [--style perfect|reckless|lost|silent|abandons] [--saves] [--hails 3]
 * npm run bot -- --all [--seeds 3]      every shift, every style, several seeds, on worker threads
 * npm run bot -- --year                 five drivers each live one whole year in one save: money, points, upgrades, and round again
 * --only jan-night,oct-day and --style lost,silent narrow it down. Slots nobody has written yet are filled with stand-ins; --written leaves them empty, --standins uses nothing else.
 */
import type { Half } from '../../src/game';
import type { Library } from '../../src/story';
import { MONTHS } from '../../src/story/format';
import { libraryOf, readContent } from '../story/files';
import { serve, spread } from '../story/workers';
import { Stopwatch } from './timing';
import { mapFor } from './map';
import { withStandIns } from './standins';
import { STYLES, playShift, playYear, type Style, type YearResult } from './play';

const argv = process.argv.slice(2), opts: Record<string, string> = {};
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) opts[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'yes';
const written = libraryOf(readContent(opts.content ?? 'content'));
/** `--written` plays only what writers have written. Otherwise empty slots get stand-ins. */
const library: Library = opts.written ? written : withStandIns(written, !!opts.standins), map = await mapFor(opts.map ?? 'london');
interface Job { month: number; half: Half; style: Style; seed: number; saves: boolean; real: boolean; busy: boolean }
interface Done { job: Job; problems: string[]; seconds: number; fares: number; money: number; lifted: number; saves: number; lines: string[]; took: number; blocked: string[]; outcomes: string[] }
const run = (j: Job): Done => { const t = process.hrtime.bigint(), r = playShift({ library, map, ...j, hails: Number(opts.hails ?? 1) }); return { job: j, problems: r.problems, seconds: r.seconds, fares: r.receipts.length, money: r.money, lifted: r.lifted, saves: r.saves, lines: [...r.lines], blocked: r.blocked, outcomes: r.receipts.map((x) => x.outcome), took: Number(process.hrtime.bigint() - t) / 1e9 }; };
interface YearJob { style: Style; seed: number; saves: boolean; halves: Half[] }
const year = (j: YearJob): { job: YearJob; r: YearResult } => ({ job: j, r: playYear({ library, map, ...j, hails: Number(opts.hails ?? 1), real: false }) });
if (serve({ shift: run, year } as never)) process.exit(0);

const tty = process.stdout.isTTY, paint = (n: number) => (s: string): string => (tty ? `\x1b[${n}m${s}\x1b[0m` : s), dim = paint(2), red = paint(31), green = paint(32), bold = paint(1), mmss = (s: number): string => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
if (opts.year) {
  const styles = opts.style ? [opts.style as Style] : [...STYLES], jobs: YearJob[] = styles.map((style, i) => ({ style, seed: Number(opts.seed ?? 1) + i, saves: i % 2 === 1, halves: Array.from({ length: 12 }, (_, m): Half => ((m + i) % 3 === 0 ? 'day' : 'night')) })); let wrong = 0;
  for (const { job, r } of await spread<YearJob, { job: YearJob; r: YearResult }>('year', jobs)) {
    console.log(`\n${bold(job.style)}${job.saves ? dim(' (saving and loading)') : ''}: ${r.rides} story rides, ${r.months.reduce((n, m) => n + m.fares, 0)} fares, ${mmss(r.months.reduce((n, m) => n + m.minutes, 0) * 60).split(':')[0]} minutes, ${Object.keys(r.flags).length} flags, ${p2(r.months.at(-1)?.money ?? 0)} in the tin at New Year`);
    for (const m of r.months) console.log(dim(`  ${MONTHS[m.month - 1]}-${m.half.padEnd(5)} ${String(m.minutes).padStart(3)} min  ${String(m.fares).padStart(2)} fares  took ${p2(m.takings).padStart(8)}  kept ${p2(m.kept).padStart(8)}  tin ${p2(m.money).padStart(8)}  ${m.points} points  ${m.upgrades} upgrades  ${m.streets} streets`));
    for (const p of r.problems) { wrong++; console.log(red(`  ${p}`)); }
  }
  process.exitCode = wrong ? 1 : 0;
} else if (opts.all) {
  const seeds = Number(opts.seeds ?? 2), first = Number(opts.seed ?? 1), jobs: Job[] = [];
  const only = opts.only?.split(','), styles = opts.style?.split(',') ?? STYLES;
  for (let s = 0; s < seeds; s++) for (let month = 1; month <= 12; month++) for (const half of ['day', 'night'] as const) for (const style of STYLES) if (styles.includes(style) && (!only || only.includes(`${MONTHS[month - 1]}-${half}`))) jobs.push({ month, half, style, seed: first + s, saves: (month + s) % 2 === 0, real: !!opts.real || !!opts.busy, busy: !!opts.busy });
  const t = process.hrtime.bigint(); let failed = 0; const heard = new Set<string>(), outcomes = new Map<string, number>(); const blocked = new Map<string, number>(); let lifted = 0, fares = 0, saves = 0, minutes = 0;
  await spread<Job, Done>('shift', jobs, (d) => {
    for (const l of d.lines) heard.add(l); for (const x of d.outcomes) outcomes.set(x, (outcomes.get(x) ?? 0) + 1); for (const b of d.blocked) { const k = b.split(',').map((v) => Math.round(Number(v) / 10) * 10).join(','); blocked.set(k, (blocked.get(k) ?? 0) + 1); } lifted += d.lifted; fares += d.fares; saves += d.saves; minutes += d.seconds / 60;
    if (d.problems.length) { failed++; const j = d.job; console.log(`${red('✗')} ${MONTHS[j.month - 1]}-${j.half} ${j.style} seed ${j.seed}${j.saves ? ' with saves' : ''}  ${dim(mmss(d.seconds))}`); for (const p of d.problems.slice(0, 5)) console.log(`    ${p}`); }
  });
  console.log(`${failed ? red(`${failed} of ${jobs.length} shifts went wrong`) : green(`${jobs.length} shifts, nothing stuck, unpaid, unsaid or contradictory`)}. ${fares} fares (${[...outcomes].map(([k, n]) => `${n} ${k}`).join(', ')}), ${Math.round(minutes)} minutes at the wheel, ${saves} saves loaded, ${lifted} times the bot needed a lift. ${(Number(process.hrtime.bigint() - t) / 1e9).toFixed(0)}s`);
  if (blocked.size) console.log(dim(`No cab can get through near ${[...blocked].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => `${k} (${n} times)`).join(', ')}: that is the map, not the game`));
  process.exitCode = failed ? 1 : 0;
} else {
  const m = /^([a-z]{3})-(day|night)$/.exec(opts.shift ?? 'jan-night'), month = m ? (MONTHS as readonly string[]).indexOf(m[1]) + 1 : 0, style = (opts.style ?? 'perfect') as Style;
  if (!month || !STYLES.includes(style)) { console.error(`--shift is like jan-night; --style is one of ${STYLES.join(', ')}`); process.exit(2); }
  const watch = opts.timing ? new Stopwatch() : undefined;
  const t = process.hrtime.bigint(), r = playShift({ observe: watch?.observe.bind(watch), library, map, style, seed: Number(opts.seed ?? 1), month, half: m![2] as Half, saves: !!opts.saves, hails: opts.hails ? Number(opts.hails) : 1, real: !opts.fast, busy: !opts.fast && !opts.empty, ...(opts.minutes ? { limitMinutes: Number(opts.minutes) } : {}) });
  if (watch) {
    console.log(JSON.stringify({ ...watch.finish(), problems: r.problems, lifted: r.lifted, blocked: r.blocked, saves: r.saves, receipts: r.receipts }, null, 2));
    process.exitCode = r.problems.length ? 1 : 0;
  } else {
    for (const e of r.log) console.log(e.kind === 'receipt' ? `\n${dim(e.clock)}  ${green(e.text)}\n` : e.kind === 'event' ? dim(`${e.clock}      ${e.text}`) : `${dim(e.clock)}  ${bold(e.who === 'you' ? 'You' : e.who)}: ${e.text}`);
    console.log(`\n${MONTHS[month - 1]}-${m![2]}, ${style}, seed ${opts.seed ?? 1}: ${mmss(r.seconds)} at the wheel, ${r.receipts.length} fares, ${p2(r.money)} up on the night${r.saves ? `, ${r.saves} saves loaded` : ''}${r.lifted ? `, bot lifted ${r.lifted} times` : ''}. ${dim(`${(Number(process.hrtime.bigint() - t) / 1e9).toFixed(1)}s`)}`);
    for (const p of r.problems) console.log(red(p)); process.exitCode = r.problems.length ? 1 : 0;
  }
}
function p2(p: number): string { return `${p < 0 ? '-' : ''}£${(Math.abs(p) / 100).toFixed(2)}`; }
