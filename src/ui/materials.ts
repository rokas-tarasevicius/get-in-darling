/** Wear and tear, drawn once at start-up instead of downloaded: paper fibre, grit in enamel, chalk dust, steam. */
import { honest } from '../view/city/signs/honest';

export const seeded = (seed: number) => (): number => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return [c, c.getContext('2d')!];
}

/** Smooth noise that tiles. */
function clouds(size: number, cells: number, octaves: number, r: () => number): Float32Array {
  const out = new Float32Array(size * size); let amp = 1, sum = 0;
  for (let o = 0; o < octaves; o++, cells *= 2, amp *= 0.5) {
    const g = Float32Array.from({ length: cells * cells }, r); sum += amp;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = (x / size) * cells, v = (y / size) * cells, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b);
      const at = (p: number, q: number): number => g[(q % cells) * cells + (p % cells)];
      out[y * size + x] += amp * ((at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t);
    }
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}
function fill(size: number, f: (i: number) => [number, number, number, number]): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const [c, g] = canvas(size, size), d = g.createImageData(size, size);
  for (let i = 0; i < size * size; i++) { const p = f(i); d.data.set(p, i * 4); }
  g.putImageData(d, 0, 0); return [c, g];
}

function paper(): string {
  const r = seeded(11), n = 384, soft = clouds(n, 5, 4, r);
  const [c, g] = fill(n, (i) => { const v = 238 + 15 * soft[i] + (r() - 0.5) * 7; return [v, v, v, 255]; });
  g.lineWidth = 0.6;
  for (let i = 0; i < 170; i++) { const x = r() * n, y = r() * n, a = r() * 6.3, l = 4 + r() * 11; g.strokeStyle = r() < 0.6 ? 'rgba(90,74,50,.13)' : 'rgba(255,255,255,.5)'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + r() * 3, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  return c.toDataURL('image/png');
}
function grit(): string {
  const r = seeded(7), n = 128;
  const [c] = fill(n, () => { const v = r() * 255; return [v, v, v, 7]; });
  return c.toDataURL('image/png');
}
/** Film speckle, coarse enough to see. */
function grain(): string { const r = seeded(63), [c] = fill(192, () => { const v = r() + r() - 1, a = Math.abs(v); return v > 0 ? [255, 255, 255, a * 190] : [0, 0, 0, a * 190]; }); return c.toDataURL('image/webp', 0.8); }
/** Where enamel has been knocked off and the iron has rusted: one corner's worth, meant to sit against the edge. */
function chip(seed: number, big: number): string {
  const r = seeded(seed), [c, g] = canvas(192, 96);
  const blot = (x: number, y: number, size: number): void => {
    const pts = Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * Math.PI * 2, d = size * (0.55 + r() * 0.6); return [x + Math.cos(a) * d * 1.3, y + Math.sin(a) * d] as const; });
    const shape = (k: number): void => { g.beginPath(); pts.forEach(([px, py], i) => { const qx = x + (px - x) * k, qy = y + (py - y) * k; if (i) g.lineTo(qx, qy); else g.moveTo(qx, qy); }); g.closePath(); };
    const stain = g.createRadialGradient(x, y, size * 0.5, x, y, size * 3.4); stain.addColorStop(0, 'rgba(142,84,38,.34)'); stain.addColorStop(1, 'rgba(142,84,38,0)'); g.fillStyle = stain; g.fillRect(x - size * 4, y - size * 4, size * 8, size * 8);
    g.fillStyle = 'rgba(214,205,186,.95)'; shape(1.22); g.fill(); g.fillStyle = '#4a2f1f'; shape(1); g.fill(); g.fillStyle = '#231a16'; shape(0.62); g.fill();
  };
  blot(8 + r() * 14, 92, big); blot(40 + r() * 60, 95, big * 0.45); if (r() > 0.4) blot(3, 40 + r() * 20, big * 0.4);
  return c.toDataURL('image/png');
}
function chalkDust(): string {
  const r = seeded(23), n = 384, soft = clouds(n, 3, 4, r);
  const [c, g] = fill(n, (i) => [226, 230, 218, Math.max(0, soft[i] - 0.42) * 85 + r() * 6]);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i++) { const x = r() * n, y = r() * n, l = 60 + r() * 150; g.strokeStyle = `rgba(230,234,222,${0.012 + r() * 0.022})`; g.lineWidth = 12 + r() * 26; g.lineCap = 'round'; g.beginPath(); g.arc(x, y + l * 1.6, l * 1.7, -1.9, -1.3); g.stroke(); }
  return c.toDataURL('image/webp', 0.8);
}
function steam(): string {
  const r = seeded(5), n = 256, soft = clouds(n, 3, 5, r);
  const [c] = fill(n, (i) => [255, 246, 230, Math.max(0, soft[i] - 0.35) * 150]);
  return c.toDataURL('image/webp', 0.7);
}

/** Railway-arch brick, English bond, a hundred and fifty years of soot. */
function bricks(): string {
  const r = seeded(77), W = 384, H = 256, [c, g] = canvas(W, H), soft = clouds(128, 3, 4, r); g.fillStyle = '#2a211c'; g.fillRect(0, 0, W, H);
  for (let row = 0; row < 16; row++) { const h = 16, long = row % 2 === 0, w = long ? 48 : 24, off = long ? 0 : 12; for (let x = -1; x <= W / w; x++) { const v = r(), t = 0.62 + v * 0.5, bx = x * w + off, red = r() < 0.16; g.fillStyle = red ? `rgb(${104 * t},${58 * t},${42 * t})` : `rgb(${112 * t},${84 * t},${58 * t})`; g.fillRect(bx + 1, row * h + 1, w - 2.2, h - 2.2); g.fillStyle = 'rgba(255,225,180,.07)'; g.fillRect(bx + 1, row * h + 1, w - 2.2, 1.4); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(bx + 1, row * h + h - 3, w - 2.2, 1.8); } }
  const [m, q] = fill(128, (i) => [8, 6, 5, Math.max(0, soft[i] - 0.3) * 190]); void q; g.imageSmoothingQuality = 'high'; g.drawImage(m, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H); for (let i = 0; i < d.data.length; i += 4) { const n = (r() - 0.5) * 16; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; } g.putImageData(d, 0, 0); return c.toDataURL('image/webp', 0.86);
}

/** Pictures made here can be taken out of the page. Where a browser scrambles them, everything does without. */
export const readable = (): boolean => { const c = document.createElement('canvas'); c.width = 8; c.height = 2; return honest(c.getContext('2d', { willReadFrequently: true /* or the graphics chip is asked for them, and it is busy */ })); };
/** Puts the textures on the element as CSS variables, one with every step: together they take this thread a quarter of a second. Run it when nothing else is happening. */
export function* applyMaterials(el: HTMLElement): Generator<void> {
  if (!readable()) return;
  for (const [name, make] of [['paper', paper], ['grit', grit], ['grain', grain], ['chalk', chalkDust], ['steam', steam], ['bricks', bricks], ['chip', () => chip(4, 9)], ['chip-b', () => chip(31, 6)]] as const) { yield; el.style.setProperty(`--tex-${name}`, `url(${make()})`); }
}
