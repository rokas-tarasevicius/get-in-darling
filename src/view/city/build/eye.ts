import type { TileData } from '../../../contracts/tile';
import type { Geo } from '../kit/geo';
import westminster from '../sites/westminster';

const eye = westminster.find(site => site.id === 'london-eye')!;
const parts = new Set(Object.values(eye.tiles).flat());

/** The distant skyline also shows while street tiles stream in. The bake calls
 * every spindle and cable a building. Extruding those polygons down to earth
 * would put a 135 m slab behind the turning wheel as its second tile loads.
 * Use the survey frame, axle and rim from london-eye.py in this pass too. */
export function eyeSkyline(g: Geo, t: TileData): TileData['buildings'] {
  if (t.i !== 2 || (t.j !== 0 && t.j !== -1)) return t.buildings;
  if (t.j === 0) {
    const a = 5.85 * Math.PI / 180;
    g.push().wall(604.1 - t.i * 256, 3.58 + 69.1, 56.8, Math.sin(a), -Math.cos(a));
    g.mat('iron-white');
    const rim = Array.from({ length: 64 }, (_, i) => {
      const theta = i * Math.PI / 32;
      return [60.4 * Math.sin(theta), 60.4 * Math.cos(theta), 0] as const;
    });
    g.tube(rim, 1.38, 5, true);
    for (const leg of [-13.2, 13.2]) g.bar(0, 0, 8, leg, -68, 39, 1.18, 5);
    g.bar(0, 0, -5, 0, 0, 14, 2, 6);
    for (let i = 0; i < 32; i++) {
      g.push().rotZ(i * Math.PI / 16);
      g.mat('iron-white').bar(0, 0, 0, 0, 63, 0, .19, 3);
      g.mat('iron-grey').move(0, 65.15, 0).scale(1, 1, 1.93).sphere(0, 0, 0, 2.13, 6);
      g.pop();
    }
    g.pop();
  }
  return t.buildings.filter(b => !parts.has(b.id));
}
