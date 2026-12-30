import type { NameBoard, StationMark } from '../../../contracts/stations';
import { light } from '../build/houses';
import { hrs, lettering, MODE, type TextPage } from '../build/shop';
import { F, type Geo } from '../kit/geo';
import { K, type RGB } from '../kit/mats';
import { F as FONT, type SignStyle } from '../signs/style';
import type { Lod } from '../walls/kit';

type V2 = readonly [number, number];
/** First train to last. */ export const OPEN = 5, SHUT = 24.75;
const RED = light('#dc241f'), BLUE = light('#0f2c86'), WHITE: RGB = [.86, .86, .84];
/** Ring and words of each network's roundel, in the colours of its own handbook. */
const ROUNDEL: Record<Exclude<StationMark, 'rail'>, { ring: RGB; text: string }> = { underground: { ring: RED, text: 'UNDERGROUND' }, elizabeth: { ring: light('#6950a1'), text: 'ELIZABETH LINE' }, overground: { ring: light('#ee7c0e'), text: 'OVERGROUND' }, dlr: { ring: light('#00afad'), text: 'DLR' } };

/** A face that is paint by day and a light box by night. Unlit, it is only paint. */
export const face = (g: Geo, c: RGB, lit = true): Geo => (lit ? g.raw(K.TEXT, 0, MODE.panel, 0, c, 0, 0, 0, 0, hrs(OPEN, SHUT)) : g.layer('metal-paint', { tint: [c[0] / .771, c[1] / .759, c[2] / .728], rough: .5, dirt: .25 }));
const style = (ink: RGB, bg: RGB, lit: boolean, text: string): SignStyle => ({ font: FONT.humanist, caps: text === text.toUpperCase() ? 'upper' : 'title', tracking: .02, bg: [...bg] as [number, number, number], ink: [...ink] as [number, number, number], lit: lit ? 'box' : 'none', glow: [1, 1, 1] });
/** Letters `h` high in the middle of a field, as wide as they come but never wider than the field. */
export function words(g: Geo, page: TextPage, text: string, x0: number, y0: number, x1: number, y1: number, z: number, ink: RGB, bg: RGB, lit: boolean): void { lettering(g, page, text, style(ink, bg, lit, text), x0, y0, x1, y1, z, OPEN, SHUT, 'fascia', { cut: true, tight: true, ppm: 120 }); }

/** The double arrow, drawn on its own grid of 62 by 39. */
const ARROW: readonly (readonly V2[])[] = (() => {
  const out: V2[][] = [[[0, 9.4], [62, 9.4], [62, 15.4], [0, 15.4]], [[0, 23.6], [62, 23.6], [62, 29.6], [0, 29.6]]];
  const clip = (p: V2[], keep: (q: V2) => number): V2[] => p.flatMap((a, i) => { const b = p[(i + 1) % p.length]!, da = keep(a), db = keep(b), o: V2[] = da >= 0 ? [a] : []; if (da >= 0 !== db >= 0) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } return o; });
  for (const [[ax, ay], [bx, by]] of [[[1, -8.9], [46, 12.4]], [[46, 12.4], [16, 26.6]], [[16, 26.6], [61, 47.9]]] as [V2, V2][]) { const l = Math.hypot(bx - ax, by - ay), nx = (-(by - ay) / l) * 3, ny = ((bx - ax) / l) * 3; out.push(clip(clip([[ax - nx, ay - ny], [bx - nx, by - ny], [bx + nx, by + ny], [ax + nx, ay + ny]], (q) => q[1]), (q) => 39 - q[1])); }
  return out;
})();
/** How high a mark is for its width. */ export const markHeight = (m: StationMark, w: number): number => (m === 'rail' ? w * .8 : w * .82);

/** One side of a mark, `w` wide round the middle, standing `d` out from z = 0. The ring and the bar are solid shapes, so it reads as itself from any distance. */
export function mark(g: Geo, lod: Lod, page: TextPage, m: StationMark, w: number, d: number, lit = true): void {
  if (m === 'rail') {
    const h = w * .8, k = (w * .8) / 62; face(g, RED, lit); g.ao = .5; g.rect(-w / 2, -h / 2, w / 2, h / 2, d); face(g, WHITE, lit); for (const p of ARROW) g.poly(p.map(([x, y]): [number, number, number] => [(x - 31) * k, (19.5 - y) * k, d + .006]).reverse()); g.ao = 1; return;
  }
  const q = ROUNDEL[m], R = w * .409, r = w * .292, b = w * .0927, n = lod === 0 ? 40 : lod === 1 ? 24 : 12; g.ao = .5;
  face(g, WHITE, lit); g.poly(Array.from({ length: n }, (_, i): [number, number, number] => [Math.cos((i / n) * 6.2832) * r * 1.01, Math.sin((i / n) * 6.2832) * r * 1.01, d - .012]));
  face(g, q.ring, lit); for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, c = ((i + 1) / n) * 6.2832, P = (t: number, e: number, z: number): [number, number, number] => [Math.cos(t) * e, Math.sin(t) * e, z]; g.poly([P(a, r, d), P(a, R, d), P(c, R, d), P(c, r, d)]); if (lod < 2) g.poly([P(a, R, 0), P(c, R, 0), P(c, R, d), P(a, R, d)]); }
  face(g, BLUE, lit); g.rect(-w / 2, -b, w / 2, b, d + .014); if (lod < 2) { g.ao = .3; g.box(-w / 2, -b, 0, w / 2, b, d + .013, F.px | F.nx | F.py | F.ny); g.ao = .5; const long = q.text.length > 8 ? .455 : q.text.length * .045; words(g, page, q.text, -w * long, -b * .56, w * long, b * .56, d + .018, WHITE, BLUE, lit); }
  g.ao = 1;
}

/** A board with a name: a shallow box from x0 to x1, its face at `z + d`. `bare` letters stand on the wall by themselves. */
export function board(g: Geo, lod: Lod, page: TextPage, b: NameBoard, x0: number, x1: number, z: number, d = .1): void {
  const bg = light(b.colour), ink = light(b.ink), lit = b.lit !== false, h = b.y1 - b.y0, w = x1 - x0; if (w < .15 || h < .06) return;
  if (!b.bare) { g.ao = .5; face(g, bg, lit); g.rect(x0, b.y0, x1, b.y1, z + d); g.ao = 1; g.layer('metal-paint', { tint: [.05, .052, .058], rough: .6 }); g.box(x0 - .015, b.y0 - .015, z, x1 + .015, b.y1 + .015, z + d - .004, F.px | F.nx | F.py | F.ny); }
  // with ends given, those are the ends of the letters: they were read off a photograph
  if (!b.text.trim()) return; const own = b.x0 !== undefined && b.x1 !== undefined, cap = Math.min(h * (b.bare ? 1 : own ? .7 : .52), ((w * .9) / Math.max(1, b.text.length)) * (own ? 2 : 1.62)), wide = Math.min(w * .96, b.text.length * cap * (own ? 1.05 : .86)), c = (x0 + x1) / 2, y = (b.y0 + b.y1) / 2;
  if (lod < 2 || h > .3) words(g, page, b.text, c - wide / 2, y - cap / 2, c + wide / 2, y + cap / 2, z + (b.bare ? .012 : d + .004), ink, bg, lit);
}
