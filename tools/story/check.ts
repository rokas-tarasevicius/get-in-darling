/** Everything that can be wrong with a script, found before a player finds it. */
import type { Character } from '../../src/contracts';
import { PROPS, validAction, EMOTIONS, PLACE_KINDS, PLAIN_SPEAKERS, SERVICE_KNOTS, TRIGGER_KNOTS, WEATHERS, isReaction, parseGoal, parsePause, slug, speakingTime, type Problem, type ScriptKind } from '../../src/story/format';
import { InkRide, type Flag, type Step } from '../../src/story/ink';
import { stopsIn } from '../../src/story/script';
import type { Compiled } from './compile';
import { monthFor, randomAnswers, rng } from './random';
import { scan, type FoundLine, type Scan } from './scan';
import type { KnownPlaces } from './files';

/** The knots every way through must pass. */
const gatesOf = (kind: ScriptKind): readonly string[] => (kind === 'ride' ? ['arriving', 'kerb'] : kind === 'hail' ? ['kerb'] : []);
export const LIMITS = { words: 26, characters: 150, choice: 60, choices: 4 };
/** How fast the dashboard clock runs. */
const CLOCK = 4;
const SWEARS = /\b(fuck\w*|motherfuck\w*|shit\w*|bullshit|cunt\w*|wank\w*|twat\w*|prick\w*|bollocks|bastard\w*|arse\w*|piss\w*|cock|cocks|cocksuck\w*|dickhead\w*|dick|slag\w*|tits?|bitch\w*|bugger\w*|goddamn|jesus christ)\b/i;
export const swears = (s: string): boolean => SWEARS.test(s);
const TAGS = ['phone', 'radio', 'outside', 'hold', 'again', 'clean', 'spoken', ...EMOTIONS];
/** Names that already mean something in `content/drive.ink`. */
const takenIn = (prelude: string): Set<string> => new Set([...prelude.matchAll(/^EXTERNAL\s+([a-z_]+)/gm)].map((m) => m[1]));

const near = (word: string, all: string[]): string => {
  const d = (a: string, b: string): number => { const m = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]); for (let j = 1; j <= b.length; j++) m[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return m[a.length][b.length]; };
  const best = all.map((w) => [d(word, w), w] as const).sort((a, b) => a[0] - b[0])[0];
  return best && best[0] <= Math.max(2, word.length / 3) ? ` Did you mean ${best[1]}?` : '';
};
/** Ink's own messages, for people who have never met Ink. */
const PLAIN: [RegExp, string][] = [
  [/Choices nested in conditionals or sequences|Expected an '- else:' clause here/i, 'A question cannot sit inside { }. Give it a knot of its own and go there: { time_for(40): -> the_roof }'],
  [/shouldn't use a '~' here/i, 'A "~" row cannot go in a one-row { }. Open it out: "{ smooth():" on one row, the "~" on the next, "}" at the end'],
  [/Function call target not found|target not found: '([a-z_]+)'/i, 'Nothing goes by this name. Check the spelling against the tables in docs/WRITING.md'],
  [/Unresolved variable/i, 'No flag goes by this name. Add a "VAR name = false" row under the header, or put brackets after it if it is a question: late()'],
  [/Expected closing '\)'/i, 'Brackets at the start of an answer are not a stage direction. How it is said is a tag; a noise is ~ sound("...")'],
  [/Expected end of line/i, 'There is something extra at the end of this row. Notes to yourself start with //'],
  [/argument '\w+'.*already been used|name has already been used/i, 'This flag has the name of something the game uses in `content/drive.ink`: call it something else'],
  [/Apparent loose end|ran out of content|terminating with/i, 'The story stops dead here. Say where it goes next: "-> somewhere", "-> DONE" or "-> END"'],
];

export interface RideReport { id: string; title: string; problems: Problem[]; scan: Scan; walks: Walks | null }
export interface Walks { count: number; talk: { min: number; mean: number; max: number }; words: number; lines: { min: number; max: number }; heard: Set<string>; knots: Set<string>; errors: Map<string, { n: number; near: string }> }

/** Literal values a kept flag is ever given, over all rides, so walks can try each of them. */
/** Flags no script keeps: the game sets them. See `settle` in src/game/life.ts. */
const BY_THE_GAME: Record<string, Flag[]> = { cab_bought: ['cash', 'terms'] };
export function flagValues(all: { compiled: Compiled; scan: Scan }[]): Map<string, Flag[]> {
  const out = new Map<string, Flag[]>(Object.entries(BY_THE_GAME).map(([k, v]) => [k, [...v]])), kept = new Set(all.flatMap((a) => a.compiled.header.keeps));
  const literal = (v: string): Flag | undefined => (v === 'true' ? true : v === 'false' ? false : /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : /^"[^"]*"$/.test(v) ? v.slice(1, -1) : undefined);
  for (const a of all) for (const [name, value] of Object.entries(a.compiled.header.ride.off ?? {})) {
    const list = out.get(name) ?? []; if (!list.includes(value)) list.push(value); out.set(name, list);
  }
  for (const a of all) for (const s of [...a.scan.vars, ...a.scan.sets]) { const v = literal(s.value); if (kept.has(s.name) && v !== undefined) { const l = out.get(s.name) ?? []; if (!l.includes(v)) l.push(v); out.set(s.name, l); } }
  return out;
}

/** Reads the script through again and again without driving: every choice, every condition, every order. */
export function walk(c: Compiled, count: number, flags: Map<string, Flag[]>, seed = 1): Walks {
  const heard = new Set<string>(), knots = new Set<string>(), errors: Walks['errors'] = new Map(), script = c.script!;
  const talk = { min: Infinity, mean: 0, max: 0 }, lines = { min: Infinity, max: 0 }; let words = 0;
  /** `at` is some text from the row it is about, so the message can point there. */
  const fail = (t: string, at = ''): void => { const e = errors.get(t); if (e) e.n++; else errors.set(t, { n: 1, near: at }); };
  const spare = script.knots.filter(isReaction);
  for (let w = 0; w < count; w++) {
    const people = new Set(script.ride.passengers), r = rng(seed * 7919 + w), base = randomAnswers(r, monthFor(script, w)), said = new Map<string, number>(), out = new Set<string>();
    // Keep trying unusual hours, but give a night booking a fair chance of making
    // its deadline. A uniform clock almost always misses a short window after midnight.
    if (script.kind === 'ride' && w % 2 === 0) {
      const [h, m] = script.ride.time.split(':').map(Number);
      const minute = (h * 60 + m + Math.floor(r() * script.ride.minutes * CLOCK)) % 1440;
      base.clock = () => minute;
    }
    // Asked twice in a row, the drive gives the same answer: only time and road change it.
    const memory = new Map<string, unknown>(), steady = Object.fromEntries(Object.entries(base).map(([k, f]) => [k, (...a: unknown[]) => { const key = `${k} ${a.join()}`; if (!memory.has(key)) memory.set(key, (f as (...x: unknown[]) => unknown)(...a)); return memory.get(key); }])) as unknown as typeof base;
    const ink = new InkRide(script, { ...steady, aboard: (x) => people.has(slug(x)) }, (o) => { if (o.kind === 'gets_in') { people.add(slug(o.who)); out.delete(slug(o.who)); } if (o.kind === 'gets_out') { const x = slug(o.who); if (!people.delete(x)) fail(`${o.who} gets out, but was not in the cab`, `gets_out("${o.who}")`); out.add(x); } }, seed * 7919 + w);
    ink.setFlags(Object.fromEntries([...flags].filter(() => r() < 0.7).map(([k, v]) => [k, v[Math.floor(r() * v.length)]])));
    let time = 0, n = 0, spoke = 0;
    const run = (reaction: string | null): void => {
      for (let step = 0; ; step++) {
        if (step > 1500) return fail(`${reaction ? `"${reaction}"` : 'The story'} never ends: it goes round and round with no way out`, ink.knot && `=== ${ink.knot}`);
        if (r() < 0.25) memory.clear();
        // The drive butts in at any moment, so try every reaction in every kind of place.
        if (!reaction && step && spare.length && r() < 0.2 && ink.visits('kerb') < 1) { const k = spare[Math.floor(r() * spare.length)], keep = [time, n, spoke] as const; ink.butIn(k); knots.add(k); run(k); ink.carryOn(); [time, n, spoke] = keep; }
        let s: Step; const before = ink.knot;
        try { s = ink.next(); } catch (e) { const m = String((e as Error).message).split('\n')[0]; return fail(/ran out of content/.test(m) ? `The story stops dead${before ? ` in "${before}"` : ''}. Every set of answers comes back together with "-", and every knot ends by saying where to go next` : `Ink: ${m.slice(0, 200)}`, before && `=== ${before}`); }
        if (reaction && ink.knot && !isReaction(ink.knot)) return fail(`"${reaction}" goes off to "${ink.knot}": an interruption ends with "-> DONE" and the story carries on by itself`, `=== ${reaction}`);
        if (s.kind === 'line') {
          heard.add(s.line.id); n++; spoke += s.line.text.split(/\s+/).length; time += speakingTime(s.line.text, s.line.emotion);
          if (out.has(s.line.speaker) && !s.line.via) fail(`${s.line.speaker} is out of the cab but still talking in it: add #outside or #phone, or ask { aboard("${s.line.speaker}"): ... }`, s.line.text);
          const times = (said.get(s.line.id) ?? 0) + 1; if (!reaction) said.set(s.line.id, times);
          if (!reaction && times === 2 && !s.again && s.line.text.split(/\s+/).length > 3) fail(`"${s.line.text.slice(0, 60)}" can come up twice in one ride, and the second time it is skipped. If you mean it, tag it #again`, s.line.text);
        } else if (s.kind === 'choices') {
          const quiet = s.choices.find((x) => x.silence), spoken = s.choices.filter((x) => !x.silence);
          if (quiet?.call || spoken.filter((x) => x.call).length > 1) fail('Mark just the right spoken answer with #call', spoken[0]?.text);
          if (!quiet) return fail(`No silent answer here: add "* ..." (what happens when the driver says nothing)`, spoken[0]?.text);
          if (spoken.length > LIMITS.choices) fail(`${spoken.length} answers at once: ${LIMITS.choices} is the most a player can read while driving`, spoken[0].text);
          ink.choose(s.choices[Math.floor(r() * s.choices.length)].index);
        } else if (s.kind === 'end') break;
      }
      if (reaction) return;
      for (const g of gatesOf(script.kind)) if (ink.visits(g) < 1) { const last = script.knots.filter((k) => !isReaction(k) && ink.visits(k) > 0).at(-1); fail(`One way through never reaches "=== ${g} ==="${last ? `: it stops after "${last}"` : ''}`, last ? `=== ${last}` : ''); }
    };
    run(null);
    for (const k of script.knots) if (ink.visits(k) > 0) knots.add(k);
    words += spoke / count; talk.min = Math.min(talk.min, time); talk.max = Math.max(talk.max, time); talk.mean += time / count; lines.min = Math.min(lines.min, n); lines.max = Math.max(lines.max, n);
  }
  return { count, talk, words, lines, heard, knots, errors };
}

/** Metres by road, when the map knows both ends. */
export type Roads = ((places: string[]) => number | null) | null;
export interface Around { roads?: Roads; characters: Record<string, Character>; places: KnownPlaces; flags: Map<string, Flag[]>; /** Which rides keep each flag. */ kept: Map<string, string[]>; prelude: string }

export function checkRide(c: Compiled & { source: string }, a: Around, walks = 400): RideReport {
  const rows = c.source.split(/\r?\n/), problems: Problem[] = [], { header } = c, { ride, cast } = header, title = ride.title || c.id, { characters, places, flags, kept } = a;
  const bad = (line: number, text: string, level: Problem['level'] = 'error'): void => { if (!problems.some((p) => p.line === line && p.text === text)) problems.push({ level, line, text }); };
  const many = new Map<string, number>(); for (const p of c.problems) { const t = PLAIN.find(([re]) => re.test(p.text))?.[1]; if (t) many.set(t, (many.get(t) ?? 0) + 1); }
  for (const p of c.problems) { const t = p.text.startsWith('Ink:') ? PLAIN.find(([re]) => re.test(p.text))?.[1] : undefined, n = t ? many.get(t)! : 0; if (n > 1) { if (n < 1000) bad(p.line, `${t}  [and ${n - 1} more like it]`, p.level); many.set(t!, 1000); continue; } bad(p.line, p.text.startsWith('Ink:') ? PLAIN.find(([re]) => re.test(p.text))?.[1] ?? p.text : p.text, p.level); }
  const s = scan(c.id, c.source, cast, header.length), rowOf = (re: RegExp): number => Math.max(1, rows.findIndex((r) => re.test(r)) + 1), rowWith = (text: string): number => (text ? Math.max(1, rows.findIndex((r) => r.includes(text)) + 1) : 1);
  const taken = takenIn(a.prelude);

  // People
  const known = [...Object.keys(characters), ...PLAIN_SPEAKERS], strangers = new Map<string, FoundLine[]>();
  for (const p of ride.passengers) if (!characters[p]) bad(rowOf(/^#\s*passengers/i), `${p} has no file: add content/characters/${p}.json.${near(p, Object.keys(characters))}`);
  for (const l of s.lines) {
    if (!known.includes(l.line.speaker)) strangers.set(l.line.speaker, [...(strangers.get(l.line.speaker) ?? []), l]);
    if (l.line.speaker === 'you') bad(l.row, 'The driver only speaks through answers: write it as "* what they say"');
    for (const t of l.tags.unknown) bad(l.row, `"#${t}" is not a tag.${near(t.toLowerCase(), TAGS) || (/^[^a-z]/i.test(t) ? ' To say a # out loud, put a backslash in front of it' : '')}`);
    if (l.tags.moods > 2) bad(l.row, 'Three ways of saying one line: two is the most. The first is the face, the second colours it');
    const words = l.line.text.split(/\s+/).length;
    if (words > LIMITS.words || l.line.text.length > LIMITS.characters) bad(l.row, `Too long to say in one go (${words} words, limit ${LIMITS.words}): split it into two lines`);
    else if (words > 19) bad(l.row, `Long line (${words} words): hard to read while driving`, 'warn');
    if (l.built) bad(l.row, 'This line is put together from pieces, so it cannot be recorded: write each version out as a whole line');
    if (/^\s*[([]/.test(l.line.text) || /\([a-z][a-z ]{2,24}\)\s*$/i.test(l.line.text)) bad(l.row, 'Stage directions in brackets get read out. How a line is said is a tag; a noise is ~ sound("...")');
    if (/\/$/.test(l.line.text)) bad(l.row, 'Two slashes start a note, so the rest of this line is not said', 'warn');
    if (swears(l.line.text) && !l.line.clean) bad(l.row, 'Swearing with no "#clean ..." version: it is bleeped for people who turn swearing off', 'warn');
    if (l.line.clean && swears(l.line.clean)) bad(l.row, 'The clean version still swears');
    if (l.line.clean && /^[A-Z][\w .]*:\s/.test(l.line.clean)) bad(l.row, 'The clean version is only the words, with no name in front');
  }
  for (const [who, all] of strangers) bad(all[0].row, `Nobody is called "${who}" (speaks ${all.length} time${all.length > 1 ? 's' : ''}).${near(who, known) || ` Add content/characters/${who}.json, or "# cast: Name = id" at the top`}`);
  for (const b of s.bare) bad(b.row, `Who says this? Start with a name, like "Crystal: ${b.text.slice(0, 40)}"`);
  // Answers
  for (const ch of s.choices) {
    if (ch.text.length > LIMITS.choice) bad(ch.row, `Answer too long to read at the wheel (${ch.text.length} characters, limit ${LIMITS.choice})`);
    if (/^\s*[A-Z][\w .]*:\s/.test(ch.text)) bad(ch.row, 'An answer is what the driver says: no name in front');
    if (/[{}|]/.test(ch.text)) bad(ch.row, 'An answer is plain words: write each version as an answer of its own, with a condition in front: * { late() } Sorry, love.');
    if (/^\s*[*+][*+\s]*\[\s*(\.{3,}|…)\s*\]/.test(rows[ch.row - 1])) bad(ch.row, 'Saying nothing is written without brackets: * ...');
    const label = /^\s*[*+][*+\s]*\(([^)]*)\)/.exec(rows[ch.row - 1]); if (label && !new RegExp(`(->|\\{|not)\\s*${label[1]}\\b`).test(c.source)) bad(ch.row, `"(${label[1]})" is taken as a name for this answer and never shown. If you meant something the driver does, use square brackets: * [Lock the doors.]`, 'warn');
  }
  // Knots and names
  const names = c.knots.map((k) => k.name), allowed = Object.keys(TRIGGER_KNOTS);
  for (const g of gatesOf(header.kind)) if (!names.includes(g)) bad(1, `Every ${header.kind === 'ride' ? 'ride' : 'street fare'} needs "=== ${g} ===": ${g === 'arriving' ? 'the last stretch of road' : 'the cab has stopped'}`);
  for (const k of c.knots) {
    if (taken.has(k.name)) bad(k.line, `"${k.name}" is already the name of a question or an order: call this knot something else`);
    if (/[A-Z]/.test(k.name)) bad(k.line, `Knots are lower_case: "${k.name.toLowerCase()}"`, 'warn');
    const m = allowed.includes(k.name) ? null : /^on_(near|street|progress)_(.+)$/.exec(k.name), id = m?.[2].replace(/_/g, '-') ?? '';
    if (k.name.startsWith('on_') && !allowed.includes(k.name) && !m) bad(k.line, `The drive never calls "${k.name}".${near(k.name, allowed) || ` It knows ${allowed.join(', ')}, on_near_<place>, on_street_<name> and on_progress_<percent>`}`);
    if (m?.[1] === 'near' && places && !places.ids.has(id)) bad(k.line, `No place called "${id}" on the map.${near(id, [...places.ids])}`);
    if (m?.[1] === 'street' && places && !places.streets.has(id)) bad(k.line, `No street called "${id.replace(/-/g, ' ')}" on the map.${near(id, [...places.streets])}`);
    if (m?.[1] === 'progress' && !(Number(m[2]) >= 10 && Number(m[2]) <= 95 && Number(m[2]) % 5 === 0)) bad(k.line, 'on_progress_ goes from 10 to 95 in fives');
    if (isReaction(k.name) && header.kind === 'scene') bad(k.line, `Nothing butts in on a scene at the hut: "${k.name}" will never be heard`, 'warn');
  }
  for (const v of s.vars) if (taken.has(v.name)) bad(v.row, `"${v.name}" is already the name of a question or an order: call this flag something else`);
  if (header.kind === 'ride' && !names.includes('resume') && names.some((n) => ['on_bump', 'on_hard_brake', 'on_near_miss', 'on_crash', 'on_hard_corner'].includes(n))) bad(1, 'No "=== resume ===": after a sudden interruption the story will just carry on. A couple of ways to say "anyway, as I was saying" sound better', 'warn');
  // Places and silences
  const place = (p: string, row: number): void => { if (p && places && !places.ids.has(p)) bad(row, `No place called "${p}" on the map.${near(p, [...places.ids])}`); };
  for (const [key, list] of [['to', header.hail?.to], ['from', header.hail?.from]] as const) for (const p of list ?? []) if (!(PLACE_KINDS as readonly string[]).includes(p) && places && !places.ids.has(p)) bad(rowOf(new RegExp(`^#\\s*${key}`, 'i')), `"${p}" is not a kind of place (${PLACE_KINDS.join(', ')}), and there is no place or street called that.${near(p, [...PLACE_KINDS, ...places.ids])}`);
  place(ride.pickup, rowOf(/^#\s*pickup/i)); place(ride.dropoff, rowOf(/^#\s*dropoff/i)); for (const v of ride.via ?? []) place(v, rowOf(/^#\s*via/i));
  for (const g of ride.goals) if (g.kind === 'scenic') place(g.via, rowOf(/^#\s*goal:\s*scenic/i));
  if (/\d|\b(second|minute|hour|mile)s?\b/i.test(ride.satnav ?? '')) bad(rowOf(/^#\s*satnav/i), 'The receipt prints the minutes just above this, so the sat-nav\'s last word has no figure in it');
  if (ride.pickup && ride.pickup === ride.dropoff && !ride.via?.length) bad(rowOf(/^#\s*dropoff/i), 'They get out where they got in');
  const sent = s.calls.filter((x) => x.name === 'reroute').map((x) => x.args[0]);
  rows.forEach((raw, i) => {
    if (i < header.length) return;
    const t = raw.replace(/\/\/.*$/, '').replace(/#.*$/, '').replace(/^\s*[-*+]\s*/, '').replace(/^\s*[A-Z][\w .'-]*:\s+(?=\.{3}|…)/, '').trim();
    if (/“|”/.test(raw) && /^\s*~/.test(raw)) bad(i + 1, 'Curly quotes: type straight ones in "~" rows');
    if (!/^(\.{3,}|…)/.test(t)) return;
    const p = parsePause(t);
    if (!p) { bad(i + 1, `Cannot read this silence: "${t}". Use "...", "... 20", "... near <place>", "... at <place>", "... 60%", "... stopped", "... pull over" or "... moving"`); return; }
    if ('street' in p.until && places && !places.streets.has(p.until.street)) bad(i + 1, 'No street called ' + p.until.street + ' on the map');
    if ('place' in p.until) place(p.until.place, i + 1);
    if (p.until.kind === 'at' && !(ride.via ?? []).includes(p.until.place) && !sent.includes(p.until.place)) bad(i + 1, `Nobody has told the driver to stop at ${p.until.place}: add it to "# via:", or send them there first with ~ reroute("${p.until.place}")`);
    if (header.kind === 'scene' && p.until.kind !== 'seconds') bad(i + 1, 'There is no road at the hut: only "..." and "... 5" work here');
  });
  // Questions and orders
  for (const call of s.calls) {
    const [x = '', y = ''] = call.args;
    if (['near', 'been_past', 'reroute'].includes(call.name) && x && x !== 'here') place(x, call.row);
    if (call.name === 'on_road' && places && !places.streets.has(slug(x))) bad(call.row, `No street called "${x}" on the map.${near(slug(x), [...places.streets])}`);
    if (['gets_in', 'gets_out', 'aboard', 'looks'].includes(call.name) && !characters[cast[slug(x)] ?? slug(x)]) bad(call.row, `Nobody is called "${x}".${near(x, Object.keys(characters))}`);
    if (call.name === 'change_weather' && !(WEATHERS as readonly string[]).includes(x)) bad(call.row, `Weather is one of ${WEATHERS.join(', ')}`);
    if (call.name === 'props') for (const p of x.split(',').map((v) => v.trim()).filter(Boolean)) if (!(PROPS as readonly string[]).includes(p)) bad(call.row, 'Choose from ' + PROPS.join(', '));
    if (['did', 'times'].includes(call.name) && !validAction(x)) bad(call.row, 'Unknown action ' + x);
    if (call.name === 'where_to' && !['home', 'drive', 'again', 'silence'].includes(x)) bad(call.row, 'Choose home, drive, again or silence');
    if (call.name === 'goal') { const g = parseGoal(call.args.join(', ')); if (typeof g === 'string') bad(call.row, `In ~ goal("..."), ${g}`); }
    if (call.name === 'tip' && !y) bad(call.row, 'Say why, the player sees it: ~ tip(5, "kept your mouth shut")');
  }
  // The clock
  for (const g of ride.goals) if (g.kind === 'arrive-by' && header.kind === 'ride' && g.minutes < ride.minutes * CLOCK * 0.8) bad(rowOf(/^#\s*goal:\s*arrive-by/i), `The dashboard clock runs ${CLOCK} times as fast as real life, so a ${ride.minutes}-minute drive takes ${ride.minutes * CLOCK} minutes of their evening. ${g.minutes} cannot be done`, 'warn');
  // Flags
  for (const [name, value] of Object.entries(ride.off ?? {})) {
    const variable = s.vars.find((v) => v.name === name);
    if (variable) {
      const type = /^"/.test(variable.value) ? 'string' : /^(true|false)$/.test(variable.value) ? 'boolean' : 'number';
      if (typeof value !== type) bad(variable.row, 'The off value and VAR for ' + name + ' must have the same type');
    }
  }
  if (ride.off && header.hail && (header.hail.when.shift.length !== 1 || header.hail.when.months.length !== 1)) bad(1, 'An off value needs one month and one shift in # when');
  if (ride.off && header.scene && (!header.scene.half || header.scene.months.length !== 1)) bad(1, 'An off value needs one month and one shift');
  for (const f of header.keeps) if (!s.vars.some((v) => v.name === f)) bad(rowOf(/^#\s*keeps/i), `"${f}" is kept but never made: add "VAR ${f} = false" under the header`);
  for (const v of s.vars) if (kept.has(v.name) && !header.keeps.includes(v.name) && s.sets.some((x) => x.name === v.name)) bad(v.row, `"${v.name}" is a flag from ${kept.get(v.name)!.join(', ')}. This ride changes it, so add it to "# keeps:", or use another name`);
  for (const f of ride.needs ?? []) if (!kept.has(f.replace('!', ''))) bad(rowOf(/^#\s*needs/i), `Needs "${f}", but no ride keeps that flag`, 'warn');
  if (!c.script) return { id: c.id, title, problems, scan: s, walks: null };

  // Read it through
  const w = walk(c, walks, flags);
  for (const [text, e] of w.errors) bad(rowWith(e.near), `${text}  [${e.n} of ${walks} read-throughs]`);
  for (const k of c.knots) if (!w.knots.has(k.name)) bad(k.line, `Nothing ever leads to "${k.name}"`, isReaction(k.name) ? 'warn' : 'error');
  const listed = new Set(s.lines.map((l) => l.line.id)), first = new Map<string, number>();
  for (const l of s.lines) { if (!w.heard.has(l.line.id) && !l.built && !strangers.has(l.line.speaker)) bad(l.row, `Never said in ${walks} read-throughs: "${l.line.text.slice(0, 50)}"`, 'warn'); const at = first.get(l.line.id); if (at && at !== l.row && l.line.text.split(/\s+/).length > 5) bad(l.row, `Same words as line ${at}: say it differently`, 'warn'); else first.set(l.line.id, l.row); }
  for (const id of w.heard) if (!listed.has(id)) bad(1, `A line is said that cannot be found in the file (${id}): keep each spoken line whole, on its own row`);
  if (header.kind !== 'ride') return { id: c.id, title, problems, scan: s, walks: w };
  // Sent somewhere else on the way: that is where the drive ends.
  const end = sent.filter((p) => p !== 'here' && !stopsIn(c.script!).includes(p)).at(-1) ?? ride.dropoff, metres = a.roads?.([ride.pickup, ...(ride.via ?? []), end]) ?? null, real = metres === null ? 0 : metres / 5.4 / 60; // 12 mph, which is a good night in London
  if (metres !== null && real > ride.minutes * 1.25) bad(rowOf(/^#\s*minutes/i), `${(metres / 1000).toFixed(1)} km by road takes about ${Math.round(real)} minutes, not ${ride.minutes}: move the places closer together, or write for the longer drive`, 'warn');
  const target = ride.minutes * 60;
  if (w.talk.mean > target * 0.8) bad(1, `About ${Math.round(w.talk.mean)}s of talk (${Math.round(w.words)} words) in a ${ride.minutes}-minute drive leaves no room to breathe: cut some, or raise "minutes"`, 'warn');
  if (w.talk.mean < target * 0.25 && !names.includes('lull')) bad(1, `Only about ${Math.round(w.talk.mean)}s of talk in a ${ride.minutes}-minute drive: fine if you mean it, otherwise add a "=== lull ===" with spare small talk`, 'warn');
  return { id: c.id, title, problems, scan: s, walks: w };
}
/** Two rides that would turn up in the same slot on the same night. */
export function clashes(all: Compiled[]): { id: string; text: string }[] {
  const out: { id: string; text: string }[] = [], linked = new Set(all.map((c) => c.header.ride.next));
  const rides = all.filter((c) => c.header.kind === 'ride' && c.header.ok && !linked.has(c.id) && !c.header.ride.epilogue);
  const changes = new Set<string>();
  for (const c of all) {
    const r = c.header.ride, h = c.header.scene;
    if (r.next) {
      const n = all.find((x) => x.id === r.next && x.header.kind === 'ride')?.header.ride;
      if (!n || n.next || n.month !== r.month || n.order !== r.order || n.pickup !== r.dropoff || n.epilogue) out.push({ id: c.id, text: 'Give # next the second file, in this month and slot, starting at this dropoff' });
    }
    if (h?.changeover || h?.finale || r.epilogue) {
      const key = h?.changeover ? h.months.join() + h.changeover : h?.finale ? 'finale' : 'epilogue';
      if (changes.has(key)) out.push({ id: c.id, text: 'Two bookings for ' + key });
      changes.add(key);
    }
  }
  const apart = (x: string[], y: string[]): boolean => x.some((n) => y.includes(n.startsWith('!') ? n.slice(1) : `!${n}`));
  rides.forEach((p, i) => rides.slice(i + 1).forEach((q) => { const a = p.header.ride, b = q.header.ride; if (a.month === b.month && (a.both || b.both || a.shift === b.shift) && a.order === b.order && (a.needs?.length ?? 0) === (b.needs?.length ?? 0) && !apart(a.needs ?? [], b.needs ?? [])) out.push({ id: q.id, text: `Wants the same slot as ${p.id}: month ${a.month}, ${a.shift}, order ${a.order}. Move one, or give them "needs" that cannot both be true` }); }));
  return out;
}
export const spareKnots = SERVICE_KNOTS;
