import { F, type Geo } from '../kit/geo';
import { AXES, type Axis } from './bridges';
import { m, paint, piece, skin, type Lod, type Site } from './kit';

/** What stands above the decks of Chelsea and Albert Bridge: towers, chains, hangers and stays. The rest of those two is in `bridges.ts`. */
type P3 = [number, number, number];
const WHITE = paint(0xe6e4dc, .45, .8), RED = paint(0x7c2028, .45, .7), IVORY = paint(0xe8e4d6, .4, .8), SEA = paint(0xa9c4b4, .4, .8), ROSE = paint(0xddb4a4, .4, .85);
const DEFS = [{ name: 'Chelsea', side: 8.7, high: 17.5, draw: chelsea }, { name: 'Albert', side: 8.4, high: 20, draw: albert }] as const;

export function superstructures(site: Site, deckAt: (x: number, z: number) => number | null): void {
  for (const d of DEFS) {
    const a = AXES.find((q) => q.b.name === d.name)!; if (a.b.model) continue; const mid = (a.at[0] + a.at[1]) / 2;
    /** Height of the deck: a gentle hump from bank to bank, read at three places. */ const y0 = deckAt(a.x + a.tx * mid, a.z + a.tz * mid);
    for (let t = a.from; t < a.to; t += 12) { const e = Math.min(a.to, t + 12), x = a.x + (a.tx * (t + e)) / 2, z = a.z + (a.tz * (t + e)) / 2; if (Math.floor(x / 256) !== site.i || Math.floor(z / 256) !== site.j) continue;
      const near = (q: number): number => deckAt(a.x + a.tx * q, a.z + a.tz * q) ?? y0 ?? 11, h0 = near(t), h1 = near(e), at = (q: number): number => h0 + ((h1 - h0) * (q - t)) / (e - t); piece(site, x, z, h0 + d.high, (g, lod) => { g.push().wall(a.x - site.ox, 0, a.z - site.oz, a.tx, a.tz); d.draw(g, lod, a, t, e, d.side, at); g.pop(); }); }
  }
}
/** Height of a hanging chain above the deck: `top` at the towers, `low` in the middle, down to the deck at the banks. */
function chain(a: Axis, q: number, top: number, low: number): number { const [p, r] = a.at, c = (p + r) / 2, h = (r - p) / 2; if (q >= p && q <= r) return low + (top - low) * ((q - c) / h) ** 2; const o = q < p ? (q - a.from) / (p - a.from) : (a.to - q) / (a.to - r); return 1 + (top - 1) * Math.max(0, o) ** 1.35; }
const rod = (g: Geo, lod: Lod, a: P3, b: P3, r: number): void => g.bar(...a, ...b, lod === 2 ? r * 1.6 : r, lod === 0 ? 6 : 3);

function chelsea(g: Geo, lod: Lod, a: Axis, t: number, e: number, side: number, at: (q: number) => number): void {
  const top = 15.8; for (const s of [-side, side]) {
    // riveted girder between road and footway, with a sloping back
    skin(g, WHITE); const y = at(t), y1 = at(e); for (const [o, h, d] of [[0, 1.02, .16], [0, .1, .42]] as const) { g.push(); g.m[1] = (y1 - y) / (e - t); g.box(t, y - g.m[1] * t + .05, s - d + o, e, y - g.m[1] * t + h, s + d + o, F.pz | F.nz | F.py); g.pop(); }
    if (lod === 0) for (let q = Math.ceil(t / 1.5) * 1.5; q < e; q += 1.5) g.box(q - .04, at(q) + .1, s - .24, q + .04, at(q) + .98, s + .24, F.pz | F.nz | F.px | F.nx);
    for (let q = t; q < e - .01; q += 4) { const r = Math.min(e, q + 4); skin(g, RED); rod(g, lod, [q, at(q) + chain(a, q, top, 2.2), s], [r, at(r) + chain(a, r, top, 2.2), s], .15); skin(g, WHITE); const c = chain(a, q, top, 2.2); if (c > 1.6 && Math.min(Math.abs(q - a.at[0]), Math.abs(q - a.at[1])) > 2) { if (lod < 2) { for (const w of [-.16, .16]) rod(g, lod, [q + w, at(q) + 1, s], [q + w, at(q) + c, s], .035); g.lathe([[.22, at(q) + .9], [.2, at(q) + 1.3], [.07, at(q) + 1.75]], 8, q, s); } else rod(g, lod, [q, at(q) + 1, s], [q, at(q) + c, s], .06); } }
    for (const p of a.at) if (p >= t && p < e) { const h = at(p); skin(g, WHITE); for (const k of [-1, 1]) { const w0 = .95, w1 = .62; g.poly([[p + k * w0, h - 1, s + k * .62], [p + k * w0, h - 1, s - k * .62], [p + k * w1, h + top + .6, s - k * .5], [p + k * w1, h + top + .6, s + k * .5]]); g.poly([[p + k * w0, h - 1, s - k * -.62], [p + k * w1, h + top + .6, s + k * .5], [p - k * w1, h + top + .6, s + k * .5], [p - k * w0, h - 1, s + k * .62]]); } g.box(p - .85, h + top + .5, s - .68, p + .85, h + top + .95, s + .68); g.lathe([[.3, h + top + .95], [.34, h + top + 1.2], [.1, h + top + 1.7], [0, h + top + 2.1]], 8, p, s); if (lod < 2) for (const y2 of [.4, 3.6, 7.6, 11.6]) { const u = y2 / top, w = .95 - .33 * u; g.box(p - w - .05, h + y2, s - .67 + .1 * u, p + w + .05, h + y2 + .16, s + .67 - .1 * u); } }
  }
}
function albert(g: Geo, lod: Lod, a: Axis, t: number, e: number, side: number, at: (q: number) => number): void {
  const top = 16.2; for (const s of [-side, side]) {
    for (let q = t; q < e - .01; q += 4) { const r = Math.min(e, q + 4); skin(g, IVORY); rod(g, lod, [q, at(q) + chain(a, q, top, 4.2), s], [r, at(r) + chain(a, r, top, 4.2), s], .11); if (lod < 2) { rod(g, lod, [q, at(q) + .3, s], [q, at(q) + chain(a, q, top, 4.2), s], .032); g.sphere(q, at(q) + chain(a, q, top, 4.2), s, .2, 6); } }
    for (const p of a.at) {
      // straight stays from the tower heads down to the deck, eight to a side: each tile draws those that land in it
      for (const k of [-1, 1]) for (let i = 1; i <= 4; i++) { const q = p + k * (5 + i * 8.2); if (q < t || q >= e || q < a.from || q > a.to) continue; skin(g, IVORY); const y0 = at(q) + .4, y1 = at(q) + top - .6 - i * .5, dx = p - q, L = Math.hypot(dx, y1 - y0); g.push().move(q, y0, s).rotZ(Math.atan2(y1 - y0, dx)); g.box(0, -.13, -.06, L, .13, .06); g.pop(); }
      if (p < t || p >= e) continue; const h = at(p), n = lod === 0 ? 12 : lod === 1 ? 7 : 5; // the tower: a stout fluted shaft in a ring of eight thin ones, bound by collars, under a lantern of open ironwork
      skin(g, IVORY); g.lathe([[.62, h - 2], [.62, h + .9], [.46, h + 1.1], [.42, h + top - 2.4], [.6, h + top - 2], [.6, h + top - 1.6]], n, p, s); if (lod < 2) { skin(g, SEA); for (let k = 0; k < 8; k++) { const b = (k / 8) * Math.PI * 2; g.cyl(p + Math.sin(b) * .98, s + Math.cos(b) * .98, h - 2, h + top - 2, .11, .09, 6, false); } skin(g, ROSE); for (const y of [.5, 4.6, 8.8, 12.6]) g.lathe([[1.1, h + y], [1.16, h + y + .05], [1.16, h + y + .28], [1.1, h + y + .33], [.4, h + y + .36]], 16, p, s); }
      skin(g, IVORY); g.lathe([[.6, h + top - 2], [1.45, h + top - 1.5], [1.5, h + top - 1.2], [1.2, h + top - 1.1], [1.15, h + top + .9], [1.35, h + top + 1], [1.35, h + top + 1.3], [.55, h + top + 2.3], [.2, h + top + 2.7], [.26, h + top + 3], [0, h + top + 3.7]], n, p, s); if (!lod) { skin(g, m('plain', .05, .06, .06)); for (let k = 0; k < 8; k++) { const b = (k / 8) * Math.PI * 2; g.push().move(p, 0, s).rotY(b).move(0, h + top - .7, 1.17); g.rect(-.24, 0, .24, 1.35, .01); g.pop(); } }
    }
  }
}
