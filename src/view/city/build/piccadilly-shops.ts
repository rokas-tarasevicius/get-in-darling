import type { Front } from '../../../contracts/front';
import type { Building } from '../../../contracts/tile';
import { Rng } from '../kit/rng';
import { piece, type Site } from '../walls/kit';
import { screenSpill } from './landmark';
import { awning, seenShop, title } from './seen-shop';
import { branded } from './signed';
import type { ShopCtx } from './shop';

const LIGHTS = 153661809, PAVILION = 369245408, ROYAL = 290406000;

/** The GLB supplies the carved stone, arcades and fanlights. Keep the measured
 * shops, signs and canopies in the street, including their light on the road. */
export function piccadillyShops(site: Site, displaced: Building[], fronts: ReadonlyMap<number, Front[]>) {
  for (const b of displaced) {
    if (b.id === LIGHTS) screenSpill(b, site);
    if (b.id !== LIGHTS && b.id !== PAVILION && b.id !== ROYAL) continue;
    for (const f of fronts.get(b.id) ?? []) {
      // All three runs are straight. The map subdivides some of them at a door.
      const r = b.rings[0], first = 2 * f.edges[0], last = (2 * f.edges[f.edges.length - 1] + 2) % r.length;
      const dx = r[last] - r[first], dz = r[last + 1] - r[first + 1], len = Math.hypot(dx, dz);
      if (len < .1 || f.length < .1) continue;
      const tx = dx / len, tz = dz / len, scale = len / f.length;
      const setback = b.id === LIGHTS ? .805 : b.id === PAVILION ? .425 : .39;
      const ox = r[first] - tz * setback, oz = r[first + 1] + tx * setback;
      for (const h of f.houses) for (const shop of h.ground.shops) {
        const x = (shop.x0 + shop.x1) * .5 * scale, X = ox + x * tx, Z = oz + x * tz;
        const y = site.at(X - tz * .4, Z + tx * .4)?.y ?? b.base;
        const q = branded(shop, h.ground.top);
        piece(site, X, Z, y + h.ground.top, (g, lod) => {
          const ctx: ShopCtx = {
            ox, oz, oy: y, tx: tx * scale, tz: tz * scale, key: `lm${b.id}_${first}_${shop.x0}`,
            ground: (u, v) => site.at(u, v)?.y ?? null, page: site.page, glows: lod === 2 ? site.glows : [],
            rooms(kind) {
              const ids = site.lib.byKind[kind] ?? site.lib.byKind.shop ?? [0], id = ids[b.seed % ids.length] ?? 0;
              return { id, avg: site.lib.avg[id] ?? [.4, .3, .2] };
            },
          };
          g.push().wall(ox - site.ox, y, oz - site.oz, tx, tz).scale(scale, 1, 1);
          if (b.id === LIGHTS) {
            // The chocolatier's gilt script is already modelled on each bay below the screen.
            if (q.awning) awning(g, lod, q.awning, ctx, 9, 23);
          } else if (b.id === PAVILION) {
            // These two name boards span the piers under the arched windows.
            const board: [number, number, number] = [.045, .036, .042];
            g.layer('metal-paint', { tint: board, rough: .42, dirt: .1 });
            g.box(q.x0, 2.73, -.53, q.x1, 3.37, 0);
            title(g, site.page, q, { text: q.name, x0: q.x0 + .2, x1: q.x1 - .2, y0: 2.85, y1: 3.24,
              face: 'sans', colour: '#ffefd5', lit: true }, board, 0, 9, 24);
          } else {
            // Timber returns meet the hotel behind each recessed window.
            g.layer('wood-paint', { tint: [.11, .096, .08], dirt: .3, rough: .53 });
            g.box(q.x0, -.8, -.6, q.x1, 0, 0);
            for (const edge of [q.x0, q.x1 - .05]) g.box(edge, -.01, -.55, edge + .05, h.ground.top, -.015);
            seenShop(g, lod, q, h.ground.top, new Rng(b.seed + first), ctx, [.76, .71, .62]);
          }
          g.pop();
        });
      }
    }
  }
}
