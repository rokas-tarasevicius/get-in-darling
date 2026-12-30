import type { Front } from '../../../contracts/front';
import { SKIN_PAGE, skinKey, type SkinFile, type SkinPatch } from '../../../contracts/skins';

/** Walls that wear their photograph (docs/SKINS.md): which ones there are in a tile, where each stands, and where its picture is. The pictures themselves are fetched by `wear.ts`. */

/** One flat stretch of a measured front. World metres; `at` and `k` turn metres along it into the front's own: x = at + k * metres from (x, z). */
export interface Panel { id: number; x: number; y: number; z: number; tx: number; tz: number; at: number; k: number; /** Measured metres. */ long: number; /** Of the whole front it is a part of. */ wide?: number; patches: SkinPatch[]; /** Awnings and canopies: what lies behind them is hidden in the photograph, which shows the cloth there. */ shades: Shade[] }
/** Measured metres: from x to x, fixed to the wall at `y`, falling `drop` on its way out, with an edge hanging down. */
export interface Shade { x0: number; x1: number; y: number; drop: number; out: number; edge: number }
export interface Worn { pages: { file: string; half: string }[]; panels: Panel[] }
/** Numbers for the walls of one tile, the same for every level of detail. There are 16 tiles at a time and 512 walls in each. */
export const PER_TILE = 512;
/** Patches on one stretch of wall, awnings before it, and where both begin in a wall's row of the table (`wear.ts`, `glsl-city.ts`): 32 texels hold no more. */
export const PATCHES = 10, SHADES = 4, SHADE_AT = 3 + 2 * PATCHES;
/** Below this a patch has too little photograph in it to be better than a drawing. */ const TRUST = .6;

function shades(f: Front): Shade[] {
  const o: Shade[] = []; for (const h of f.houses) { for (const s of h.ground.shops) { const a = s.awning; if (a && a.out > .35) { const flat = a.kind === 'canopy'; o.push({ x0: a.x0, x1: a.x1, y: a.y, drop: a.drop ?? (flat ? .06 : a.kind === 'dutch' ? a.out * .8 : a.out * .42), out: a.out, edge: a.edge ?? (flat ? .16 : .2) }); } } for (const t of h.things ?? []) if (t.kind === 'canopy') o.push({ x0: t.x - t.w / 2, x1: t.x + t.w / 2, y: t.y + t.h, drop: .01, out: t.out ?? 1.2, edge: t.h }); } return o.sort((a, b) => b.out - a.out);
}

export class Wardrobe {
  private fronts = new Map<string, { of: string; patches: SkinPatch[] }>(); private ids = new Map<string, number>(); private keys = new Map<Front, string>(); readonly panels: Panel[] = [];
  constructor(private file: SkinFile | null, private base: number) { for (const f of file?.fronts ?? []) this.fronts.set(`${f.building}/${f.edge}`, { of: f.of, patches: f.patches.filter((p) => p.real >= TRUST && p.w > 0 && p.h > 0 && p.u + p.w <= SKIN_PAGE && p.v + p.h <= SKIN_PAGE) }); }
  get worn(): Worn | null { return this.file && this.panels.length ? { pages: this.file.pages, panels: this.panels } : null; }
  /** The number of this stretch of wall, or 0 when it has no photograph that fits. */
  id(front: Front, p: Omit<Panel, 'id' | 'patches' | 'shades'>): number {
    const s = this.fronts.get(`${front.building}/${front.edges[0]}`); if (!s || !s.patches.length) return 0; const k = `${front.building}/${front.edges[0]}/${p.at.toFixed(2)}`, had = this.ids.get(k); if (had !== undefined) return had;
    let of = this.keys.get(front); if (of === undefined) this.keys.set(front, (of = skinKey(front))); const patches = s.patches.filter((q) => q.x1 > p.at + .02 && q.x0 < p.at + p.long - .02).sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0).slice(0, PATCHES), id = of === s.of && patches.length && this.panels.length < PER_TILE - 1 ? this.base * PER_TILE + this.panels.length + 1 : 0; this.ids.set(k, id); if (id) this.panels.push({ ...p, wide: front.length, id, patches, shades: shades(front).filter((q) => q.x1 > p.at && q.x0 < p.at + p.long).slice(0, SHADES) }); return id;
  }
}
