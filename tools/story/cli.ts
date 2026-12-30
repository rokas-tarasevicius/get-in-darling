/** npm run story -- <check|play|walk|lines|script|sounds|places> [ride...] : see docs/WRITING.md */
import { PLACE_KINDS, WEATHERS, isReaction, placeInKnot, speakerId, speakingTime, splitSpeaker } from '../../src/story/format';
import { cast } from '../../src/view/people/cast';
import { MONTHS } from '../../src/story/format';
import { checkRide, clashes, flagValues, type RideReport, type Roads } from './check';
import { isWhole, placesOf, readContent, realMap, type Content } from './files';
import { STYLES, playRide, type Answers, type Style } from './drive';
import { findPlace } from '../../src/game/places';
import { join, walkRide, type Walked } from './walk';
import { serve, spread } from './workers';
import { scan } from './scan';

const argv = process.argv.slice(2), command = argv[0] ?? 'help', opts: Record<string, string> = {}, names: string[] = [];
for (let i = 1; i < argv.length; i++) if (argv[i].startsWith('--')) opts[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'yes'; else names.push(argv[i].replace(/^.*\//, '').replace(/\.ink$/, ''));
const OPTIONS = ['content', 'times', 'seed', 'choices', 'say', 'drive', 'json', 'all', 'flags', 'weather'], odd = Object.keys(opts).filter((o) => !OPTIONS.includes(o));
if (odd.length) { console.error(`I do not know --${odd[0]}. There are: ${OPTIONS.map((o) => `--${o}`).join(' ')}`); process.exit(2); }
if (opts.say && !['nothing', 'random', 'first', 'late'].includes(opts.say)) { console.error('--say is nothing or random'); process.exit(2); }
const tty = process.stdout.isTTY, paint = (n: number) => (s: string): string => (tty ? `\x1b[${n}m${s}\x1b[0m` : s), dim = paint(2), red = paint(31), yellow = paint(33), green = paint(32), bold = paint(1);
const clock = (s: number): string => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

const content: Content = readContent(opts.content ?? 'content');
const nextPart = (id: string) => {
  const next = content.rides.find((r) => r.id === id)?.header.ride.next;
  return next ? content.rides.find((r) => r.id === next)?.script ?? undefined : undefined;
};
interface WalkJob { id: string; times: number; first: number }
const allScans = () => content.rides.map((r) => ({ compiled: r, scan: scan(r.id, r.source, r.header.cast, r.header.length) }));
if (serve({ walk: (j: WalkJob) => walkRide(content.rides.find((r) => r.id === j.id)!.script!, j.times, flagValues(allScans()), j.first, nextPart(j.id)) } as never)) process.exit(0);
const chosen = content.rides.filter((r) => !names.length || names.includes(r.id));
for (const n of names) if (!content.rides.some((r) => r.id === n)) { console.error(`No ride called ${n}. There are: ${content.rides.map((r) => r.id).join(', ')}`); process.exit(2); }

async function check(): Promise<boolean> {
  const map = await realMap(), whole = isWhole(map), known = placesOf(map, content.places);
  const roads: Roads = map && ((places) => { let n = 0; for (let i = 1; i < places.length; i++) { const [p, q] = [places[i - 1], places[i]].map((id) => findPlace(map, id, content.places)?.stop); const r = p && q && map.graph.route({ edge: p.edge, t: p.t }, { edge: q.edge, t: q.t }, 'cab'); if (!r) return null; n += r.length; } return n; });
  const flags = flagValues(allScans()), kept = new Map<string, string[]>();
  for (const r of content.rides) for (const k of r.header.keeps) kept.set(k, [...(kept.get(k) ?? []), r.id]);
  let ok = true;
  for (const p of content.problems) { ok = false; console.log(`${red('error')} ${p.file}: ${p.text}`); }
  const same = clashes(content.rides);
  for (const r of chosen) {
    const rep: RideReport = checkRide(r, { roads, characters: content.characters, places: whole ? known : null, flags, kept, prelude: content.prelude }, Number(opts.times ?? 400)); for (const x of same) if (x.id === r.id) rep.problems.push({ level: 'error', line: 1, text: x.text });
    const errors = rep.problems.filter((p) => p.level === 'error').length, w = rep.walks; if (errors) ok = false;
    console.log(`${errors ? red('✗') : green('✓')} ${bold(rep.id)}  ${rep.title}${dim(`  ${rep.scan.lines.length} lines written${w ? `, ${w.lines.min}-${w.lines.max} heard in one go, about ${Math.round(w.words)} words or ${clock(w.talk.mean)}${r.kind === 'ride' ? ` in a ${r.header.ride.minutes}:00 drive` : ''}` : ''}`)}`);
    for (const p of rep.problems.sort((a, b) => a.line - b.line)) console.log(`    ${p.level === 'error' ? red('error') : yellow('warn ')} ${r.file}:${p.line}  ${p.text}`);
  }
  if (!chosen.length) console.log('Nothing written yet.');
  const lost = whole ? [] : [...new Set(chosen.flatMap(placesUsed))].filter((p) => !known?.ids.has(p)).sort();
  if (lost.length) console.log(yellow(`Not on the map yet, so not checked (only part of London is baked): ${lost.slice(0, 12).join(', ')}${lost.length > 12 ? ` and ${lost.length - 12} more, see "npm run story -- places"` : ''}`));
  return ok;
}
/** A ride from getting in to getting out, with a pretend cab: what is said, when, and what the drive did to it. */
function play(): void {
  const style = (opts.drive ?? 'smooth') as Style;
  if (!STYLES.includes(style)) { console.error(`--drive is one of ${STYLES.join(', ')}`); process.exit(2); }
  const answers: Answers = opts.choices ? opts.choices.split(',').map(Number) : (opts.say as Answers | undefined) ?? 'random', seed = Number(opts.seed ?? 1);
  if (opts.weather && !(WEATHERS as readonly string[]).includes(opts.weather)) { console.error(`--weather is one of ${WEATHERS.join(', ')}`); process.exit(2); }
  // --flags crystal_met,crystal_goodnight=told
  const flags = Object.fromEntries((opts.flags ?? '').split(',').filter(Boolean).map((f) => { const [k, v = 'true'] = f.split('='); return [k, v === 'true' ? true : v === 'false' ? false : /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v]; })), odd = Object.keys(flags).filter((f) => !chosen.some((r) => new RegExp(`^\\s*VAR\\s+${f}\\b`, 'm').test(r.source)));
  if (odd.length) { console.error(`No VAR called ${odd.join(', ')} in ${chosen.map((r) => r.id).join(', ')}`); process.exit(2); }
  for (const r of chosen) {
    if (!r.script) { console.log(`${r.id} has mistakes in it: run "check" first`); continue; }
    const p = playRide(r.script, { next: nextPart(r.id), style, seed, answers, flags, weather: opts.weather }), name = (id: string): string => (id === 'you' ? 'You' : content.characters[id]?.name ?? id);
    console.log(`\n${bold(r.script.ride.title)}  ${dim(`${style} driving, seed ${seed}${r.kind === 'hail' ? `, going to a ${p.to.replace(/-/g, ' ')}` : ''}. Changes with --drive ${STYLES.join('|')}, --choices 1,3,2, --say nothing|random, --flags a_flag,another=told, --weather rain, --seed 2`)}\n`);
    let last = 0;
    for (const e of [...p.heard.map((h) => ({ at: h.at, h, text: '' })), ...p.events.map((x) => ({ at: x.at, h: null, text: x.text }))].sort((x, y) => x.at - y.at)) {
      if (!e.h) { console.log(dim(`${clock(e.at).padStart(6)}      [${e.text}]`)); continue; }
      if (e.at - last > 9) console.log(dim(`            ...`));
      console.log(`${dim(clock(e.at).padStart(6))} ${e.h.aside ? yellow('  ! ') : e.h.part === 'kerb' && r.kind !== 'scene' ? green('  | ') : '    '}${bold(name(e.h.who))}${e.h.emotion === 'neutral' ? '' : dim(` (${e.h.emotion})`)}: ${e.h.text}`); last = e.at;
    }
    if (r.kind !== 'scene') console.log(dim(`\n        ${clock(p.arrivedAt)} the cab stops, ${clock(p.seconds)} they are gone. Longest silence ${Math.round(p.longestQuiet)}s.  (! = the drive butted in, | = at the kerb)`));
    if (p.called || r.header.ride.next) console.log('        Turns called without help: ' + p.called);
    for (const x of p.problems) console.log(red(`        ${x}`));
  }
}
function placesUsed(r: (typeof content.rides)[number]): string[] {
  const { ride, cast, hail } = r.header, out = [ride.pickup, ride.dropoff, ...(ride.via ?? []), ...(hail?.to ?? []), ...(hail?.from ?? []), ...ride.goals.flatMap((g) => (g.kind === 'scenic' ? [g.via] : []))].filter((p) => !(PLACE_KINDS as readonly string[]).includes(p));
  for (const c of scan(r.id, r.source, cast).calls) if (['near', 'been_past', 'reroute'].includes(c.name) && c.args[0] !== 'here') out.push(c.args[0]);
  for (const m of r.source.matchAll(/^\s*(?:\.{3}|…)\s*(?:near|at)\s+([a-z0-9-]+)/gm)) out.push(m[1]);
  for (const k of r.knots) out.push(placeInKnot(k.name) ?? '');
  return out.filter(Boolean);
}
/** Thousands of drives: every style, random answers, silence, saves in the middle. */
async function walkAll(): Promise<boolean> {
  const times = Number(opts.times ?? 1000), first = Number(opts.seed ?? 1), scans = allScans(), CHUNK = 70, t0 = process.hrtime.bigint();
  const jobs: WalkJob[] = chosen.filter((r) => r.script).flatMap((r) => Array.from({ length: Math.ceil(times / CHUNK) }, (_, i) => ({ id: r.id, times: Math.min(CHUNK, times - i * CHUNK), first: first + i * CHUNK })));
  const parts = await spread<WalkJob, Walked>('walk', jobs);
  let ok = true;
  for (const r of chosen) {
    if (!r.script) { ok = false; console.log(`${red('✗')} ${r.id} has mistakes in it: run "check" first`); continue; }
    const w = join(parts.filter((_, i) => jobs[i].id === r.id)), all = new Set(scans.find((s) => s.compiled === r)!.scan.lines.map((l) => l.line.id)), missed = [...all].filter((id) => !w.heard.has(id));
    if (w.problems.size) ok = false;
    console.log(`${w.problems.size ? red('✗') : green('✓')} ${bold(r.id)}  ${dim(`${times} drives. Heard ${all.size - missed.length} of ${all.size} lines. Typical ${clock(w.typical)}, ${Math.round(w.kerb)}s of it at the kerb. Longest silence: usually ${Math.round(w.quiet)}s, worst ${Math.round(w.worstQuiet)}s`)}`);
    for (const [text, { n, how }] of [...w.problems].slice(0, 12)) console.log(`    ${red('error')} ${text}  ${dim(`[${n} times, first with ${how}]`)}`);
  }
  console.log(dim(`${(Number(process.hrtime.bigint() - t0) / 1e9).toFixed(1)}s`));
  return ok;
}
function lines(): void {
  const all = chosen.flatMap((r) => (r.header ? scan(r.id, r.source, r.header.cast, r.header.length).lines.map((l) => ({ ride: r.id, row: l.row, knot: l.knot || 'start', reaction: isReaction(l.knot), ...l.line, seconds: Number(speakingTime(l.line.text, l.line.emotion).toFixed(1)) })) : []));
  const unique = [...new Map(all.map((l) => [l.id, l])).values()];
  if (opts.json) console.log(JSON.stringify({ characters: content.characters, lines: unique }, null, 1));
  else for (const l of unique) console.log(`${l.id}\t${l.emotion}${l.via ? `/${l.via}` : ''}\t${l.text}${l.clean ? `\t[clean: ${l.clean}]` : ''}`);
}
/** The whole thing as a script: scenes, silences, sounds, and which lines depend on what. */
function script(): void {
  const plain = (c: string): string => c.trim().replace(/\(\)/g, '').replace(/\("([^"]*)"\)/g, ' $1').replace(/\((\d+)\)/g, ' $1').replace(/_/g, ' ').replace(/ == /g, ' is ').replace(/ != /g, ' is not ').replace(/"/g, '');
  const quiet = (t: string): string => { const w = t.replace(/^(\.{3,}|…)\s*/, '').replace(/#.*$/, '').trim(), mood = /#(\w+)/.exec(t)?.[1]; return dim(`(${!w ? 'a breath' : /^\d+$/.test(w) ? `${w} seconds of nothing` : w.startsWith('near ') ? `quiet, until ${w.slice(5).replace(/-/g, ' ')}` : w.startsWith('at ') ? `the cab pulls up at ${w.slice(3).replace(/-/g, ' ')}` : /^\d+%$/.test(w) ? `quiet, until ${w} of the way` : w === 'pull over' ? 'the driver is asked to stop' : `quiet, until ${w}`}${mood && mood !== 'hold' ? `; ${mood}` : ''})`); };
  const act = (t: string): string => { const m = /^~\s*([a-z_]+)\((.*)\)\s*$/.exec(t); if (!m) return ''; const a = m[2].split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((x) => x.trim().replace(/^"|"$/g, '')); const w: Record<string, string> = { sound: `SOUND: ${a[0]?.replace(/-/g, ' ')}`, sound_on: `SOUND, going on: ${a[0]?.replace(/-/g, ' ')}`, sound_off: `The ${a[0]?.replace(/-/g, ' ')} stops`, tip: `Tip ${Number(a[0]) < 0 ? 'down' : 'up'} £${Math.abs(Number(a[0]))}: ${a[1]}`, leaves: `Left on the seat: ${a[0]}`, gets_in: `${a[0]} gets in`, gets_out: `${a[0]} gets out`, reroute: a[0] === 'here' ? 'Just here will do' : `Now going to ${a[0]?.replace(/-/g, ' ')}`, runner: 'Does a runner', no_charge: `No charge: ${a[0]}`, mess: 'Makes a mess', goal: `New goal: ${a[0]}`, no_goal: `Goal dropped: ${a[0]}`, looks: `${a[0]}: ${a[1]}`, change_weather: `The weather turns to ${a[0]}` }; return w[m[1]] ? dim(`[${w[m[1]]}]`) : ''; };
  for (const r of chosen) {
    const { ride, cast } = r.header, name = (p: string): string => (content.characters[speakerId(p, cast)]?.name ?? p).toUpperCase();
    console.log(`\n${bold(ride.title.toUpperCase())}\n${r.header.about}${r.kind === 'ride' ? `\nMonth ${ride.month}, ${ride.shift}, ${ride.time}. ${ride.pickup.replace(/-/g, ' ')} to ${ride.dropoff.replace(/-/g, ' ')}${ride.via ? ` by ${ride.via.join(', ').replace(/-/g, ' ')}` : ''}.` : r.header.hail ? `\nStreet fare${r.header.hail.from.length ? `, from a ${r.header.hail.from.join(' or a ')}` : ''}, to a ${r.header.hail.to.join(' or a ')}. ${/^#\s*when:\s*(.+)$/m.exec(r.source)?.[1] ?? 'Any time'}.` : ''}`);
    const say = (t: string, pad: string): void => {
      t = t.trim(); if (!t || t === '}') return;
      const inline = /^\{\s*([^{}]*?):\s+(.*)\}$/.exec(t); if (inline && !/^(once|shuffle|cycle|stopping)/.test(inline[1])) { const [yes, no] = inline[2].split(/\s\|\s/); console.log(`${pad}${yellow(`if ${plain(inline[1])}:`)}`); say(yes, `${pad}  `); if (no) { console.log(`${pad}${yellow('if not:')}`); say(no, `${pad}  `); } return; }
      const open = /^\{\s*(.*?):?\s*$/.exec(t); if (open) { const c = open[1]; if (c) console.log(`${pad}${yellow(/^(shuffle|once|cycle|stopping)/.test(c) ? `one of these${c.includes('once') ? ', each only once' : ''}:` : `if ${plain(c)}:`)}`); return; }
      if (/^else\s*:$/.test(t)) { console.log(`${pad.slice(2)}${yellow('if not:')}`); return; } const branch = /^([a-z_(][^:]*):\s*(.*)$/.exec(t); if (branch && !splitSpeaker(t)) { console.log(`${pad.slice(2)}${yellow(`if ${plain(branch[1])}:`)}`); say(branch[2], pad); return; }
      if (t.startsWith('~')) { const a = act(t); if (a) console.log(`${pad}${a}`); return; } if (t.startsWith('->')) return; if (/^(\.{3,}|…)/.test(t)) { console.log(`${pad}${quiet(t)}`); return; }
      const [body, ...tags] = t.split(/\s#/), said = splitSpeaker(body.replace(/\\(.)/g, '$1')); if (!said) return; if (/^(\.{3,}|…)/.test(said.words)) { console.log(`${pad}${name(said.prefix)} ${quiet(`${said.words} ${tags.map((x) => `#${x}`).join(' ')}`)}`); return; }
      const how = tags.map((x) => x.trim()).filter((x) => !/^(hold|again|clean|spoken|id)\b/.test(x)); console.log(`${pad}${bold(name(said.prefix))}${how.length ? dim(` (${how.join(', ')})`) : ''}: ${said.words}`);
    };
    r.source.split(/\r?\n/).slice(r.header.length).forEach((raw) => {
      const row = raw.replace(/(^|\s)\/\/.*$/, '').trimEnd(), t = row.trim(); if (!t || /^(VAR|CONST|LIST)\b/.test(t)) return;
      const k = /^={2,}\s*(\w+)/.exec(t); if (k) { console.log(dim(`\n  -- ${k[1].replace(/_/g, ' ')} --`)); return; }
      const c = /^([*+]\s*)+(.*)$/.exec(t); if (c) { const w = c[2].replace(/->.*$/, '').replace(/\s#.*$/, '').replace(/^\{([^}]*)\}\s*/, (_, q: string) => `(if ${plain(q)}) `).trim(); console.log(`      > ${/^(\.{3,}|…)$/.test(w) ? dim('(says nothing)') : w}`); return; }
      say(t.replace(/^(-(?!>)\s*)+/, ''), /^\s{2,}/.test(row) ? '        ' : '  ');
    });
  }
}
switch (command) {
  case 'check': process.exitCode = (await check()) ? 0 : 1; break;
  case 'play': play(); break;
  case 'walk': process.exitCode = (await walkAll()) ? 0 : 1; break;
  case 'lines': lines(); break;
  case 'script': script(); break;
  case 'sounds': console.log([...new Set(chosen.flatMap((r) => (r.header ? scan(r.id, r.source, r.header.cast).calls.filter((c) => ['sound', 'sound_on'].includes(c.name)).map((c) => c.args[0]) : [])))].sort().join('\n')); break;
  case 'people': {
    const ids = [...new Set([...Object.keys(content.characters), ...Object.keys(cast)])].sort();
    for (const id of ids) { const c = content.characters[id], drawn = Object.hasOwn(cast, id); console.log(`${bold(id.padEnd(12))} ${(c?.name ?? cast[id].name).padEnd(26)} ${c ? green('written') : dim('no file')} ${drawn ? green('drawn') : dim('not drawn')}  ${dim(c ? c.voice.slice(0, 90) : `${cast[id].age}, ${cast[id].height} m${cast[id].props ? `, ${cast[id].props!.join(', ')}` : ''}`)}`); }
    break;
  }
  case 'places': {
    const used = new Map<string, Set<string>>(); for (const r of chosen) for (const p of placesUsed(r)) used.set(p, (used.get(p) ?? new Set()).add(r.id));
    const map = await realMap(), how = (p: string): string => { const f = map && findPlace(map, p, content.places); return !f ? yellow('nowhere   ') : map.places.includes(f) ? green('on the map') : content.places.some((d) => d.id === p) ? green('our door  ') : green('a street  '); };
    for (const [p, rides] of [...used].sort(([a], [b]) => a.localeCompare(b))) console.log(`${how(p)} ${p}\t${[...rides].join(', ')}`);
    if (opts.all && map) for (const p of [...map.places].sort((a, b) => a.id.localeCompare(b.id))) console.log(`${p.id.padEnd(28)} ${p.name}, ${p.area} (${p.kind})`); else console.log(dim(`"npm run story -- places --all" lists the ${map?.places.length ?? 0} places on the map. Any street works too, by its name, and content/places.json holds the doors we added`));
    break;
  }
  case 'year': {
    const by = (kind: string) => content.rides.filter((r) => r.kind === kind);
    for (let m = 1; m <= 12; m++) for (const half of ['day', 'night']) {
      const all = by('ride').filter((r) => !r.header.ride.epilogue && !by('ride').some((q) => q.header.ride.next === r.id) && r.header.ride.month === m && (r.header.ride.both || r.header.ride.shift === half)).sort((a, b) => a.header.ride.order - b.header.ride.order);
      console.log(`${bold(`${MONTHS[m - 1]}-${half}`.padEnd(10))} ${[1, 2, 3].map((o) => { const here = all.filter((r) => r.header.ride.order === o); return here.length ? green(here.map((r) => `${o} ${r.header.ride.time} ${r.id}${r.header.ride.next ? ' + ' + r.header.ride.next : ''}${r.header.ride.needs ? ` (needs ${r.header.ride.needs.join(', ')})` : ''}`).join(' or ')) : dim(`${o} free`); }).join('   ')}`);
    }
    for (const r of content.rides) {
      const { scene, ride } = r.header;
      if (scene?.changeover) console.log('  ' + MONTHS[scene.months[0] - 1] + ' off ' + scene.changeover + ': ' + r.id);
      if (scene?.finale || ride.epilogue) console.log((scene?.finale ? '  Finale: ' : '  Cruise: ') + r.id);
      if (ride.off) console.log('  Off ' + r.id + ': ' + JSON.stringify(ride.off));
    }
    console.log(`\n${by('hail').length} street fares, ${by('scene').length} scenes at the hut\n\n${bold('Flags')}`);
    for (const { compiled: r, scan: s } of allScans()) for (const f of r.header.keeps) { const row = r.source.split(/\r?\n/).find((x) => new RegExp(`^\\s*VAR\\s+${f}\\b`).test(x)) ?? ''; console.log(`  ${bold(f)} from ${r.id}: starts ${s.vars.find((v) => v.name === f)?.value ?? '?'}${row.includes('//') ? `. ${row.split('//')[1].trim()}` : ''}`); }
    break;
  }
  default: console.log('npm run story -- check | play | walk | lines | script | people | sounds | places | year   [names]   See docs/WRITING.md');
}
