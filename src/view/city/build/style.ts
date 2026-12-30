import type { Building, FacadeStyle } from '../../../contracts/tile';
import type { RGB } from '../kit/mats';
import { hyp, Rng } from '../kit/rng';
import type { Cornice, Head, Skin, WinSpec } from './parts';

/** Everything that makes one front look like itself. Worked out once per building from its style and seed. */
export interface Spec {
  wall: Skin; trim: Skin; brick: Skin; frame: RGB; /** Ground floor walls when there is no shop. */ gf: Skin;
  /** Relative storey heights from the ground up; the last repeats. */ storeys: number[]; /** Usual bay width. */ bay: number;
  win(floor: number, floors: number): WinSpec; cornice: Cornice; /** Extra cornice below the top floor, at this many floors from the top. */ attic: number;
  bands: 'none' | 'first' | 'all'; quoins: boolean; /** Pilasters or columns from this floor, over this many floors. */ order: { from: number; span: number; round: boolean; every: number } | null;
  parapet: number; mansard: boolean; ground: 'house' | 'plain' | 'arcade' | 'office' | 'pub' | 'garage'; office: number; flood: number; /** Divide long fronts into houses this wide, 0 for one front. */ unit: number;
  /** Windows of the giant order run up between the columns with metal panels at the floors. */ strip: boolean; /** Ground-floor openings with round heads. */ arched: boolean; /** Canted bays on every so many bays, 0 for none. */ oriel: number; gables: boolean; /** Thin stone courses through the brickwork. */ stripes: boolean;
  curtain: null | { module: number; spandrel: number; frame: RGB; glass: RGB; fins: boolean };
}
const W: RGB = [.78, .77, .72], CREAM: RGB = [.74, .69, .56], BLACK: RGB = [.016, .017, .018];
const k = (a: RGB, m: number): RGB => [a[0] * m, a[1] * m, a[2] * m];
/** Masonry paint people in Soho really use, muted. */
const PAINT: RGB[] = [[.84, .83, .78], [.80, .76, .66], [.78, .74, .64], [.66, .64, .59], [.86, .85, .82], [.80, .79, .75], [.52, .51, .48], [.30, .305, .30], [.085, .088, .09], [.12, .12, .12], [.80, .76, .66], [.58, .60, .57], [.64, .50, .44], [.70, .63, .47], [.30, .35, .33], [.72, .67, .62]];

/** Brick varies in depth and a little in warmth, never in hue: channels picked apart from each other give green and purple walls. */
const clay = (r: Rng, lo: number, hi: number, warm = .06): RGB => { const m = r.r(lo, hi), w = r.r(-warm * .5, warm); return [m * (1 + w), m, m * (1 - w * 1.5)]; };
/** Shaftesbury Avenue and Charing Cross Road were cut through Soho in the 1880s: red brick, stone dressings, gables. World metres. */
const AVENUES: readonly (readonly [number, number, number, number])[] = [[-444, -640, -88, -1021], [-88, -1021, 60, -1165], [-12, -700, -23, -813], [-23, -813, -75, -1021], [-75, -1021, -95, -1290]];
const onAvenue = (b: Building): boolean => { const r = b.rings[0]; for (let i = 0; i < r.length; i += 2) for (const [ax, az, bx, bz] of AVENUES) { const dx = bx - ax, dz = bz - az, u = Math.min(1, Math.max(0, ((r[i] - ax) * dx + (r[i + 1] - az) * dz) / (dx * dx + dz * dz))); if (hyp(ax + dx * u - r[i], az + dz * u - r[i + 1]) < 17) return true; } return false; };

export function specFor(b: Building): Spec {
  const r = new Rng(b.seed * 7 + b.id * 131), sooty = r.f(), age = .18 + .5 * r.f();
  const stock: Skin = sooty > .82 ? { layer: 'brick-dark', tint: k([1, 1, 1], r.r(.9, 1.5)), dirt: .3 } : { layer: 'brick-stock', tint: clay(r, .74, 1.1), dirt: age };
  const red: Skin = { layer: 'brick-red', tint: clay(r, .82, 1.12, .08), dirt: age }, painted: Skin = { layer: 'brick-painted', tint: r.pick(PAINT), dirt: age * .75 };
  const stucco: Skin = { layer: 'stucco', tint: r.pick([W, CREAM, [.8, .78, .74], [.72, .7, .66]]), dirt: age * .8 }, stone: Skin = { layer: 'stone-smooth', tint: k([1, 1, 1], r.r(.86, 1.08)), dirt: .2 + .4 * r.f() }, ashlar: Skin = { ...stone, layer: 'stone-ashlar' };
  const rubbed: Skin = { layer: 'brick-red', tint: [1.15, .92, .8], dirt: .25 };
  const s: Spec = {
    wall: stock, trim: stone, brick: rubbed, frame: W, gf: stucco, storeys: [1.18, 1.18, 1, .84, .76], bay: 2.35, cornice: 'coping', attic: 0, bands: 'none', quoins: false, order: null, parapet: .75, mansard: false, ground: 'house', office: .45, flood: 0, unit: 0, strip: false, arched: false, oriel: 0, gables: false, stripes: false, curtain: null,
    win: () => ({ share: .46, max: 1.12, tall: .62, sill: .72, kind: 'sash', nx: 3, ny: 4, head: 'gauged', reveal: .11 }),
  };
  const sash = (o: Partial<WinSpec>): WinSpec => ({ share: .46, max: 1.15, tall: .62, sill: .7, kind: 'sash', nx: 3, ny: 4, head: 'none', reveal: .13, ...o });
  // most of Soho is mapped as one style: let a share of it be the later rebuilds that really stand between the Georgian houses
  const mixd = r.f(), avenue = b.style === 'georgian-brick' && b.levels >= 3 && onAvenue(b), style: FacadeStyle = avenue ? (mixd < .55 ? 'victorian-brick' : mixd < .8 ? 'mansion-block' : mixd < .9 ? 'victorian-stucco' : b.style) : b.style === 'georgian-brick' && b.shops.length ? (mixd < .2 ? 'victorian-brick' : mixd < .27 ? 'victorian-stucco' : mixd < .32 ? 'warehouse' : mixd < .36 ? 'interwar-stone' : mixd < .39 ? 'modern-brick' : mixd < .42 ? 'mansion-block' : b.style) : b.style;
  switch (style) {
    case 'georgian-brick': {
      const six = r.chance(.78), head: Head = r.w([['gauged', 6], ['soldier', 1.5], ['lintel', .7]]); if (r.chance(.3)) s.wall = painted; s.unit = r.r(5.2, 6.8); s.bay = r.r(1.82, 2.2); s.mansard = r.chance(.5); s.bands = r.chance(.35) ? 'first' : 'none'; s.office = .4; s.frame = r.chance(.12) ? BLACK : W;
      const wide = r.r(.5, .56), low = r.r(.18, .5); s.win = (f, n) => sash({ share: wide, max: 1.22, tall: f === 1 ? .76 : f === n - 1 ? .54 : .65, sill: f === 1 ? low : f === n - 1 ? .8 : .7, nx: six ? 3 : 2, ny: six ? (f === n - 1 ? 2 : 4) : 2, head, reveal: .1, ...(f === 1 && b.seed % 5 === 0 ? { balcony: 'iron' as const, sill: .1, tall: .8 } : {}) }); break;
    }
    case 'georgian-stucco': case 'victorian-stucco': {
      s.wall = r.chance(.6) ? stucco : stock; s.gf = stucco; s.trim = stucco; s.unit = r.r(6, 8); s.bay = r.r(2.4, 2.9); s.cornice = r.pick(['classical', 'bracket', 'classical'] as Cornice[]); s.attic = r.chance(.5) ? 1 : 0; s.bands = 'first'; s.quoins = style === 'victorian-stucco' && r.chance(.6); s.office = .25;
      const v = style === 'victorian-stucco'; s.win = (f, n) => sash({ share: .46, max: 1.2, tall: f === 1 ? .76 : .6, sill: f === 1 ? .12 : .7, nx: v ? 2 : 3, ny: v ? 2 : f === n - 1 ? 2 : 4, head: f === 1 ? (v ? 'pediment' : 'hood') : f === n - 1 ? 'none' : 'architrave', reveal: .14, ...(f === 1 ? { balcony: v ? ('stone' as const) : ('iron' as const) } : {}) }); break;
    }
    case 'victorian-brick': {
      s.wall = r.w([[stock, avenue ? 1.2 : 4], [red, avenue ? 6 : 3.4], [painted, avenue ? .8 : 2]]); s.trim = r.chance(.6) ? stone : stucco; s.brick = s.wall.layer === 'brick-red' ? { ...stock, tint: [1.2, 1.15, 1] } : rubbed; s.bay = r.r(2.1, 2.7); s.cornice = r.w([['bracket', 3], ['classical', 3], ['simple', 2], ['coping', 2]]); s.bands = r.pick(['all', 'first', 'none'] as const); s.quoins = r.chance(.2); s.mansard = r.chance(.3); s.unit = r.r(6, 9); s.frame = r.w([[W, 6], [BLACK, 1], [[.2, .12, .07], 1]]);
      s.stripes = s.wall.layer === 'brick-red' && r.chance(.5); s.gables = b.levels >= 3 && r.chance(avenue ? .6 : .25); s.oriel = b.levels >= 4 && r.chance(avenue ? .5 : .25) ? r.i(2, 3) : 0;
      const head: Head = r.w([['arch', 3], ['lintel', 3], ['keystone', 2.5], ['gauged', 1.5], ['hood', 1.4]]), pair = r.chance(.28) ? 2 : 1; s.win = (f, n) => sash({ share: pair > 1 ? .72 : .5, max: pair > 1 ? 1.9 : 1.2, tall: f === n - 1 ? .56 : .64, sill: .66, nx: 1 + (b.seed & 1), ny: 2, head: f === n - 1 && head === 'hood' ? 'lintel' : head, reveal: .15, lights: pair }); break;
    }
    case 'mansion-block': {
      s.stripes = r.chance(.6); s.gables = r.chance(.55); s.oriel = r.chance(.65) ? r.i(2, 4) : 0;
      s.wall = red; s.trim = r.chance(.7) ? stone : stucco; s.gf = r.chance(.5) ? ashlar : red; s.bay = r.r(2.6, 3.3); s.cornice = r.pick(['classical', 'bracket'] as Cornice[]); s.attic = r.chance(.6) ? 1 : 0; s.bands = 'all'; s.quoins = r.chance(.5); s.mansard = r.chance(.7); s.office = .15;
      s.win = (f, n) => sash({ share: .64, max: 2.1, lights: f % 2 || f === n - 1 ? 2 : 3, tall: .66, sill: .66, nx: 2, ny: 3, head: f === 1 ? 'keystone' : 'lintel', reveal: .16, ...(f === 2 && b.seed & 1 ? { balcony: 'iron' as const } : {}) }); break;
    }
    case 'portland-commercial': case 'interwar-stone': {
      const dec = style === 'interwar-stone'; s.wall = ashlar; s.trim = stone; s.gf = ashlar; s.storeys = [1.45, 1.12, 1.05, 1, .92, .85]; s.bay = r.r(3.1, 3.8); s.strip = r.chance(.7); s.arched = r.chance(.3); s.cornice = dec ? 'simple' : 'heavy'; s.attic = 1; s.bands = 'first'; s.order = dec ? null : { from: 1, span: 2, round: r.chance(.4), every: 1 }; s.mansard = !dec || r.chance(.4); s.parapet = 1; s.ground = 'arcade'; s.office = .8; s.flood = r.chance(.65) ? r.r(.4, .8) : 0; s.frame = dec ? BLACK : r.pick([W, BLACK, [.05, .07, .06]]);
      s.win = (f, n) => ({ share: dec ? .74 : .6, max: 2.5, tall: f === n - 1 ? .64 : .76, sill: f === 1 ? .5 : .62, kind: dec ? 'fixed' : 'casement', nx: dec ? 4 : 2, ny: dec ? 4 : 3, head: dec ? 'none' : f === 1 ? 'keystone' : f === n - 1 ? 'none' : 'architrave', reveal: .28, ...(f === 1 && !dec ? { balcony: 'stone' as const } : {}) }); break;
    }
    case 'edwardian-baroque': {
      s.wall = r.chance(.6) ? ashlar : red; s.trim = stone; s.gf = ashlar; s.storeys = [1.42, 1.12, 1.05, 1, .95, .86]; s.bay = r.r(3.1, 3.7); s.strip = r.chance(.55); s.arched = r.chance(.5); s.cornice = 'heavy'; s.attic = 1; s.bands = 'first'; s.quoins = true; s.order = { from: 1, span: 2, round: r.chance(.65), every: 1 }; s.mansard = true; s.parapet = 1; s.ground = 'arcade'; s.office = .7; s.flood = r.chance(.7) ? r.r(.45, .85) : 0;
      const ped = b.seed % 3; s.win = (f, n) => sash({ share: .54, max: 1.9, tall: f === 1 ? .76 : f === n - 1 ? .66 : .72, sill: f === 1 ? .5 : .55, nx: 2, ny: 3, lights: b.seed & 4 ? 2 : 1, head: f === 1 ? (ped === 0 ? 'pediment' : ped === 1 ? 'keystone' : 'hood') : f === n - 1 ? 'architrave' : 'keystone', reveal: .3, ...(f === 1 && ped === 0 ? { balcony: 'stone' as const } : {}) }); break;
    }
    case 'warehouse': s.wall = r.chance(.6) ? stock : red; s.trim = { layer: 'brick-dark', tint: [1.5, 1.4, 1.4], dirt: .3 }; s.bay = r.r(2.9, 3.5); s.cornice = 'simple'; s.ground = 'plain'; s.gf = s.wall; s.storeys = [1.2, 1, 1, 1]; s.frame = r.pick([BLACK, [.06, .09, .08], [.2, .2, .2]]); s.office = .75; s.win = () => ({ share: .66, max: 2.2, tall: .68, sill: .62, kind: 'fixed', nx: 4, ny: 4, head: 'arch', reveal: .24 }); break;
    case 'estate-brick': s.wall = r.chance(.5) ? red : { layer: 'brick-modern', tint: [.72, .56, .42], dirt: age }; s.trim = { layer: 'concrete', tint: [.9, .9, .88], dirt: .6 }; s.gf = s.wall; s.storeys = [1]; s.bay = 3.1; s.bands = 'all'; s.ground = 'plain'; s.office = 0; s.win = () => sash({ share: .5, max: 1.5, tall: .48, sill: .95, nx: 3, ny: 4, head: 'soldier', reveal: .07 }); break;
    case 'postwar-concrete': case 'postwar-office': {
      const c = style === 'postwar-concrete'; s.wall = c ? { layer: 'concrete', tint: [.95, .95, .92], dirt: .7 } : r.pick([{ ...ashlar, dirt: .5 }, { layer: 'concrete' as const, tint: [1.1, 1.08, 1.02] as RGB, dirt: .5 }, { layer: 'brick-modern' as const, tint: [.7, .55, .42] as RGB, dirt: .4 }]); s.trim = { layer: 'concrete', tint: [1.1, 1.1, 1.05], dirt: .6 }; s.gf = s.wall; s.storeys = [1.25, 1]; s.bay = r.r(2.8, 3.4); s.bands = 'all'; s.cornice = 'coping'; s.ground = 'office'; s.office = 1; s.frame = r.pick([[.35, .36, .37], BLACK, W] as RGB[]);
      s.win = () => ({ share: .88, max: 3, tall: .55, sill: .86, kind: 'fixed', nx: 3, ny: 1, head: 'none', reveal: .16 }); break;
    }
    case 'glass-tower': case 'modern-glass': s.curtain = { module: r.pick([1.5, 1.35, 1.8, 3]), spandrel: r.r(.55, 1), frame: r.pick([[.06, .065, .07], [.3, .31, .32], [.02, .02, .022]] as RGB[]), glass: [.03, .036, .04], fins: r.chance(.4) }; s.wall = { layer: 'metal-panel', tint: r.pick([[.14, .15, .16], [.5, .5, .5], [.3, .29, .27]] as RGB[]), dirt: .2 }; s.trim = s.gf = s.wall; s.storeys = [1.35, 1]; s.ground = 'office'; s.office = 1; s.parapet = 1; break;
    case 'modern-brick': s.wall = { layer: 'brick-modern', tint: r.pick([[.95, .9, .82], [.62, .48, .38], [.36, .34, .33], [.9, .78, .6]] as RGB[]), dirt: .15 }; s.trim = { layer: 'metal-panel', tint: [.12, .12, .125], dirt: .15 }; s.gf = s.wall; s.storeys = [1.25, 1]; s.bay = r.r(2.6, 3.4); s.frame = [.03, .032, .035]; s.ground = 'office'; s.office = .5; s.win = () => ({ share: .56, max: 1.9, tall: .8, sill: .18, kind: 'fixed', nx: 2, ny: 1, head: 'soldier', reveal: .26, noSill: true }); break;
    case 'mews': s.wall = r.chance(.6) ? { ...painted, tint: r.pick(PAINT.slice(0, 4)) } : stock; s.unit = r.r(5, 6.5); s.storeys = [1.05, 1]; s.ground = 'garage'; s.office = .1; s.bay = 2.4; s.win = () => sash({ share: .5, max: 1.2, tall: .52, sill: .85, nx: 3, ny: 4, head: 'soldier', reveal: .1 }); break;
    case 'pub': s.wall = r.w([[red, 3], [stock, 3], [painted, 2]]); s.trim = r.chance(.5) ? stucco : stone; s.cornice = r.pick(['bracket', 'classical'] as Cornice[]); s.bands = 'first'; s.quoins = r.chance(.6); s.ground = 'pub'; s.bay = r.r(2.4, 2.9); s.office = 0; s.win = (f) => sash({ share: .5, max: 1.3, tall: .64, sill: .66, nx: 2, ny: 2, head: f === 1 ? 'hood' : 'keystone', reveal: .16 }); break;
    case 'church': s.wall = r.chance(.6) ? ashlar : stock; s.trim = stone; s.storeys = [2.2, 1]; s.bay = 4.2; s.cornice = 'classical'; s.ground = 'plain'; s.gf = s.wall; s.office = 0; s.quoins = true; s.win = () => ({ share: .42, max: 1.7, tall: .62, sill: 1.5, kind: 'fixed', nx: 5, ny: 9, head: 'arch', round: true, reveal: .35 }); break;
    case 'station': s.wall = { layer: 'tiles-glazed', tint: [.18, .016, .014], dirt: .3 }; s.trim = s.wall; s.gf = s.wall; s.storeys = [1.4, 1]; s.bay = 3.6; s.cornice = 'heavy'; s.ground = 'arcade'; s.office = 1; s.win = () => ({ share: .74, max: 2.8, tall: .66, sill: .6, kind: 'casement', nx: 4, ny: 3, head: 'arch', reveal: .3 }); break;
    case 'industrial': s.wall = r.chance(.6) ? { layer: 'stone-ashlar', tint: [1.3, 1.22, 1.05], dirt: .35 } : stock; /* faience garages and works, not sheds: this is the West End */ s.trim = { layer: 'concrete', tint: [.9, .9, .9], dirt: .6 }; s.gf = s.wall; s.storeys = [1]; s.bay = 4; s.ground = 'plain'; s.office = 1; s.frame = [.05, .065, .06]; s.bands = 'all'; s.win = () => ({ share: .74, max: 3, tall: .52, sill: 1.05, kind: 'fixed', nx: 5, ny: 4, head: 'none', reveal: .1 }); break;
    case 'landmark': s.strip = r.chance(.5); s.wall = ashlar; s.trim = stone; s.gf = ashlar; s.cornice = 'heavy'; s.order = { from: 1, span: 2, round: true, every: 1 }; s.flood = .7; s.bay = 3.2; s.office = .6; s.win = () => sash({ share: .5, max: 1.5, tall: .66, sill: .6, nx: 2, ny: 3, head: 'architrave', reveal: .3 }); break;
  }
  if (style === 'georgian-brick' || style === 'victorian-brick') { const g = r.f(); s.gf = g < .5 ? stucco : g < .8 ? s.wall : { ...stucco, tint: r.pick(PAINT) }; }
  return s;
}

/** One house of a terrace that the map draws as a single building: its own brick or paint, its own sashes, its own arches. */
export function vary(s: Spec, seed: number, i: number): Spec {
  const r = new Rng(seed * 53 + i * 7331), stock: Skin = { layer: 'brick-stock', tint: clay(r, .72, 1.12), dirt: r.r(.2, .7) }, dark: Skin = { layer: 'brick-dark', tint: k([1, 1, 1], r.r(1, 1.7)), dirt: .3 }, paint: Skin = { layer: 'brick-painted', tint: r.pick(PAINT), dirt: r.r(.12, .5) };
  const keep = r.chance(.35), wall = keep ? s.wall : r.w([[stock, 5], [paint, 3], [dark, 1], [s.wall, 1.5]]), six = r.chance(.7), hd = r.w<Head | null>([[null, 4], ['gauged', 4], ['soldier', 1.5], ['lintel', 1]]), dy = r.r(-.1, .12), frame: RGB = r.chance(.14) ? BLACK : W, nx = six ? 3 : 2;
  return { ...s, wall, frame, gf: s.gf === s.wall ? wall : r.chance(.5) ? s.gf : { ...s.gf, tint: r.pick([W, CREAM, [.7, .69, .65], wall.layer === 'brick-painted' ? wall.tint : W] as RGB[]) }, win: (f, n) => { const w = s.win(f, n); return { ...w, nx: w.nx > 1 && w.kind === 'sash' ? nx : w.nx, ny: w.kind === 'sash' ? (six ? (f === n - 1 && n > 3 ? 2 : 4) : 2) : w.ny, head: hd && (w.head === 'gauged' || w.head === 'soldier' || w.head === 'lintel') ? hd : w.head, sill: Math.max(.12, w.sill + dy) }; } };
}

/** Heights of the storeys: floor levels above the base, ending at the wall head. */
export function storeyLines(b: Building, s: Spec): number[] {
  const H = Math.max(2.6, b.eaves - b.base), top = s.cornice === 'none' ? 0 : s.parapet, use = Math.max(2.4, H - top); let n = Math.max(1, b.levels || Math.round(use / 3.3)); const avg = use / n; const grand = s.ground === 'arcade' || s.curtain || b.style === 'church' || b.style === 'industrial'; if (avg < 2.45 || avg > (grand ? 4.7 : 3.72)) n = Math.max(1, Math.round((use - (grand ? 1.2 : .8)) / (grand ? 3.75 : 3.12)));
  const w = Array.from({ length: n }, (_, i) => s.storeys[Math.min(i, s.storeys.length - 1)]), t = w.reduce((a, c) => a + c, 0), y = [0]; let gf = (w[0] / t) * use; if (n > 1) gf = Math.min(5.2, Math.max(gf, Math.min(3.5, use / n + .9))); y.push(gf); const rest = t - w[0]; for (let i = 1; i < n; i++) y.push(y[i] + ((use - gf) * w[i]) / rest); return y;
}
