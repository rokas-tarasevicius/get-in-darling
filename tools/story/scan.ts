/** Finds every line a ride could ever say by reading its source, so it can be checked and voiced without playing it. */
import { isReaction, parseTags, splitSpeaker, toLine, type Cast, type LineTags } from '../../src/story/format';
import type { Line } from '../../src/contracts';

export interface FoundLine { row: number; knot: string; line: Line; tags: LineTags; /** The words are put together from pieces while playing, so no recording can match. */ built: boolean }
export interface FoundChoice { row: number; knot: string; text: string; silence: boolean }
export interface Scan { lines: FoundLine[]; choices: FoundChoice[]; bare: { row: number; text: string }[]; calls: { row: number; name: string; args: string[] }[]; vars: { row: number; name: string; value: string }[]; sets: { row: number; name: string; value: string }[] }

/** "\\#" is a plain "#": hidden while the row is taken apart, put back at the end. */
const hide = (s: string): string => s.replace(/\\(.)/g, (_, c: string) => String.fromCharCode(0xe000 + c.charCodeAt(0)));
const show = (s: string): string => s.replace(/[\ue000-\ue0ff]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xe000));
/** Splits on a character that is not inside {}, () or quotes. */
function split(s: string, ch: string, max = Infinity): string[] {
  const out: string[] = []; let depth = 0, quote = false, from = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (depth && c === '"') quote = !quote;
    if (quote) continue;
    if (c === '{' || c === '(') depth++; else if (c === '}' || c === ')') depth = Math.max(0, depth - 1);
    else if (c === ch && !depth && out.length < max - 1) { out.push(s.slice(from, i)); from = i + 1; }
  }
  out.push(s.slice(from));
  return out;
}
const looksLikeSpeaker = (s: string): boolean => /^\s*[A-Z][A-Za-z0-9'’. -]{0,28}$/.test(s);
/** `cond: rest` → rest, unless what comes before the colon is a speaker. */
function afterCondition(s: string): { cond: string | null; rest: string } {
  const parts = split(s, ':', 2);
  return parts.length === 2 && !looksLikeSpeaker(parts[0]) && /^[\s\w()!=<>&|"'.,+*/%-]+$/.test(parts[0]) ? { cond: parts[0].trim(), rest: parts[1] } : { cond: null, rest: s };
}
/** All the texts a piece of source could turn into. `built` marks ones with a printed value in them. */
function expand(s: string): { text: string; built: boolean }[] {
  const open = s.indexOf('{');
  if (open < 0) return [{ text: s, built: false }];
  let depth = 0, close = -1;
  for (let i = open; i < s.length; i++) { if (s[i] === '{') depth++; else if (s[i] === '}' && !--depth) { close = i; break; } }
  if (close < 0) return [{ text: s.slice(0, open), built: false }];
  const before = s.slice(0, open), inner = s.slice(open + 1, close), after = expand(s.slice(close + 1));
  const { cond, rest } = afterCondition(inner), alts = split(rest.replace(/^\s*[&!~]\s*/, ''), '|');
  const middle: { text: string; built: boolean }[] = cond === null && alts.length === 1 ? [{ text: '\u0000', built: true }] : [...alts.flatMap(expand), ...(cond !== null && alts.length === 1 ? [{ text: '', built: false }] : [])];
  const whole = !before.trim() && after.every((a) => !a.text.trim() || a.text.trim().startsWith('#'));
  return middle.flatMap((m) => after.map((a) => ({ text: before + m.text + a.text, built: m.built || a.built || (!whole && middle.length > 1 && middle.some((x) => x.text.trim())) })));
}

export function scan(ride: string, source: string, cast: Cast, from = 0): Scan {
  const out: Scan = { lines: [], choices: [], bare: [], calls: [], vars: [], sets: [] };
  let knot = '', comment = false;
  source.split(/\r?\n/).forEach((raw, i) => {
    const row = i + 1;
    let s = raw;
    if (comment) { const end = s.indexOf('*/'); if (end < 0) return; s = s.slice(end + 2); comment = false; }
    s = s.replace(/\/\*.*?\*\//g, '');
    const begin = s.indexOf('/*'); if (begin >= 0) { s = s.slice(0, begin); comment = true; }
    s = s.replace(/\/\/.*$/, '').trim();
    if (!s || row <= from) return;
    s = hide(s);
    for (const m of s.matchAll(/\b([a-z_]+)\(((?:"[^"]*"|[^()"])*)\)/g)) out.calls.push({ row, name: m[1], args: m[2].split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((a) => a.trim().replace(/^"|"$/g, '')).filter(Boolean) });
    const k = /^={1,}\s*(function\s+)?([A-Za-z0-9_]+)/.exec(s);
    if (k) { if (s.startsWith('==')) knot = k[2]; return; }
    const v = /^(VAR|CONST)\s+([A-Za-z0-9_]+)\s*=\s*(.+)$/.exec(s);
    if (v) { if (v[1] === 'VAR') out.vars.push({ row, name: v[2], value: v[3].trim() }); return; }
    if (/^(LIST|EXTERNAL|INCLUDE|TODO:)/.test(s)) return;
    if (s.startsWith('~')) { const set = /^~\s*([A-Za-z0-9_]+)\s*=\s*(.+)$/.exec(s); if (set) out.sets.push({ row, name: set[1], value: set[2].trim() }); return; }
    let choice = false;
    const bullet = /^([*+]\s*)+/.exec(s);
    if (bullet) { choice = true; s = s.slice(bullet[0].length); }
    else while (/^-(?!>)/.test(s)) s = s.slice(1).trimStart();
    s = s.replace(/^\([A-Za-z0-9_]+\)\s*/, '');
    if (s.startsWith('~')) { const set = /^~\s*([A-Za-z0-9_]+)\s*=\s*(.+)$/.exec(s); if (set) out.sets.push({ row, name: set[1], value: set[2].trim() }); return; }
    if (choice) {
      for (let m; (m = /^\{[^{}]*\}\s*/.exec(s)); ) s = s.slice(m[0].length);
      s = s.replace(/->.*$/, '');
      const [body, ...tags] = split(s, '#'), b = /^([^[]*)\[([^\]]*)\](.*)$/s.exec(body), text = show((b ? b[1] + b[2] : body).trim());
      if (text) out.choices.push({ row, knot, text, silence: /^(\.{3,}|…)$/.test(text) });
      if (!b || !b[3].trim()) return;
      s = [b[3], ...tags].join('#');
    }
    s = s.replace(/^\{\s*(once|shuffle|cycle|stopping|shuffle once|shuffle stopping|shuffle cycle)?\s*:?\s*$/, '').replace(/^\}\s*/, '').trim();
    // An unclosed brace opens a block: "{ late():" or "{ late(): Crystal: We're late."
    if (s.startsWith('{') && (s.match(/\{/g)?.length ?? 0) > (s.match(/\}/g)?.length ?? 0)) s = afterCondition(s.slice(1)).rest;
    s = afterCondition(s).rest.replace(/\s*(->|<-).*$/, '').trim();
    if (!s || /^else\s*:?$/.test(s)) return;
    for (const { text, built } of expand(s)) {
      const [body, ...tags] = split(text, '#').map(show), words = body.trim();
      if (!words || words === '\u0000' || words === '}' || /^(\.{3,}|…)/.test(words)) continue;
      const said = splitSpeaker(words);
      if (!said) { out.bare.push({ row, text: words.replace(/\u0000/g, '{…}') }); continue; }
      if (/^(\.{3,}|…)/.test(said.words)) continue;
      const t = parseTags(tags);
      out.lines.push({ row, knot, line: toLine(ride, said.prefix, said.words.replace(/\u0000/g, '{…}'), t, cast), tags: t, built });
    }
  });
  return out;
}
export const reactionLines = (s: Scan): FoundLine[] => s.lines.filter((l) => isReaction(l.knot));
