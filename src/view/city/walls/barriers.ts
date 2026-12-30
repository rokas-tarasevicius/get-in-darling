import type { Prop } from '../../../contracts/tile';
import { BARRIERS } from '../../../map/barriers';
import { F } from '../kit/geo';
import { BRIDGES, post } from './bridges';
import { extrude, hash2, m, on, skin, stand, type P2, type Site, type Skin } from './kit';
import type { Run } from './runs';

/**
 * Along the kerbs of the bridges, as photographed in 2022 to 2025. Rail: a sloping steel foot, knee high, with a box beam on short posts above it, once painted
 * the colour of sand. Bollards: square black posts with ribs all the way up, a stride apart on Westminster Bridge, on a pale strip between the cycle track and the road. Stones: the pale kerb blocks that part the
 * blue cycle track from the road on Southwark Bridge.
 */
const SAND: Skin = m('metal-paint', .31, .262, .195, .8, 1), BEAM: Skin = m('metal-paint', .40, .355, .275, .65, .85), RUST: Skin = m('metal-paint', .16, .11, .075, .8, 1.1), BLACK: Skin = m('metal-paint', .036, .037, .04, .5, .9), PALE: Skin = m('concrete', .92, .88, .82, .55), PINK: Skin = m('granite', 1.12, .98, .86, .5, 1.3);
const FOOT: P2[] = [[.24, -.16], [.24, .07], [.155, .40], [.12, .44], [-.12, .44], [-.155, .40], [-.24, .07], [-.24, -.16]], LONG = F.pz | F.nz | F.py | F.ny, /** Height of the strip the bollards stand on. */ STRIP = .1;

export function barriers(site: Site): void {
  for (const { kind, bridge, pts: p } of BARRIERS) {
    if (kind === 'lamps') { const b = BRIDGES.find((q) => q.name === bridge)!, l = b.lamp!, e = p.length - 3, h = Math.atan2(p[e] - p[0], p[2] - p[e + 2]); if (!b.model) for (let i = 0; i < p.length; i += 3) if (Math.floor(p[i] / 256) === site.i && Math.floor(p[i + 2] / 256) === site.j) post(site, { kind: l.kind as Prop['kind'], x: p[i], y: p[i + 1], z: p[i + 2], heading: h + (l.kind === 'lamp-blackfriars' ? 0 : Math.PI / 2), variant: 0 }, l.height, l.kelvin, l.power * 1.5, p[i + 1]); continue; }
    const n = p.length / 3, r: Run = { kind: 'wall', x: [], z: [], lo: [], hi: [], in: [], thick: 0, s: [0], ring: false }; for (let i = 0; i < n; i++) { r.x.push(p[i * 3]); r.z.push(p[i * 3 + 2]); for (const l of [r.lo, r.hi, r.in]) l.push(p[i * 3 + 1]); if (i) r.s.push(r.s[i - 1] + Math.hypot(r.x[i] - r.x[i - 1], r.z[i] - r.z[i - 1])); }
    const L = r.s[n - 1], bay = kind === 'stones' ? 3.05 : 6, count = Math.round(L / bay);
    for (let i = 0; i < count; i++) {
      const u = (L * i) / count, v = (L * (i + 1)) / count, A = on(r, u), B = on(r, v), x = (A.x + B.x) / 2, z = (A.z + B.z) / 2; if (Math.floor(x / 256) !== site.i || Math.floor(z / 256) !== site.j) continue; const k = hash2(Math.round(x), Math.round(z)), first = i === 0, last = i === count - 1;
      if (kind === 'stones' && i % 9 === 8) continue; // a gap to step through
      stand(site, r, u, v, A.in, B.in, Math.max(A.in, B.in) + 1.1, (g, lod, w) => {
        if (kind === 'stones') { skin(g, PINK); if (lod) g.box(.02, -.14, -.23, w - .02, .15, .23, F.all & ~F.ny); else g.bevel(.015, -.14, -.23, w - .015, .16, .23, .025); return; }
        if (kind === 'bollards') {
          skin(g, PALE); g.box(0, -.12, -.3, w, STRIP, .3, i === 0 || i === count - 1 ? F.all & ~F.ny : LONG); skin(g, BLACK); const q = Math.round(w / 1.52); for (let j = 0; j < q; j++) {
            const c = ((j + .5) * w) / q, lean = lod ? 0 : (hash2(c * 7 + i, k) - .5) * .03; if (lod === 2) { g.box(c - .085, STRIP, -.085, c + .085, 1.02 + STRIP, .085, F.all & ~F.ny); continue; } g.push().move(c, STRIP, 0); g.rotZ(lean); g.box(-.078, 0, -.078, .078, .97, .078, F.px | F.nx | F.pz | F.nz); if (!lod) for (let y = .30; y < .95; y += .056) g.box(-.09, y, -.09, .09, y + .03, .09); const t = .97, a = .09; for (const f of [[[-a, t, a], [a, t, a]], [[a, t, a], [a, t, -a]], [[a, t, -a], [-a, t, -a]], [[-a, t, -a], [-a, t, a]]] as [number, number, number][][]) g.poly([...f, [0, 1.05, 0]]); g.pop();
          } return;
        }
        const tone = .9 + .2 * k, sand: Skin = { ...SAND, tint: [SAND.tint[0] * tone, SAND.tint[1] * tone * (.97 + .05 * k), SAND.tint[2] * tone * (.94 + .1 * k)] }, beam: Skin = { ...BEAM, tint: [BEAM.tint[0] * tone, BEAM.tint[1] * tone, BEAM.tint[2] * tone] };
        skin(g, sand); if (lod === 2) { g.box(0, -.1, -.18, w, .42, .18, LONG); skin(g, beam); g.box(0, .84, -.08, w, 1, .08, LONG); return; } extrude(g, FOOT, 0, w, first || last); skin(g, beam); g.box(0, .835, -.085, w, 1.0, .085, first || last ? F.all : LONG);
        const q = 4; skin(g, RUST); for (let j = 0; j < q; j++) { const c = ((j + .5) * w) / q; g.box(c - .035, .43, -.055, c + .035, .84, .055, F.px | F.nx | F.pz | F.nz); }
        if (lod) return; for (const s of [-1, 1]) { /* the joint between two lengths, bolted with a plate */ const z0 = s * .087; skin(g, beam); g.box(0, .86, Math.min(z0, z0 + s * .012), .34, .975, Math.max(z0, z0 + s * .012)); skin(g, RUST); g.box(.334, .835, Math.min(z0, z0 + s * .003), .35, 1, Math.max(z0, z0 + s * .003)); for (const c of [.08, .26]) for (const y of [.89, .945]) g.box(c - .012, y - .012, Math.min(z0, z0 + s * .02), c + .012, y + .012, Math.max(z0, z0 + s * .02)); }
        g.box(-.006, -.1, -.246, .006, .43, .246, F.pz | F.nz); g.box(-.006, .435, -.12, .008, .445, .12, F.py);
      });
    }
  }
}
