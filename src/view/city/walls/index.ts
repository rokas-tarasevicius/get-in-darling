import earcut from 'earcut';
import { GroundMat, type Lamp, type Prop, type TileData } from '../../../contracts/tile';
import type { Glow, TextPage } from '../build/shop';
import { wanted } from '../signs/book';
import { F, type Geo } from '../kit/geo';
import { hash, hyp } from '../kit/rng';
import { cardOf } from '../build/card';
import { bridgeAt, ghosts, masts, overDrop, ownLamps, riverDeep, riverParapet, row, wall } from './bridges';
import { bays, legs, m, on, piece, skin, split, stand, type Lib, type Lod, type Piece, type Site } from './kit';
import { PARAPETS } from './parapets';
import { barriers } from './barriers';
import { blackfriars, memorial } from './clad';
import { basin, garden, hedge } from './gardens';
import { INTERNATIONAL, international } from './international';
import { bank, riverWall } from './river';
import { abutment, foot, soffits, span, viaduct } from './rail';
import type { Found, Run } from './runs';
import { landmarkWalls } from './landmark';
import { superstructures } from './suspended';
import { entrancesNear, entrancesOf, parted, stations } from '../stations';
import { cut, portal, tunnel } from './tunnels';
import { findVaults, under, vault } from './vaults';

export { findRuns, type Found } from './runs';
export { underCover } from './shade';
/** All walls of one 64 m cell: they change level of detail together, like a building. */
export interface Chunk { cell: number; x: number; z: number; r: number; top: number; draw(g: Geo, lod: Lod): void }
export interface WallPlan { chunks: Chunk[]; props: Prop[]; lamps: Lamp[]; /** Buildings, by number, that are really railway arches: the viaduct shows them. */ arches: ReadonlySet<number> }

/** A splinter of street that the map hangs over the south ramp of the Strand underpass. */
const SLIVER = (x: number, z: number): boolean => x > 645.9 && x < 650.5 && z > -773.6 && z < -765;

/** Decides what every wall, bridge and viaduct of a tile is made of and who draws it. Nothing is drawn yet. */
export function planWalls(t: TileData, found: Found, at: Site['at'], lib: Lib, page: TextPage, glows: Glow[], /** Has somebody measured this building from photographs? Then it stays. */ seen: (id: number) => boolean = () => false, displaced: TileData['buildings'] = [], add?: (site: Site) => void): WallPlan {
  const ox = t.i * 256, oz = t.j * 256, site: Site = { i: t.i, j: t.j, ox, oz, lib, page, glows, pieces: [], props: [], lamps: [], firms: [], at, beside: neighbours(t) }, arches = inArches(t, site, seen);
  add?.(site); found.runs = parted(found.runs, entrancesNear(t));
  if (displaced.length) landmarkWalls(found, displaced, b => floor(site, b.rings[0], i => b.foot?.[i] ?? b.base));
  const ends = new Set<string>(), key = (x: number, z: number): string => `${Math.round(x * 4)},${Math.round(z * 4)}`; for (const r of found.runs) if (r.kind === 'viaduct' || r.kind === 'span') for (const i of [0, r.x.length - 1]) ends.add(key(r.x[i], r.z[i]));
  const { vaults, used } = findVaults(site, found.runs); for (const v of vaults) vault(site, v);
  for (const r of found.runs) if (!used.has(r) && !(SLIVER(r.x[0], r.z[0]) && r.lo[0] > 14.2 && r.x.length < 5)) one(site, r, (q) => [0, q.x.length - 1].some((i) => ends.has(key(q.x[i], q.z[i]))));
  // a sliver of ceiling with open road on both sides of it is a slip of the map: the island between two ramps
  const P = t.ground.position, T = found.under.tris, keep: number[] = []; for (let i = 0; i < T.length; i += 3) { const [a, b, c] = [T[i] * 3, T[i + 1] * 3, T[i + 2] * 3], x = (P[a] + P[b] + P[c]) / 3, y = (P[a + 1] + P[b + 1] + P[c + 1]) / 3, z = (P[a + 2] + P[b + 2] + P[c + 2]) / 3; let open = 0; for (let k = 0; k < 8; k++) { const q = at(x + Math.sin(k * .785) * 3.6, z + Math.cos(k * .785) * 3.6); if (q && q.y < y - 2.5 && q.mat !== GroundMat.Water) open++; } if ((open < 4 || Math.abs(P[a + 1] - P[b + 1]) > 9) && !SLIVER(x, z)) keep.push(T[i], T[i + 1], T[i + 2]); } found.under.tris = keep;
  soffits(site, found, t.ground.position, ((own) => (x: number, z: number, y: number) => (bridgeAt(x, z, 0) || bridgeAt(x, z, 0, true) || under(vaults, x, z) ? null : own(x, z, y)))(owner(found.runs)));
  const deckAt = (x: number, z: number): number | null => { const q = at(x, z); return q && q.mat !== GroundMat.Water ? q.y : null; }; riverDeep(site, deckAt);
  ghosts(site); masts(site); barriers(site); superstructures(site, deckAt); stations(site, entrancesOf(t));
  const cells = new Map<number, Piece[]>(); for (const p of site.pieces) { const l = cells.get(p.cell); if (l) l.push(p); else cells.set(p.cell, [p]); }
  const chunks = [...cells].map(([cell, l]): Chunk => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, top = -1e9; for (const p of l) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); top = Math.max(top, p.top); } return { cell, x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: hyp(x1 - x0, z1 - z0) / 2 + 4, top, draw: (g, lod) => { for (const p of l) p.draw(g, lod); } }; });
  return { chunks, props: site.props, lamps: site.lamps, arches };
}
/** Paving where such a building stood: the map has no ground under buildings. */
function floor(site: Site, r: Float32Array, y: (i: number) => number): void { const t = earcut(Array.from(r)), n = r.length / 2; let x = 0, z = 0, top = -1e9; for (let i = 0; i < n; i++) { x += r[i * 2] / n; z += r[i * 2 + 1] / n; top = Math.max(top, y(i)); } piece(site, x, z, top, (g) => { skin(g, m('footway-asphalt', 1.2, 1.2, 1.18, .3)); const id = Array.from({ length: n }, (_, i) => g.v(r[i * 2] - site.ox, y(i) + .01, r[i * 2 + 1] - site.oz, 0, 1, 0, r[i * 2], r[i * 2 + 1])); for (let i = 0; i < t.length; i += 3) { const [a, b, c] = [t[i], t[i + 1], t[i + 2]], up = (r[b * 2 + 1] - r[a * 2 + 1]) * (r[c * 2] - r[a * 2]) - (r[b * 2] - r[a * 2]) * (r[c * 2 + 1] - r[a * 2 + 1]); if (up >= 0) g.tri(id[a], id[b], id[c]); else g.tri(id[a], id[c], id[b]); } }); }
const PUBLIC: ReadonlySet<string> = new Set(['landmark', 'church', 'edwardian-baroque', 'interwar-stone', 'portland-commercial', 'station']), OFFICE: ReadonlySet<string> = new Set(['glass-tower', 'modern-glass', 'postwar-office', 'postwar-concrete']);
/** Stone goes with monuments, churches and government, brick with houses. The closest thing decides. */
function neighbours(t: TileData): Site['beside'] {
  const near: [number, number, 'public' | 'office' | 'home', number][] = t.buildings.flatMap((b) => { const r = b.rings[0], k = b.hero || PUBLIC.has(b.style) ? 'public' as const : OFFICE.has(b.style) ? 'office' as const : 'home' as const; return Array.from({ length: r.length / 2 }, (_, i): [number, number, 'public' | 'office' | 'home', number] => [r[i * 2], r[i * 2 + 1], k, 0]); }); for (const p of t.props) if (p.kind === 'statue' || p.kind === 'fountain') near.push([p.x, p.z, 'public', 14]);
  return (x, z) => { let d = 55, k: 'public' | 'office' | 'home' = 'home'; for (const [a, b, q, bonus] of near) { const e = Math.max(0, hyp(a - x, b - z) - bonus); if (e < d) { d = e; k = q; } } return k; };
}
/** Blackfriars station where it stands on the bridge: `bridges.ts` draws it. Its entrance on the South Bank has the same number on its card, and stands on the ground. */
const STATIONS: ReadonlySet<number> = new Set([287135180, 287135182]);
/** Foot of a pier in the water, where the map had a building and so has no river. */
function plinth(site: Site, r: Float32Array): void { const n = r.length / 2, t = earcut(Array.from(r)); let x = 0, z = 0; for (let i = 0; i < n; i++) { x += r[i * 2] / n; z += r[i * 2 + 1] / n; } piece(site, x, z, 3, (g) => { skin(g, m('stone-ashlar', .3, .29, .25, .6)); const id = Array.from({ length: n }, (_, i) => g.v(r[i * 2] - site.ox, 2.9, r[i * 2 + 1] - site.oz, 0, 1, 0, r[i * 2], r[i * 2 + 1])); for (let i = 0; i < t.length; i += 3) { const [a, b, c] = [t[i], t[i + 1], t[i + 2]], up = (r[b * 2 + 1] - r[a * 2 + 1]) * (r[c * 2] - r[a * 2]) - (r[b * 2] - r[a * 2]) * (r[c * 2 + 1] - r[a * 2 + 1]); if (up >= 0) g.tri(id[a], id[b], id[c]); else g.tri(id[a], id[c], id[b]); } let area = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += r[i * 2] * r[j * 2 + 1] - r[j * 2] * r[i * 2 + 1]; } for (let i = 0; i < n; i++) { const j = (i + 1) % n, [p, q] = area < 0 ? [i, j] : [j, i], ax = r[p * 2], az = r[p * 2 + 1], dx = r[q * 2] - ax, dz = r[q * 2 + 1] - az, L = hyp(dx, dz); if (L < .02) continue; g.push().wall(ax - site.ox, 0, az - site.oz, dx / L, dz / L); wall(g, L, .8, 2.9, .8, 2.9, 0, .6, .9); g.pop(); } }); }
/** The map draws many railway arches as buildings. Those that lie under the tracks give way, and hand their tenants to the arch they are in. */
function inArches(t: TileData, site: Site, seen: (id: number) => boolean): Set<number> {
  const out = new Set<number>(); t.buildings.forEach((b, n) => {
    const r = b.rings[0], m = r.length / 2; if (b.hero || seen(b.id)) return; if (INTERNATIONAL.has(b.id)) { out.add(n); international(site, b); return; } if (STATIONS.has(b.id) && (!cardOf(b) || cardOf(b)!.raised)) { out.add(n); return; } let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < m; i++) { x0 = Math.min(x0, r[i * 2]); x1 = Math.max(x1, r[i * 2]); z0 = Math.min(z0, r[i * 2 + 1]); z1 = Math.max(z1, r[i * 2 + 1]); }
    const inside = (x: number, z: number): boolean => { let c = false; for (let i = 0, j = m - 1; i < m; j = i++) if (r[i * 2 + 1] > z !== r[j * 2 + 1] > z && x < ((r[j * 2] - r[i * 2]) * (z - r[i * 2 + 1])) / (r[j * 2 + 1] - r[i * 2 + 1]) + r[i * 2]) c = !c; return c; }, step = Math.max(1.5, Math.min(5, hyp(x1 - x0, z1 - z0) / 12)); let all = 0, under = 0;
    for (let x = x0 + step / 2; x < x1; x += step) for (let z = z0 + step / 2; z < z1; z += step) if (inside(x, z)) { all++; const g = site.at(x, z); if (g && g.mat === GroundMat.Gravel && g.y > b.base + 2.6 && b.eaves < g.y + 3.2) under++; }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, R = hyp(x1 - x0, z1 - z0) / 2; if (R < 9 && (b.style === 'landmark' || !!bridgeAt(cx, cz, 0, true)) && (bridgeAt(cx, cz, 0, true) || bridgeAt(cx, cz, 0) || Math.abs(cx - 1702) < 14) && nearRiver(site, cx, cz)) { out.add(n); plinth(site, r); return; } if (!all || under < all * .55 || b.style === 'station' || b.eaves - b.base > 16) return; out.add(n); floor(site, r, (i) => b.foot?.[i] ?? b.base); for (const s of b.shops) { const i = s.edge * 2, j = ((s.edge + 1) % m) * 2, L = hyp(r[j] - r[i], r[j + 1] - r[i + 1]) || 1, u = (s.from + s.to) / 2 / L; if (s.name && wanted(s.name)) site.firms.push({ x: r[i] + (r[j] - r[i]) * u, z: r[i + 1] + (r[j + 1] - r[i + 1]) * u, name: s.name, kind: s.kind }); }
  }); return out;
}
/** Street lamps of a tile without those that stand on a bridge with lamps of its own, and with ours. */
export function withLamps<T extends { lamps: Lamp[]; posts: Prop[] }>(lit: T, w: WallPlan): T { const keep = (p: { x: number; z: number }): boolean => !ownLamps(p.x, p.z); return { ...lit, lamps: [...lit.lamps.filter(keep), ...w.lamps], posts: [...lit.posts.filter(keep), ...w.props] }; }

/** A wall with sunken road close by on both sides stands on nothing: the island between two ramps. */
function hangs(site: Site, r: Run): boolean { let n = 0, all = 0; for (let i = 0; i + 1 < r.x.length; i++) { const dx = r.x[i + 1] - r.x[i], dz = r.z[i + 1] - r.z[i], L = hyp(dx, dz) || 1, x = (r.x[i] + r.x[i + 1]) / 2, z = (r.z[i] + r.z[i + 1]) / 2; all++; if ([3.4, -3.8].every((d) => { const g = site.at(x - (dz / L) * d, z + (dx / L) * d); return g && g.mat <= GroundMat.CycleLane && g.y < r.lo[i] - 2; })) n++; } return n > all * .5; }
/** Is there ballast behind the parapet? Otherwise it is the street over a tunnel mouth. */
function tracks(site: Site, r: Run): boolean { let n = 0, all = 0; for (let i = 0; i + 1 < r.x.length; i++) { const dx = r.x[i + 1] - r.x[i], dz = r.z[i + 1] - r.z[i], L = hyp(dx, dz) || 1, g = site.at((r.x[i] + r.x[i + 1]) / 2 + (dz / L) * .8, (r.z[i] + r.z[i + 1]) / 2 - (dx / L) * .8); if (!g) continue; all++; if (g.mat === GroundMat.Gravel) n++; } return !all || n > all * .3; }
/** Over the water, or over the strip of shore the last span also crosses. */
function nearRiver(site: Site, x: number, z: number): boolean { for (const [a, b] of [[0, 0], [9, 0], [-9, 0], [0, 9], [0, -9], [26, 0], [-26, 0], [0, 26], [0, -26]]) { const g = site.at(x + a, z + b); if (g?.mat === GroundMat.Water && g.y < 2.5) return true; } return false; }
/** Is there water at the foot of a wall? Away from it nothing is slimy. */
function shore(site: Site, r: Run): boolean { for (let i = 0; i + 1 < r.x.length; i++) { const dx = r.x[i + 1] - r.x[i], dz = r.z[i + 1] - r.z[i], L = hyp(dx, dz) || 1; for (const d of [.8, -.8, 3, -3]) if (site.at((r.x[i] + r.x[i + 1]) / 2 - (dz / L) * d, (r.z[i] + r.z[i + 1]) / 2 + (dx / L) * d)?.mat === GroundMat.Water) return true; } return false; }
/** The nearest run that can own a piece of ceiling. */
function owner(runs: readonly Run[]): (x: number, z: number, y: number) => { run: Run; dir: number } | null {
  const S: { x: number; z: number; y: number; run: Run; dir: number }[] = []; for (const run of runs) { const k = run.kind; if (k !== 'span' && k !== 'tunnel' && k !== 'parapet' && k !== 'foot' && k !== 'viaduct') continue; for (let i = 0; i + 1 < run.x.length; i++) S.push({ x: (run.x[i] + run.x[i + 1]) / 2, z: (run.z[i] + run.z[i + 1]) / 2, y: k === 'tunnel' ? run.hi[i] : k === 'viaduct' ? run.in[i] - 1.5 : run.lo[i], run, dir: (Math.atan2(run.z[i + 1] - run.z[i], run.x[i + 1] - run.x[i]) + Math.PI) % Math.PI }); }
  return (x, z, y) => { let b = 1e9, o: (typeof S)[number] | null = null; for (const s of S) { const d = (s.x - x) ** 2 + (s.z - z) ** 2 + ((s.y - y) * 9) ** 2; if (d < b) { b = d; o = s; } } return o && b < 3600 ? o : null; };
}

function one(site: Site, r: Run, touches: (r: Run) => boolean): void {
  const n = r.x.length >> 1, x = r.x[n], z = r.z[n];
  switch (r.kind) {
    case 'parapet': { const a = bridgeAt(x, z); if (a) { riverParapet(site, r, a); return; } for (const p of overDrop(site, r)) roadBridge(site, p); return; }
    case 'wall': if (memorial(site, r) || blackfriars(site, r)) return; /* the map has the parapets of Westminster Bridge a second time, as walls that wade through the river under them */ for (const p of split(r, (px, pz) => bridgeAt(px, pz, 0)?.b.name === 'Westminster')) if (!p.is && !hangs(site, p.run) && !riverWall(site, p.run)) garden(site, p.run); return;
    case 'hedge': hedge(site, r); return; case 'viaduct': case 'span': for (const p of split(r, (px, pz) => { const a = bridgeAt(px, pz, 0, true); return a && nearRiver(site, px, pz) ? a : null; })) { if (p.is) riverParapet(site, p.run, p.is); else if (r.kind === 'span') span(site, p.run); else if (tracks(site, p.run)) viaduct(site, p.run); else if (!hangs(site, p.run)) portal(site, p.run); } return; case 'foot': if (!hangs(site, r) || r.s[r.s.length - 1] > 6) foot(site, r); return; case 'cut': cut(site, r); return; case 'tunnel': tunnel(site, r); return;
    default: { const wet = r.hi.every((y, i) => y - r.lo[i] < 1.3) && [.8, -.8].some((d) => { const i = Math.min(r.x.length - 2, n), dx = r.x[i + 1] - r.x[i], dz = r.z[i + 1] - r.z[i], L = hyp(dx, dz) || 1, g = site.at((r.x[i] + r.x[i + 1]) / 2 - (dz / L) * d, (r.z[i] + r.z[i + 1]) / 2 + (dx / L) * d); return g?.mat === GroundMat.Water; }); if (wet) { basin(site, r); return; } const flat = r.lo.every((y) => Math.abs(y - r.lo[0]) < .011), deep = Math.max(...r.hi.map((y, i) => y - r.lo[i])); if (flat && Math.abs(r.lo[0] - 1) < .05) { bank(site, r); return; } if (deep > 2.4 && touches(r)) { abutment(site, r); return; } if (flat && deep < 6 && shore(site, r)) { bank(site, r); return; } if (deep > 2.4) { abutment(site, r); return; } plain(site, r); }
  }
}
/** A road over a railway, a canal or another road. */
function roadBridge(site: Site, r: Run): void {
  const k = r.x.length >> 1, x = r.x[k], z = r.z[k], fly = x < -500 && x > -900 && z < -2230 && z > -2500 || x < -2600 && z > -2000 && z < -1560 || x > 2560 && z > 760 && z < 1300 && x < 3300 || x < -4900 && z > 1300 && z < 1600 || x > 1700 && x < 2060 && z > -960 && z < -780, P = x > 560 && x < 760 && z < -700 && z > -1300 ? PARAPETS.ramp : fly ? PARAPETS.flyover : x > 1440 && x < 1640 && z > -1610 && z < -1490 ? PARAPETS.holborn : x > -3150 && x < -2980 && z > -260 && z < -80 ? PARAPETS.balustrade : hash(Math.round(x / 50), Math.round(z / 50), 8) < .22 ? PARAPETS.plate : PARAPETS.brick;
  for (const l of legs(r)) { row(site, l, P); for (const [u, v] of bays(l, 6)) { const A = on(r, u), B = on(r, v), solid = A.in - A.lo > 1.6; stand(site, r, u, v, 0, 0, A.in, (g, lod, w) => { skin(g, P.edge); wall(g, w, A.lo, A.in - .1, B.lo, B.in - .1, .01, solid ? .8 : .6); if (lod < 2) { skin(g, P.trim); g.push(); g.m[1] = (B.in - A.in) / w; g.box(0, A.in - .34, 0, w, A.in - .1, .12, F.pz | F.py | F.ny); if (!solid && P !== PARAPETS.flyover) g.box(0, A.lo, 0, w, A.lo + .12, .16, F.pz | F.py | F.ny); g.pop(); } }); } }
}
/** Low edges nobody has a name for: ramps, steps, the rims of basins. */
function plain(site: Site, r: Run): void { const s = m('concrete', .85, .85, .82, .42); for (const l of legs(r)) for (const [u, v] of bays(l, 6)) { const A = on(r, u), B = on(r, v); stand(site, r, u, v, 0, 0, Math.max(A.hi, B.hi), (g, _l, w) => { skin(g, s); wall(g, w, A.lo, A.hi, B.lo, B.hi); if (Math.abs(A.in - A.hi) > .02) { const T = -.02; g.push(); g.wall(g.m[9] + g.m[0] * w + g.m[6] * T, 0, g.m[11] + g.m[2] * w + g.m[8] * T, -g.m[0], -g.m[2]); wall(g, w, B.in, B.hi, A.in, A.hi); g.pop(); } }); } }
