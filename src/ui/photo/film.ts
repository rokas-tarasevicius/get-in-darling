/**
 * What is in the camera. A film is a short list of CSS filter functions, so the viewfinder can show it with `backdrop-filter`
 * and the print can do the same sums on the pixels: canvas filters do not work in Safari.
 */
export type Step = readonly ['grayscale' | 'sepia' | 'saturate' | 'contrast' | 'brightness' | 'hue-rotate', number];
export interface Film { id: string; name: string; steps: readonly Step[]; /** A thin coat of colour over everything: r, g, b and how thick, 0 to 1. */ wash?: readonly [number, number, number, number]; /** Speckle, 0 to 1. */ grain: number; /** Darkness in the corners, 0 to 1. */ edge: number }
export const FILMS: readonly Film[] = [
  { id: 'plain', name: 'As it is', steps: [], grain: 0, edge: 0 },
  { id: 'corner-shop', name: 'Corner shop 400', steps: [['brightness', 1.1], ['contrast', 1.1], ['sepia', 0.24], ['saturate', 1.35]], grain: 0.1, edge: 0.3 },
  { id: 'black-cab', name: 'Black cab and white', steps: [['grayscale', 1], ['brightness', 1.1], ['contrast', 1.3]], grain: 0.15, edge: 0.34 },
  { id: 'night-bus', name: 'Night bus', steps: [['saturate', 1.12], ['contrast', 1.16], ['brightness', 1.04]], wash: [16, 116, 124, 0.17], grain: 0.07, edge: 0.42 },
  { id: 'expired', name: 'Best before 1979', steps: [['contrast', 0.84], ['brightness', 1.14], ['sepia', 0.4], ['saturate', 0.86]], wash: [206, 116, 84, 0.13], grain: 0.17, edge: 0.38 },
];
export const filmOf = (id: string): Film => FILMS.find((f) => f.id === id) ?? FILMS[0];
export const cssOf = (f: Film): string => f.steps.map(([fn, v]) => `${fn}(${fn === 'hue-rotate' ? `${v}deg` : v})`).join(' ') || 'none';

/** One filter function as three rows of r, g, b and a constant, for colours from 0 to 255. From the Filter Effects specification. */
export function matrix([fn, v]: Step): number[] {
  const row = (r: number, g: number, b: number, k = 0): number[] => [r, g, b, k];
  switch (fn) {
    case 'brightness': return [...row(v, 0, 0), ...row(0, v, 0), ...row(0, 0, v)];
    case 'contrast': { const k = 127.5 * (1 - v); return [...row(v, 0, 0, k), ...row(0, v, 0, k), ...row(0, 0, v, k)]; }
    case 'grayscale': { const a = 1 - Math.min(1, v), R = 0.2126, G = 0.7152, B = 0.0722; return [...row(R + (1 - R) * a, G - G * a, B - B * a), ...row(R - R * a, G + (1 - G) * a, B - B * a), ...row(R - R * a, G - G * a, B + (1 - B) * a)]; }
    case 'sepia': { const a = 1 - Math.min(1, v); return [...row(0.393 + 0.607 * a, 0.769 - 0.769 * a, 0.189 - 0.189 * a), ...row(0.349 - 0.349 * a, 0.686 + 0.314 * a, 0.168 - 0.168 * a), ...row(0.272 - 0.272 * a, 0.534 - 0.534 * a, 0.131 + 0.869 * a)]; }
    case 'saturate': return [...row(0.213 + 0.787 * v, 0.715 - 0.715 * v, 0.072 - 0.072 * v), ...row(0.213 - 0.213 * v, 0.715 + 0.285 * v, 0.072 - 0.072 * v), ...row(0.213 - 0.213 * v, 0.715 - 0.715 * v, 0.072 + 0.928 * v)];
    case 'hue-rotate': { const c = Math.cos((v * Math.PI) / 180), s = Math.sin((v * Math.PI) / 180); return [...row(0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928), ...row(0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.14, 0.072 - c * 0.072 - s * 0.283), ...row(0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072)]; }
  }
}
/** Does to the pixels what the viewfinder does to the glass, then adds the speckle and the dark corners. In place. */
export function develop(px: Uint8ClampedArray, w: number, h: number, film: Film, seed = 1): void {
  const steps = film.steps.map(matrix), { grain, edge, wash } = film; if (wash) { const [r, g, b, a] = wash, q = 1 - a; steps.push([q, 0, 0, r * a, 0, q, 0, g * a, 0, 0, q, b * a]); } if (!steps.length && !grain && !edge) return;
  const cx = (w - 1) / 2, cy = (h - 1) / 2, far = 1 / (cx * cx + cy * cy || 1), cut = (v: number): number => (v < 0 ? 0 : v > 255 ? 255 : v); let s = (seed * 2654435761) >>> 0 || 1;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    let r = px[i], g = px[i + 1], b = px[i + 2];
    for (const m of steps) { const R = cut(m[0] * r + m[1] * g + m[2] * b + m[3]), G = cut(m[4] * r + m[5] * g + m[6] * b + m[7]); b = cut(m[8] * r + m[9] * g + m[10] * b + m[11]); r = R; g = G; }
    // Speckle sits in the middle tones: neither the lamps nor the dark have any.
    if (grain) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; const n = ((s & 255) + ((s >>> 8) & 255) - 255) * 0.5 * grain, l = (r + g + b) / 382.5 - 1, k = n * (1 - l * l * 0.8); r += k; g += k; b += k; }
    if (edge) { const d = ((x - cx) ** 2 + (y - cy) ** 2) * far, q = 1 - edge * d * d; r *= q; g *= q; b *= q; }
    px[i] = r; px[i + 1] = g; px[i + 2] = b;
  }
}
