/** The photograph as it comes back from the chemist: the film put on, the date in the corner, a white border and a line of biro. */
import { canvas, seeded } from '../materials';
import { logo } from '../screens/share';
import { develop, filmOf } from './film';

export interface PrintWords { /** "Old Compton Street, W1" */ where: string; /** "Fri 5 Nov, 23:40" */ when: string; /** Day, month and two figures of the year, for the corner. */ stamp: string }
/** Big enough to frame, small enough to send. */
const LONGEST = 2400;

export async function makePrint(shot: Blob, o: { film: string; stamp: boolean; frame: boolean; words: PrintWords; seed?: number }): Promise<HTMLCanvasElement> {
  await Promise.all(['40px "BL Meter"', '60px "BL Biro"', '40px "BL Caff"'].map((f) => document.fonts.load(f))).catch(() => undefined);
  const i = await createImageBitmap(shot), k = Math.min(1, LONGEST / Math.max(i.width, i.height)), w = Math.round(i.width * k), h = Math.round(i.height * k), short = Math.min(w, h), side = o.frame ? Math.round(short * 0.046) : 0, foot = o.frame ? Math.round(short * 0.145) : 0;
  const [picture, p] = canvas(w, h); p.imageSmoothingQuality = 'high'; p.drawImage(i, 0, 0, w, h); i.close(); const d = p.getImageData(0, 0, w, h); develop(d.data, w, h, filmOf(o.film), o.seed); p.putImageData(d, 0, 0);
  if (o.stamp) { const s = short * 0.034; p.font = `${s}px "BL Meter", monospace`; p.textAlign = 'right'; p.textBaseline = 'alphabetic'; p.shadowColor = '#ff5a14'; p.shadowBlur = s * 0.55; p.fillStyle = '#ff9d4a'; for (let n = 0; n < 2; n++) p.fillText(o.words.stamp, w - short * 0.055, h - short * 0.05); p.shadowBlur = 0; }
  if (!o.frame) return picture;
  const [c, g] = canvas(w + 2 * side, h + side + foot), W = c.width, H = c.height; g.fillStyle = '#fbfaf5'; g.fillRect(0, 0, W, H); const r = seeded(o.seed ?? 1); for (let n = 0; n < 1400; n++) { g.fillStyle = r() > 0.5 ? 'rgba(90,70,40,.05)' : 'rgba(255,255,255,.6)'; g.fillRect(r() * W, r() * H, 1.5, 1.5); }
  g.drawImage(picture, side, side); g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 1; g.strokeRect(side - 0.5, side - 0.5, w + 1, h + 1);
  const name = logo(g, W - side, H - foot * 0.4, foot * 0.3, '#2a1a0c');
  const left = side * 1.2, wide = W - left - side - name - side; g.fillStyle = '#22327f'; g.textBaseline = 'alphabetic'; g.save(); g.translate(left, H - foot * 0.52); g.rotate(-0.006); let size = foot * 0.46; g.font = `${size}px "BL Biro", cursive`; while (g.measureText(o.words.where).width > wide && size > 14) g.font = `${(size *= 0.94)}px "BL Biro", cursive`; g.fillText(o.words.where, 0, 0); g.font = `${Math.min(size, foot * 0.36)}px "BL Biro", cursive`; g.fillText(o.words.when, 2, foot * 0.34); g.restore();
  return c;
}
/** The same picture small, once for each film. */
export async function proofs(shot: Blob, films: readonly string[], width: number, height: number): Promise<HTMLCanvasElement[]> {
  const i = await createImageBitmap(shot), k = Math.max(width / i.width, height / i.height), w = i.width * k, h = i.height * k, [c, g] = canvas(width, height); g.imageSmoothingQuality = 'high'; g.drawImage(i, (width - w) / 2, (height - h) / 2, w, h); i.close();
  return films.map((id, n) => { const [o, q] = canvas(width, height), d = g.getImageData(0, 0, c.width, c.height); develop(d.data, c.width, c.height, { ...filmOf(id), grain: 0 }, n + 1); q.putImageData(d, 0, 0); return o; });
}
