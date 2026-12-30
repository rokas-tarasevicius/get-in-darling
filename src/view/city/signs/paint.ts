/** Paints sign lettering as white ink on a black canvas. The shader gives it colour, light and dirt. */
import { F, FONTS, type SignStyle } from './style.ts';

export interface SignJob {
  text: string;
  /** Small second line. For a 'plate': the postcode, a line break, then the borough line. */ sub?: string;
  /** Index into FONTS. */ font: number;
  caps: SignStyle['caps'];
  /** Extra letter spacing, em. */ tracking: number;
  kind: 'fascia' | 'blade' | 'plate' | 'number' | 'neon';
  /** The box fits the letters, with no board round them. */ tight?: boolean;
  /** Measured off a photograph: the ink fills the box, but for `AIR` all round. Lines are split by '\n'. */ fill?: boolean;
  x: number; y: number; w: number; h: number;
}
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Letters are never squeezed past this, and never stretched. */
export const CONDENSE = 0.88;
/** Grey level of the postcode and borough line on a street-name plate. */
export const PLATE_RED = 0.6;

// ---------------------------------------------------------------- layout, free of the browser

/** Ink extents of a string at 1 px font size; ascent is up, descent is down, both from the baseline. */
export interface Extent { advance: number; left: number; right: number; ascent: number; descent: number }
export type Measure = (text: string, font: number) => Extent;
/** One run of text. x is the left edge of the ink, y the baseline; both turn about (x, y) when `turn` is set. */
export interface Placed { text: string; font: number; size: number; x: number; y: number; condense: number; tracking: number; grey: number; turn?: boolean }

interface Box { x: number; y: number; w: number; h: number }
interface Line { text: string; font: number; size: number; tracking: number; condense: number; /** ink width, px */ width: number; ascent: number; descent: number }

const glyphs = (text: string): number => Math.max(1, [...text].length);
const widthAt = (m: Extent, n: number, size: number, tracking: number): number => (m.left + m.right + tracking * (n - 1)) * size;

/** Biggest line that keeps its capitals under `cap`, its ink under `ink` and its width under `wide`. Gives up spacing first, then width, then size. */
function fitLine(text: string, font: number, tracking: number, cap: number, ink: number, wide: number, measure: Measure): Line {
  const m = measure(text, font);
  const n = glyphs(text);
  const size = Math.min(cap / Math.max(0.2, m.ascent), ink / Math.max(0.2, m.ascent + Math.max(0, m.descent)));
  const line = (s: number, t: number, c: number): Line => ({ text, font, size: s, tracking: t, condense: c, width: widthAt(m, n, s, t) * c, ascent: m.ascent * s, descent: Math.max(0, m.descent) * s });
  if (widthAt(m, n, size, tracking) <= wide) return line(size, tracking, 1);
  const bare = widthAt(m, n, size, 0);
  if (tracking > 0 && bare <= wide) return line(size, n > 1 ? (wide / size - m.left - m.right) / (n - 1) : 0, 1);
  const squeezed = Math.max(CONDENSE, Math.min(1, wide / bare));
  if (bare * squeezed <= wide + 1e-6) return line(size, 0, squeezed);
  return line(wide / widthAt(m, n, 1, 0) / CONDENSE, 0, CONDENSE);
}

/** Every way to break the words over `count` lines, best balanced first. */
function split(text: string, count: number, font: number, measure: Measure): string[] | null {
  const words = text.split(' ');
  if (words.length < count) return null;
  let best: string[] | null = null;
  let score = Infinity;
  const go = (from: number, left: number, lines: string[]) => {
    if (left === 1) {
      const all = [...lines, words.slice(from).join(' ')];
      // An ampersand reads better at the start of a line than hanging off the end of one.
      const cost = Math.max(...all.map((l) => measure(l, font).advance)) + all.filter((l) => /(^|\s)(&|and|of|the)$/i.test(l)).length * 0.8;
      if (cost < score) { score = cost; best = all; }
      return;
    }
    for (let to = from + 1; to <= words.length - left + 1; to++) go(to, left - 1, [...lines, words.slice(from, to).join(' ')]);
  };
  go(0, count, []);
  return best;
}

export function applyCaps(text: string, caps: SignStyle['caps']): string {
  const t = text.trim().replace(/\s+/g, ' ').replace(/(\w)'/g, '$1’');
  if (caps === 'upper') return t.toLocaleUpperCase('en-GB');
  if (caps === 'lower') return t.toLocaleLowerCase('en-GB');
  // Names that already have small letters know their own case ('McCoy’s'). Only shouted ones need calming.
  return /\p{Ll}/u.test(t) ? t : t.toLocaleLowerCase('en-GB').replace(/(^|[\s&\-.(/])(\p{Ll})/gu, (_, a: string, b: string) => a + b.toLocaleUpperCase('en-GB'));
}
/** Map names carry baggage ('Wok In (Chinatown) - Takeaway'). A signwriter would drop it. */
function tidy(text: string): string {
  const t = text.trim().replace(/\s+/g, ' ');
  if (t.length <= 26) return t;
  const short = t.replace(/\s*\([^)]*\)/g, '').split(/\s+[-–—|/:]\s+/)[0]!.trim();
  return short.length >= 3 ? short : t;
}

/** Second lines are set in a plain face under a showy one. */
const SUB_FACE: Record<number, number> = {
  [F.roman]: F.roman, [F.garamond]: F.garamond, [F.didone]: F.geometric, [F.grotesque]: F.humanist, [F.geometric]: F.geometric, [F.gothic]: F.gothic, [F.humanist]: F.humanist, [F.victorian]: F.roman,
  [F.brush]: F.humanist, [F.monoline]: F.geometric, [F.deco]: F.geometric, [F.slab]: F.humanist, [F.typewriter]: F.typewriter, [F.handdrawn]: F.humanist, [F.nameplate]: F.nameplate,
};
const SPACED: ReadonlySet<number> = new Set([F.roman, F.garamond, F.didone, F.geometric, F.humanist]);

function fitLines(lines: string[], font: number, tracking: number, cap: number, ink: number, wide: number, measure: Measure): Line[] {
  const all = lines.map((l) => fitLine(l, font, tracking, cap, ink, wide, measure));
  // Lines of one name share one size; the longest decides.
  const size = Math.min(...all.map((l) => l.size));
  const loose = Math.min(...all.map((l) => l.tracking));
  const condense = Math.min(...all.map((l) => l.condense));
  return all.map((l) => {
    const m = measure(l.text, font);
    return { ...l, size, tracking: loose, condense, width: widthAt(m, glyphs(l.text), size, loose) * condense, ascent: m.ascent * size, descent: Math.max(0, m.descent) * size };
  });
}
const put = (l: Line, x: number, y: number, grey = 1): Placed => ({ text: l.text, font: l.font, size: l.size, x, y, condense: l.condense, tracking: l.tracking, grey });

/** Stacks lines, optically centred: by capital height, letting tails of letters hang into the gap below. */
function stack(lines: { line: Line; gap: number }[], box: Box): Placed[] {
  const last = lines[lines.length - 1]!.line;
  const tail = Math.min(last.descent, last.ascent * 0.35);
  const height = lines.reduce((sum, { line, gap }, i) => sum + line.ascent + (i ? gap : 0), 0) + tail * 0.6;
  let y = box.y + (box.h - height) / 2;
  return lines.map(({ line, gap }, i) => {
    y += (i ? gap : 0) + line.ascent;
    return put(line, box.x + (box.w - line.width) / 2, y);
  });
}

function fascia(job: SignJob, measure: Measure, neon: boolean): Placed[] {
  const text = applyCaps(tidy(job.text), job.caps);
  const tight = !!job.tight, big = tight ? 1.44 : 1; // a tight box is nearly all letter
  const sideways = tight ? job.h * 0.12 : Math.max(job.w * (neon ? 0.07 : 0.045), Math.min(job.h * 0.45, job.w * 0.09));
  const box: Box = { x: job.x + sideways, y: job.y + job.h * (tight ? 0.04 : 0.1), w: job.w - sideways * 2, h: job.h * (tight ? 0.92 : 0.8) };
  const sub = job.sub?.trim();
  const upper = job.caps === 'upper';
  const single = fitLine(text, job.font, job.tracking, job.h * (upper ? 0.5 : 0.56) * big, Math.min(0.92, (upper ? 0.62 : 0.74) * big) * job.h, box.w, measure);

  if (sub && !neon) {
    const face = SUB_FACE[job.font] ?? F.humanist;
    const small = (t: string, wide: number, cap: number) => fitLine(t.toLocaleUpperCase('en-GB'), face, 0.12, cap, cap * 1.5, wide, measure);
    // A short name on a long board leaves room for the trade on both sides of it, as off-licences like it.
    const side = (box.w - single.width) / 2 - job.h * 0.7;
    if (job.w > job.h * 6 && side > job.h * 1.1) {
      const parts = sub.split(' · ');
      const half = Math.ceil(parts.length / 2);
      const [left, right] = parts.length > 1 ? [parts.slice(0, half), parts.slice(half)] : [[sub], [sub]];
      const l = small(left.join(' · '), side, job.h * 0.19);
      const r = small(right.join(' · '), side, job.h * 0.19);
      if (Math.min(l.ascent, r.ascent) > job.h * 0.11) {
        const [name] = stack([{ line: single, gap: 0 }], job);
        const mid = name!.y - single.ascent / 2;
        const room = (box.w - single.width) / 2;
        return [name!, put(l, box.x + (room - job.h * 0.35 - l.width) / 2, mid + l.ascent / 2), put(r, box.x + box.w - (room - job.h * 0.35 + r.width) / 2, mid + r.ascent / 2)];
      }
    }
    const more = tight ? 1.24 : 1;
    const main = fitLine(text, job.font, job.tracking, job.h * (upper ? 0.4 : 0.44) * more, job.h * (upper ? 0.48 : 0.56) * more, box.w, measure);
    const under = small(sub, Math.min(box.w, Math.max(main.width, job.h * 2.2)), job.h * 0.125 * more);
    if (under.ascent > job.h * 0.07) return stack([{ line: main, gap: 0 }, { line: under, gap: job.h * 0.11 + Math.min(main.descent, job.h * 0.12) }], job);
  }

  const two = split(text, 2, job.font, measure);
  if (two && single.ascent < job.h * 0.3) {
    const lines = fitLines(two, job.font, Math.min(job.tracking, 0.04), job.h * 0.31, job.h * 0.36, box.w, measure);
    if (Math.max(...lines.map((l) => l.size)) > single.size * 1.12) return stack(lines.map((line, i) => ({ line, gap: i ? job.h * 0.1 + Math.min(lines[i - 1]!.descent, job.h * 0.05) : 0 })), job);
  }
  // Short capitals on a long board are spaced out, not blown up.
  const n = glyphs(text);
  if (upper && !neon && SPACED.has(job.font) && n > 2 && single.width < box.w * 0.34) {
    const extra = Math.min(0.12, (box.w * 0.34 - single.width) / (single.size * (n - 1)));
    single.tracking += extra;
    single.width += extra * single.size * (n - 1);
  }
  return stack([{ line: single, gap: 0 }], job);
}

function blade(job: SignJob, measure: Measure): Placed[] {
  const text = applyCaps(tidy(job.text), job.caps);
  const box: Box = { x: job.x + job.w * 0.1, y: job.y + job.h * 0.08, w: job.w * 0.8, h: job.h * 0.84 };
  const letters = [...text.replace(/^the /i, '')];
  if (job.h > job.w * 2.4) {
    if (job.caps === 'upper' && letters.length <= 10 && !letters.includes(' ')) {
      // HOTEL, one letter over another.
      const step = Math.min(box.h / letters.length, box.w * 1.15);
      const lines = letters.map((c) => fitLine(c, job.font, 0, step * 0.76, step * 0.8, box.w, measure));
      const size = Math.min(...lines.map((l) => l.size));
      const top = job.y + (job.h - step * letters.length) / 2;
      return lines.map((l, i) => {
        const m = measure(l.text, job.font);
        const width = (m.left + m.right) * size;
        return { text: l.text, font: job.font, size, x: job.x + (job.w - width) / 2, y: top + step * (i + 0.5) + (m.ascent * size) / 2, condense: 1, tracking: 0, grey: 1 };
      });
    }
    // Otherwise turned on its side, reading upwards.
    const line = fitLine(text, job.font, job.tracking, box.w * 0.62, box.w * 0.86, box.h, measure);
    return [{ ...put(line, job.x + job.w / 2 + (line.ascent - Math.min(line.descent, line.ascent * 0.3)) / 2, job.y + (job.h + line.width) / 2), turn: true }];
  }
  let best: Line[] = [];
  for (let count = 1; count <= 4; count++) {
    const parts = split(text, count, job.font, measure);
    if (!parts) break;
    const room = (box.h * (job.sub ? 0.76 : 0.94)) / (count + (count - 1) * 0.42);
    const lines = fitLines(parts, job.font, Math.min(job.tracking, 0.05), Math.min(room, box.h * 0.42), Math.min(room * 1.25, box.h * 0.5), box.w, measure);
    if (!best.length || lines[0]!.size > best[0]!.size * 1.08) best = lines;
  }
  const rows = best.map((line, i) => ({ line, gap: i ? Math.max(line.ascent * 0.38, best[i - 1]!.descent + line.ascent * 0.16) : 0 }));
  if (job.sub) {
    const under = fitLine(job.sub.toLocaleUpperCase('en-GB'), SUB_FACE[job.font] ?? F.humanist, 0.1, job.h * 0.085, job.h * 0.12, box.w, measure);
    const lastLine = best[best.length - 1]!;
    rows.push({ line: under, gap: job.h * 0.07 + Math.min(lastLine.descent, job.h * 0.08) });
  }
  return stack(rows, job);
}

/** Black name, then the red postal district on the same line, the red borough line below. All ranged left, as Westminster does it. */
function plate(job: SignJob, measure: Measure): Placed[] {
  // district and borough, in either order, on two lines or split by a bar
  const parts = (job.sub ?? '').split(/[\n|]/).map((t) => t.trim()).filter(Boolean);
  const isCode = (t: string): boolean => /^[A-Z]{1,2}\d{1,2}[A-Z]?$/i.test(t);
  const code = (parts.find(isCode) ?? '').toUpperCase();
  const borough = (parts.find((t) => !isCode(t)) ?? '').toUpperCase();
  const title = job.text.trim().toUpperCase();
  const pad = Math.min(job.h * 0.17, job.w * 0.06);
  const box: Box = { x: job.x + pad, y: job.y + pad, w: job.w - pad * 2, h: job.h - pad * 2 };
  const small = borough ? job.h * 0.125 : 0;
  const under = borough ? fitLine(borough, job.font, 0.03, small, small * 1.2, box.w, measure) : null;
  const room = box.h - (under ? under.ascent + job.h * 0.12 : 0);
  const tail = code ? ` ${code}` : '';

  const build = (rows: string[]): { rows: Line[]; code: Line | null; gap: number } => {
    const cap = Math.min(job.h * 0.46, room / (rows.length + (rows.length - 1) * 0.3));
    const full = rows.map((r, i) => (i === rows.length - 1 ? r + tail : r));
    const lines = fitLines(full, job.font, 0, cap, cap * 1.3, box.w, measure);
    const shape = lines[0]!;
    const run = (t: string): Line => { const m = measure(t, job.font); return { ...shape, text: t, width: widthAt(m, glyphs(t), shape.size, 0) * shape.condense }; };
    return { rows: rows.map(run), code: code ? run(code) : null, gap: measure(' ', job.font).advance * shape.size * shape.condense * 1.6 };
  };
  let set = build([title]);
  const two = split(title, 2, job.font, measure);
  if (two && set.rows[0]!.ascent < job.h * 0.3) {
    const other = build(two);
    if (other.rows[0]!.size > set.rows[0]!.size * 1.1) set = other;
  }
  const cap = Math.max(...set.rows.map((r) => r.ascent));
  const lead = cap * 0.3;
  const height = cap * set.rows.length + lead * (set.rows.length - 1) + (under ? under.ascent + job.h * 0.12 : 0);
  let y = job.y + (job.h - height) / 2;
  const out: Placed[] = [];
  set.rows.forEach((row, i) => {
    y += cap + (i ? lead : 0);
    out.push(put(row, box.x, y));
    if (i === set.rows.length - 1 && set.code) out.push(put(set.code, Math.min(box.x + row.width + set.gap, job.x + job.w - pad * 0.7 - set.code.width), y, PLATE_RED));
  });
  if (under) out.push(put(under, box.x, y + job.h * 0.12 + under.ascent, PLATE_RED));
  return out;
}

/** Clear space round measured lettering, as a share of its height. */
export const AIR = 0.08;
/** The letters take the size and the width they have in the street, whatever that does to the face. */
function filled(job: SignJob, measure: Measure): Placed[] {
  const rows = job.text.split('\n').map((t) => (job.caps === 'upper' ? t.trim().toLocaleUpperCase('en-GB') : t.trim())).filter(Boolean);
  const air = (job.h * AIR) / (1 + 2 * AIR), wide = job.w - 2 * air, step = (job.h - 2 * air) / (rows.length + (rows.length - 1) * 0.35);
  const sizes = rows.map((t) => measure(t, job.font)), longest = Math.max(...sizes.map((m) => m.left + m.right));
  return rows.map((text, i) => {
    const m = sizes[i]!, size = step / Math.max(0.2, m.ascent + Math.max(0, m.descent)), ink = m.left + m.right, w = rows.length > 1 ? (wide * ink) / longest : wide;
    return { text, font: job.font, size, x: job.x + (job.w - w) / 2, y: job.y + air + step * 1.35 * i + m.ascent * size, condense: w / Math.max(1, ink * size), tracking: 0, grey: 1 };
  });
}

/** Where every run of text goes. Pure, so it can be tested without a browser. */
export function layoutSign(job: SignJob, measure: Measure): Placed[] {
  if (!job.text.trim() || job.w <= 2 || job.h <= 2) return [];
  if (job.fill) return filled(job, measure);
  if (job.kind === 'plate') return plate(job, measure);
  if (job.kind === 'blade') return blade(job, measure);
  if (job.kind === 'number') {
    const line = fitLine(applyCaps(job.text, job.caps), job.font, job.tracking, job.h * 0.62, job.h * 0.72, job.w * 0.82, measure);
    return stack([{ line, gap: 0 }], job);
  }
  // Tall and narrow neon stacks its words like a hanging sign.
  return job.kind === 'neon' && job.h > job.w * 0.7 ? blade(job, measure) : fascia(job, measure, job.kind === 'neon');
}

// ---------------------------------------------------------------- the browser half

/** Loads the sign fonts. Works on the page and in a worker; a font that fails to load falls back to a system face. */
export async function loadSignFonts(base = 'fonts/'): Promise<void> {
  const set = (globalThis as { fonts?: FontFaceSet }).fonts ?? (typeof document === 'undefined' ? undefined : document.fonts);
  if (typeof FontFace === 'undefined' || !set) return;
  const root = base.endsWith('/') ? base : `${base}/`;
  await Promise.allSettled(FONTS.map(async ({ family, file, weight }) => {
    set.add(await new FontFace(family, `url("${root}${file}") format("woff2")`, { weight: String(weight) }).load());
  }));
  extents.clear();
}

const FALLBACK: Partial<Record<number, string>> = { [F.roman]: 'serif', [F.garamond]: 'serif', [F.didone]: 'serif', [F.victorian]: 'serif', [F.slab]: 'serif', [F.brush]: 'cursive', [F.monoline]: 'cursive', [F.typewriter]: 'monospace' };
const cssFont = (font: number, size: number): string => {
  const f = FONTS[font] ?? FONTS[F.humanist]!;
  return `${f.weight} ${size}px "${f.family}", ${FALLBACK[font] ?? 'sans-serif'}`;
};

const REFERENCE = 200;
const extents = new Map<string, Extent>();
function measurer(ctx: Ctx): Measure {
  return (text, font) => {
    const key = `${font}|${text}`;
    let e = extents.get(key);
    if (!e) {
      const before = ctx.font;
      ctx.font = cssFont(font, REFERENCE);
      const m = ctx.measureText(text);
      ctx.font = before;
      e = { advance: m.width / REFERENCE, left: m.actualBoundingBoxLeft / REFERENCE, right: m.actualBoundingBoxRight / REFERENCE, ascent: m.actualBoundingBoxAscent / REFERENCE, descent: m.actualBoundingBoxDescent / REFERENCE };
      if (extents.size > 4000) extents.clear();
      extents.set(key, e);
    }
    return e;
  };
}

/** Runs `mark` for each piece of a run at the right place: the whole string, or letter by letter when it is spaced out. */
function run(ctx: Ctx, p: Placed, measure: Measure, mark: (text: string, x: number) => void): void {
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.turn) ctx.rotate(-Math.PI / 2);
  ctx.scale(p.condense, 1);
  ctx.font = cssFont(p.font, p.size);
  let x = measure(p.text, p.font).left * p.size;
  if (p.tracking <= 1e-4) mark(p.text, x);
  else {
    const chars = [...p.text];
    chars.forEach((c, i) => {
      if (c !== ' ') mark(c, x);
      const next = chars[i + 1];
      // Pair minus second letter keeps the font's own kerning.
      x += ((next ? measure(c + next, p.font).advance - measure(next, p.font).advance : 0) + p.tracking) * p.size;
    });
  }
  ctx.restore();
}

const GLOW_STEPS = 14;
/** Glass tube: solid strokes from wide and dim to narrow and bright, which gives an even falloff without a blur filter. */
function neonRuns(ctx: Ctx, placed: Placed[], measure: Measure): void {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const cap = Math.max(...placed.map((p) => p.size)) * 0.7;
  const tube = Math.max(1.6, cap * 0.062);
  const reach = cap * 0.34;
  for (let i = GLOW_STEPS; i >= 0; i--) {
    const t = i / GLOW_STEPS;
    const level = i === 0 ? 255 : Math.round(255 * 0.5 * (1 - t) ** 2.2);
    if (level < 1) continue;
    ctx.strokeStyle = ctx.fillStyle = `rgb(${level},${level},${level})`;
    ctx.lineWidth = tube + 2 * reach * t;
    for (const p of placed) {
      run(ctx, p, measure, (text, x) => {
        ctx.strokeText(text, x, 0);
        // The monoline script is already one stroke wide, so its tube is the letter itself.
        if (p.font === F.monoline) ctx.fillText(text, x, 0);
      });
    }
  }
}

/** Draws white ink on an already black canvas, inside the job's rectangle and nowhere else. */
export function paintSign(ctx: Ctx, job: SignJob): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(job.x, job.y, job.w, job.h);
  ctx.clip();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fontKerning = 'normal';
  const measure = measurer(ctx);
  const placed = layoutSign(job, measure);
  if (job.kind === 'neon' && placed.length) neonRuns(ctx, placed, measure);
  else {
    for (const p of placed) {
      const v = Math.round(p.grey * 255);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      run(ctx, p, measure, (text, x) => ctx.fillText(text, x, 0));
    }
  }
  ctx.restore();
}

/** Turns plateLines() into a job for the rectangle. */
export function plateJob(lines: { title: string; borough: string; code: string }, rect: Box): SignJob {
  return { text: lines.title, sub: `${lines.code}\n${lines.borough}`, font: F.nameplate, caps: 'upper', tracking: 0, kind: 'plate', ...rect };
}
