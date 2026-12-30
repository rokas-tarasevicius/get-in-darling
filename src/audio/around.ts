import type data from './around.json';

type Data = typeof data;
export type FrontKind = 'pub' | 'bar' | 'club' | 'theatre' | 'cinema';
/** A frontage on the pavement. `size` is its width in metres. `n` is a number of its own that never changes. */
export interface Front { kind: FrontKind; x: number; z: number; size: number; n: number }

/** The map of digits, unfolded: 0 to 1 for each big square. */
function unfold(s: string): Uint8Array { const out: number[] = []; for (let i = 0; i < s.length; i++) if (s[i] === '~') { const end = s.indexOf('~', i + 1), n = Number(s.slice(i + 1, end)); for (let k = 0; k < n; k++) out.push(0); i = end; } else out.push(s.charCodeAt(i) - 48); return Uint8Array.from(out); }
const mixed = (x: number, z: number): number => { let h = Math.imul(x + 10007, 374761393) ^ Math.imul(z + 5003, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };

/** What the streets hold that makes a noise: `tools/audio/around.ts` read it out of the map. Everything here answers at once. */
export class Around {
  private readonly bins = new Map<number, Front[]>(); private readonly roofs = new Set<number>(); private readonly grids: Record<'leaves' | 'tables' | 'rails', Uint8Array>;
  constructor(private readonly d: Data) {
    for (const kind of ['pub', 'bar', 'club', 'theatre', 'cinema'] as const) { const l = d[kind]; for (let i = 0; i < l.length; i += 3) { const f: Front = { kind, x: l[i], z: l[i + 1], size: l[i + 2], n: mixed(l[i], l[i + 1]) }, k = this.bin(f.x, f.z); this.bins.set(k, [...(this.bins.get(k) ?? []), f]); } }
    let at = 0; for (const s of d.roofs.split(',')) this.roofs.add((at += parseInt(s, 36))); this.grids = { leaves: unfold(d.leaves), tables: unfold(d.tables), rails: unfold(d.rails) };
  }
  private bin(x: number, z: number): number { return (Math.floor(z / 128) + 500) * 1000 + Math.floor(x / 128) + 500; }
  /** Every front within about a street or two. */
  fronts(x: number, z: number): Front[] { const out: Front[] = []; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) out.push(...(this.bins.get(this.bin(x + 128 * i, z + 128 * j)) ?? [])); return out; }
  /** Is there something over the road here: a railway, a building, a flyover? */
  roofed(x: number, z: number): boolean { const s = this.d.small; return this.roofs.has((Math.floor(z / s) + 5000) * 10000 + Math.floor(x / s) + 5000); }
  private grid(k: 'leaves' | 'tables' | 'rails', x: number, z: number): number { const { big, wide } = this.d, i = Math.floor(x / big) - this.d.x, j = Math.floor(z / big) - this.d.z; return i < 0 || i >= wide || j < 0 ? 0 : (this.grids[k][j * wide + i] ?? 0) / 9; }
  /** The four squares round a point, blended, so that nothing jumps at a line nobody can see. */
  private blend(k: 'leaves' | 'tables' | 'rails', x: number, z: number): number { const b = this.d.big, u = x / b - 0.5, v = z / b - 0.5, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, at = (p: number, q: number): number => this.grid(k, (p + 0.5) * b, (q + 0.5) * b); return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g; }
  /** How leafy it is, 0 to 1. */ leaves(x: number, z: number): number { return this.blend('leaves', x, z); }
  /** How many places there are to eat and drink, 0 to 1. */ tables(x: number, z: number): number { return this.blend('tables', x, z); }
  /** The nearest railway on arches: metres, and which way it is as a heading. Null when there is none within 160 m. */
  railway(x: number, z: number): { d: number; at: number } | null { const b = this.d.big; let best = 161, at = 0; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const px = (Math.floor(x / b) + i + 0.5) * b, pz = (Math.floor(z / b) + j + 0.5) * b; if (!this.grid('rails', px, pz)) continue; const d = Math.max(0, Math.hypot(px - x, pz - z) - b * 0.4); if (d < best) { best = d; at = Math.atan2(px - x, -(pz - z)); } } return best < 161 ? { d: best, at } : null; }
  private closest(l: number[], x: number, z: number): { x: number; z: number; d: number } { let best = { x: 0, z: 0, d: Infinity }; for (let i = 0; i < l.length; i += 2) { const d = Math.hypot(l[i] - x, l[i + 1] - z); if (d < best.d) best = { x: l[i], z: l[i + 1], d }; } return best; }
  /** The nearest way down to the Tube. */ entrance(x: number, z: number): { x: number; z: number; d: number } { return this.closest(this.d.entrances, x, z); }
  fountain(x: number, z: number): { x: number; z: number; d: number } { return this.closest(this.d.fountains, x, z); }
  /** The nearest building with scaffolding on it. */ scaffold(x: number, z: number): { x: number; z: number; d: number } { return this.closest(this.d.scaffolds, x, z); }
}
let loading: Promise<Around> | null = null;
/** 30 KB, fetched once. Until it is here the engine knows only the famous places on the map. */
export const loadAround = (): Promise<Around> => (loading ??= import('./around.json').then((m) => new Around(m.default as unknown as Data)));
