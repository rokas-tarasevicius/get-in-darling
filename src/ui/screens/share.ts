/** The picture people send each other after Tonight's Run: two plates, the map with both lines on it, and two times on a meter. */
import type { SimMap } from '../../contracts';
import { oldPostcode, runTime } from '../format';
import { Atlas, LEVELS } from '../map/atlas';
import { cab, marker, pin, satnavLine } from '../map/marks';
import { canvas, readable, seeded } from '../materials';
import type { TonightResult } from '../state';
import { NAME } from '../../contracts/name';

type Pen = CanvasRenderingContext2D;
export const CARD = { w: 1080, h: 1350 };
const fit = (g: Pen, font: (px: number) => string, text: string, px: number, room: number): number => { g.font = font(px); while (g.measureText(text).width > room && px > 18) g.font = font(--px); return px; };

export function plate(g: Pen, x: number, y: number, name: string, code: string, small: string, size: number, room: number): { w: number; h: number } {
  const words = name.toUpperCase(), c = code ? oldPostcode(code) : ''; g.save(); g.textBaseline = 'alphabetic'; const px = fit(g, (n) => `700 ${n}px "BL Cab", sans-serif`, `${words}  ${c}`, size, room - size * 1.3), a = g.measureText(words).width, b = c ? g.measureText(c).width + px * 0.42 : 0, w = a + b + px * 1.3, h = px * 1.92;
  g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 22; g.shadowOffsetY = 8; g.fillStyle = '#f6f4ec'; g.beginPath(); g.roundRect(x, y, w, h, 4); g.fill(); g.shadowColor = 'transparent'; g.strokeStyle = '#171614'; g.lineWidth = px * 0.06; g.strokeRect(x + px * 0.1, y + px * 0.1, w - px * 0.2, h - px * 0.2);
  g.fillStyle = '#2c2a26'; g.font = `600 ${px * 0.34}px "BL Cab", sans-serif`; (g as unknown as { letterSpacing: string }).letterSpacing = `${px * 0.045}px`; g.fillText(small.toUpperCase(), x + px * 0.66, y + px * 0.62); (g as unknown as { letterSpacing: string }).letterSpacing = '0px';
  g.font = `700 ${px}px "BL Cab", sans-serif`; g.fillStyle = '#171614'; g.fillText(words, x + px * 0.65, y + px * 1.52); g.fillStyle = '#b51f2b'; if (c) g.fillText(c, x + px * 0.65 + a + px * 0.42, y + px * 1.52);
  for (const sx of [x + px * 0.32, x + w - px * 0.32]) { g.fillStyle = '#57524a'; g.beginPath(); g.arc(sx, y + h / 2, px * 0.06, 0, 7); g.fill(); } g.restore(); return { w, h };
}
/** The name of the game, in its own letters, ending at `right`: lit on a dark card, or in ink on paper. Says how wide it is. */
export function logo(g: Pen, right: number, y: number, px: number, ink?: string): number { g.save(); g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.font = `${px}px "BL Caff", "Cooper Black", serif`; if (!ink) { g.shadowColor = 'rgba(255,140,20,.35)'; g.shadowBlur = px * 0.5; } g.fillStyle = ink ?? '#ffc35a'; g.fillText(NAME, right, y); const w = g.measureText(NAME).width; g.restore(); return w; }
function led(g: Pen, x: number, y: number, px: number, text: string, colour = '#ff3221'): void {
  g.save(); g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.font = `${px}px "BL Meter", monospace`; g.fillStyle = 'rgba(255,60,40,.09)'; g.fillText(text.replace(/\d/g, '8'), x, y); g.shadowColor = colour; g.shadowBlur = px * 0.35; g.fillStyle = colour; g.fillText(text, x, y); g.restore();
}

/** Draws it. The map is printed fresh at the right scale, so it is sharp however small it was on screen. */
export async function drawCard(map: SimMap | null, r: TonightResult, address: string): Promise<HTMLCanvasElement> {
  await Promise.all(['700 40px "BL Cab"', '600 20px "BL Cab"', '40px "BL Caff"', '700 condensed 20px "BL Sign"', '40px "BL Meter"', '30px "BL Biro"'].map((f) => document.fonts.load(f))).catch(() => undefined);
  const { w: W, h: H } = CARD, [c, g] = canvas(W, H), won = r.won ?? r.seconds <= r.run.satnavSeconds, box = { x: 48, y: 300, w: W - 96, h: 640 };
  g.fillStyle = '#17181a'; g.fillRect(0, 0, W, H); const q = g.createRadialGradient(W * 0.5, 60, 40, W * 0.5, 60, 900); q.addColorStop(0, 'rgba(255,150,40,.22)'); q.addColorStop(1, 'rgba(255,150,40,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H);
  // Map, framed like a page of the book.
  const pts = [...r.yours, ...r.said]; let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (let i = 0; i < pts.length; i += 2) { x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); z0 = Math.min(z0, pts[i + 1]); z1 = Math.max(z1, pts[i + 1]); } if (!Number.isFinite(x0)) { x0 = z0 = -500; x1 = z1 = 500; }
  g.save(); g.translate(box.x + box.w / 2, box.y + box.h / 2); g.rotate(-0.012); g.translate(-box.w / 2, -box.h / 2); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 40; g.shadowOffsetY = 14; g.fillStyle = '#f3eedf'; g.fillRect(-10, -10, box.w + 20, box.h + 20); g.shadowColor = 'transparent'; g.beginPath(); g.rect(0, 0, box.w, box.h); g.save(); g.clip();
  const k = Math.min(box.w / (x1 - x0 + 260), box.h / (z1 - z0 + 300), 1.1), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ox = cx - box.w / 2 / k, oz = cz - box.h / 2 / k, at = (x: number, z: number): [number, number] => [(x - ox) * k, (z - oz) * k];
  if (map) { const a = new Atlas(map, 2, 400), lv = Math.min(LEVELS.length - 1, Atlas.level(k)), span = Atlas.span(lv), draw = (kind: 'ground' | 'words', want: number): void => { for (let j = Math.floor(oz / span); j <= (oz + box.h / k) / span; j++) for (let i = Math.floor(ox / span); i <= (ox + box.w / k) / span; i++) { const t = a.tile(kind, lv, i, j, want); if (t && want < 0) { const [px, py] = at(i * span, j * span); g.drawImage(t.image, px, py, span * k + 0.6, span * k + 0.6); } } };
    a.begin(); draw('ground', 1); draw('words', 2); for (let n = 0; a.busy && n < 400; n++) { a.work(10); await new Promise((f) => setTimeout(f)); } draw('ground', -1); if (r.said.length) satnavLine(g, three(r.said), at, 2.2); marker(g, r.yours, 2, at, 13, false); draw('words', -1); a.dispose(); }
  const n = r.yours.length; if (n > 3) { const a = at(r.yours[0], r.yours[1]), b = at(r.yours[n - 2], r.yours[n - 1]); pin(g, a[0], a[1], 2.3, 'cream'); pin(g, b[0], b[1], 2.3); const i = Math.floor(n / 4) * 2, m = at(r.yours[i], r.yours[i + 1]), e = at(r.yours[Math.min(n - 2, i + 6)], r.yours[Math.min(n - 1, i + 7)]); cab(g, m[0], m[1], Math.atan2(e[0] - m[0], -(e[1] - m[1])), 64); }
  g.restore(); g.strokeStyle = '#2b6cb0'; g.lineWidth = 3; g.strokeRect(0, 0, box.w, box.h); g.restore();
  plate(g, 48, 52, r.run.from, r.run.fromCode, 'From', 54, W - 96); const p = plate(g, 48, 178, r.run.to, r.run.toCode, 'To', 54, W - 96); void p;
  // The meter.
  g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 30; g.fillStyle = '#0c0a0a'; g.beginPath(); g.roundRect(48, 976, W - 96, 208, 30); g.fill(); g.shadowColor = 'transparent'; g.strokeStyle = '#26272a'; g.lineWidth = 10; g.stroke(); g.restore();
  g.textBaseline = 'alphabetic'; g.fillStyle = 'rgba(255,240,225,.62)'; g.font = '700 28px "BL Sign", sans-serif'; g.fillText('ME', 96, 1042); g.fillText('THE SAT-NAV SAID', 590, 1042); led(g, 500, 1142, 84, runTime(r.seconds)); led(g, W - 92, 1142, 84, runTime(r.run.satnavSeconds), '#ff8a74');
  const gap = runTime(Math.abs(r.run.satnavSeconds - r.seconds)); g.fillStyle = '#f7f0e1'; g.font = '700 40px "BL Cab", sans-serif'; g.fillText(won ? `Beat the sat-nav by ${gap}` : `The sat-nav said ${gap} less`, 52, 1258); g.font = '500 28px "BL Cab", sans-serif'; g.globalAlpha = 0.82; const small = `Tonight’s run ${r.run.number}, ${r.run.date}. Done from memory.${address ? `  ${address}` : ''}`; fit(g, (n) => `500 ${n}px "BL Cab", sans-serif`, small, 28, W - 104); g.fillText(small, 52, 1320); g.globalAlpha = 1; logo(g, W - 52, 1260, 54);
  // A little wear, so it does not look like a screenshot.
  const rnd = seeded(r.run.number); g.globalAlpha = 0.05; for (let i = 0; i < 900; i++) { g.fillStyle = rnd() > 0.5 ? '#fff' : '#000'; g.fillRect(rnd() * W, rnd() * H, 2, 2); } g.globalAlpha = 1; return c;
}
const three = (p: Float32Array): number[] => { const o: number[] = []; for (let i = 0; i < p.length; i += 2) o.push(p[i], 0, p[i + 1]); return o; };
/** What is said when a browser that hides who you are scrambles every picture a page makes. */
export const SCRAMBLED = 'This browser scrambles our pictures. Let the page read its canvas, or take a screenshot.';
/** Null when the picture cannot be had: say `SCRAMBLED`. */
export const blobOf = (c: HTMLCanvasElement, type = 'image/png', q?: number): Promise<Blob | null> => (readable() ? new Promise((f) => c.toBlob(f, type, q)) : Promise.resolve(null));
/** Hands a picture to the phone's share sheet, or to the downloads folder. */
export async function sharePicture(blob: Blob, name: string, text: string): Promise<'shared' | 'saved' | 'no'> {
  const file = new File([blob], name, { type: blob.type });
  try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text }); return 'shared'; } } catch (e) { if ((e as Error).name === 'AbortError') return 'no'; }
  savePicture(blob, name); return 'saved';
}
export function savePicture(blob: Blob, name: string): void { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); window.setTimeout(() => URL.revokeObjectURL(a.href), 8000); }
