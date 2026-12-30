import type { Lettering, Shopfront } from '../../../contracts/front';
import type { SignedShop, SignFile, SignLight } from '../../../contracts/signs';
import type { Building } from '../../../contracts/tile';
import type { Rng } from '../kit/rng';
import { chain, chainOf, plain, wanted, type Chain, type Mark } from '../signs/book';

/**
 * Who trades where today. The map says where every shop unit is; the sign files say what each one is called and which chain it belongs to. A chain gets its
 * own board, colours, letters and logo even in a street nobody has measured, and a sign read off a photograph is drawn as it was read.
 */
export type Signs = ReadonlyMap<number, SignFile['fronts']>;
type Unit = Building['shops'][number]; export type NamedUnit = Unit & { sign?: SignedShop };
/** A shopfront that knows its chain. */
export interface Dressed extends Shopfront { mark?: Mark; /** How the board is lit after dark. */ glow?: SignLight; /** Its hanging sign. */ hangs?: Chain['blade'] }

export function bySigns(f: SignFile | null): Signs { const m = new Map<number, SignFile['fronts']>(); for (const q of f?.fronts ?? []) (m.get(q.building) ?? m.set(q.building, []).get(q.building)!).push(q); return m; }

/** A building with its shops under the names they have today. */
export function named(b: Building, signs?: Signs): Building {
  const l = signs?.get(b.id); if (!l && b.shops.every((u) => wanted(u.name))) return b; const all = (l ?? []).flatMap((q) => q.shops.map((s) => ({ s, edge: q.edge, used: false }))).filter((q) => wanted(q.s.name));
  const over = (u: Unit, s: SignedShop): number => Math.min(u.to, s.x1) - Math.max(u.from, s.x0), shops: NamedUnit[] = b.shops.map((u) => { let best: (typeof all)[number] | null = null, most = .5 * (u.to - u.from); for (const q of all) if (q.edge === u.edge && !q.used && over(u, q.s) > Math.min(most, .5 * (q.s.x1 - q.s.x0))) { best = q; most = over(u, q.s); } if (!best) return wanted(u.name) ? u : { ...u, name: '' }; best.used = true; return { ...u, name: best.s.name, kind: best.s.kind, sign: best.s }; });
  for (const q of all) if (!q.used && q.s.x1 - q.s.x0 > 1.4 && !shops.some((u) => u.edge === q.edge && over(u, q.s) > .4)) shops.push({ edge: q.edge, from: q.s.x0, to: q.s.x1, kind: q.s.kind, name: q.s.name, sign: q.s } as NamedUnit); return { ...b, shops };
}

/** Roughly how wide a line of capitals `h` high runs. */
const run = (t: string, h: number, face?: Lettering['face']): number => t.length * h * (face === 'condensed' ? .55 : face === 'wide' ? 1.05 : face === 'script' ? .62 : .82);
/** The letters of a template, or its logo, in their own proportions on a board from y0 to y1. */
function centred(t: Lettering, mark: Mark | undefined, cx: number, room: number, y0: number, y1: number): Lettering {
  const h = y1 - y0, a = mark ? mark.aspect : run(t.text, 1, t.face), H = Math.min(h * (mark && a < 1.8 ? .8 : .6), (room * .86) / a), W = H * a, m = (y0 + y1) / 2; return { ...t, x0: cx - W / 2, x1: cx + W / 2, y0: m - H / 2, y1: m + H / 2 };
}

/** The front of a shop nobody has measured, between x0 and x1 under a ground floor `G` high. Null when only its name is known: then the street's own style draws it. */
export function dressed(s: SignedShop, x0: number, x1: number, G: number, rng: Rng): Dressed | null {
  const c = chain(s.brand), book = c && !c.operator ? c : undefined, w = x1 - x0; if ((!book && !s.fascia) || w < 1.2) return null;
  const t = book?.shop, k = w / Math.max(.5, s.x1 - s.x0), X = (x: number): number => Math.max(x0, Math.min(x1, x0 + (x - s.x0) * k)), top = G - .05, mark = book && (book.boards?.[s.name] ?? book.boards?.[s.name.replace(/ (Underground )?Station$/i, '')] ?? book.mark), tf = t?.fascia, own = s.fascia;
  // a board that was measured keeps its height unless the wall is lower; the board of a chain fills the space there is
  const low = own ? Math.min(0, top - own.y1) : 0, Y = (y: number): number => (low > -.6 ? y + low : (y * top) / own!.y1), h = Math.min(.9, Math.max(.46, G * .2)), n = Math.max(1, Math.round(w / 11)), y1 = own ? Y(own.y1) : top, y0 = own ? Y(own.y0) : top - h;
  const fascia: Shopfront['fascia'] = own ? { ...own, y0, y1, signs: own.signs.map((q) => ({ ...q, x0: X(q.x0), x1: X(q.x1), y0: Y(q.y0), y1: Y(q.y1) })) } : tf && { ...tf, y0, y1, signs: tf.signs.slice(0, 1).flatMap((q) => Array.from({ length: n }, (_, i) => centred(q, mark, x0 + (w * (i + .5)) / n, w / n, y0, y1))) };
  const wide = w > 4.4, dw = wide ? 1.7 : .95, at = wide ? rng.pick([.5, .5, .22, .78]) : rng.pick([.2, .8, .8]), door = Math.max(x0 + dw / 2 + .22, Math.min(x1 - dw / 2 - .22, x0 + w * at)), hood = s.awning ? { ...s.awning, x0: X(s.awning.x0), x1: X(s.awning.x1), y: Math.min(y0 + .02, Y(s.awning.y)), signs: undefined } : t?.awning && w > 2.6 ? { ...t.awning, x0: x0 + .12, x1: x1 - .12, y: y0, signs: undefined } : undefined;
  return { x0, x1, name: s.name, kind: s.kind, frame: s.frame ?? t?.frame, frameMaterial: s.frameMaterial ?? t?.frameMaterial, glass: s.glass ?? t?.glass ?? 'full', fascia, awning: hood, stall: s.stall ?? t?.stall, doors: s.doors?.map((d) => ({ ...d, x: X(d.x) })) ?? (w > 2 ? [{ x: door, w: Math.min(dw, w * .45), kind: wide ? 'double' : 'glass' }] : undefined), inside: s.inside ?? t?.inside, mark, glow: s.lit ?? book?.lit, hangs: book?.blade && w > 2.8 ? book.blade : undefined };
}

/** Only the board of a chain, for a window cut into a wall of stone: from x0 to x1 and y0 to y1. */
export function boardOf(s: SignedShop | undefined, x0: number, x1: number, y0: number, y1: number): { colour: string; letters: Lettering; name: string; mark?: Mark; glow?: SignLight } | null {
  const c = chain(s?.brand), t = c?.shop.fascia; if (!s || !c || c.operator || !t?.signs[0]) return null; const mark = c.boards?.[s.name] ?? c.mark; return { colour: t.colour, letters: centred(t.signs[0], mark, (x0 + x1) / 2, x1 - x0, y0, y1), name: s.name, mark, glow: c.lit };
}

/** A measured front whose shop belongs to a chain. What was measured stays; the logo takes the place of letters that spell the same name, and a board nobody saw is the chain's. */
export function branded(q: Shopfront, G: number): Dressed {
  const c = chain(q.brand) ?? chainOf(q.name); if (!c || c.operator) return q; const mark = c.boards?.[q.name] ?? c.mark; if (q.fascia || q.signs?.length || !c.shop.fascia) return { ...q, mark };
  const h = Math.min(.9, Math.max(.46, G * .2)), y1 = G - .02, y0 = y1 - h, f = c.shop.fascia; return { ...q, mark, glow: c.lit, frame: q.frame ?? c.shop.frame, fascia: { ...f, y0, y1, signs: f.signs.slice(0, 1).map((t) => centred(t, mark, (q.x0 + q.x1) / 2, q.x1 - q.x0, y0, y1)) } };
}

/** Does the logo belong in this box? It must spell the same name and be about as long as what was measured there. */
export const belongs = (q: Lettering, m: Mark | undefined, name: string): boolean => { if (!m) return false; const a = (q.x1 - q.x0) / Math.max(.01, q.y1 - q.y0) / m.aspect, t = plain(q.text), n = plain(name); return a > .62 && a < 1.6 && (!t || t === n || n.startsWith(t) || t.startsWith(n)); };
