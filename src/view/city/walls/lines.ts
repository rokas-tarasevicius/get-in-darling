import type { TileData } from '../../../contracts/tile';

type Mark = TileData['marks'][number];
type P = readonly [x: number, z: number];
/**
 * Kerb lines along the river, as photographs of 2016 to 2026 show them. The map knows red routes only where the road is a trunk road; these are red as well.
 * On London Bridge and Blackfriars Bridge the crash barriers stand at the kerb, and nobody painted lines there at all. Nor are there
 * any in the Hyde Park Corner underpass.
 */
const RED: readonly { r: number; /** Metres above datum: Waterloo Bridge passes over the Embankment. */ top?: number; at: readonly P[] }[] = [
  { r: 19, top: 10, at: [[330, 320], [335, 180], [345, 50], [372, -140], [400, -300], [440, -410], [520, -520], [620, -620], [760, -695], [1000, -778], [1350, -818], [1560, -815], [1700, -820], [1800, -822], [1900, -830]] }, // Victoria Embankment and the Blackfriars underpass
  { r: 14, at: [[330, 335], [640, 345]] }, { r: 14, at: [[830, 330], [905, 362], [975, 440]] }, // Westminster Bridge, and Westminster Bridge Road under Waterloo
  { r: 17, at: [[300, 1028], [500, 1056], [560, 1078]] }, { r: 17, at: [[520, 1090], [505, 1300], [480, 1500], [470, 1700], [400, 1850]] }, // Lambeth Bridge, Albert Embankment
  { r: 14, at: [[3000, -640], [3180, -640]] }, // Lower Thames Street
];
const BARE: typeof RED = [{ r: 19, at: [[2780, -400], [2834, -650]] }, { r: 19, at: [[1648, -590], [1647, -770]] }, { r: 13, at: [[-1385, 45], [-1470, 112], [-1530, 145], [-1600, 160], [-1700, 160], [-1780, 184], [-1860, 204]] }];
const near = (l: typeof RED, x: number, y: number, z: number): boolean => l.some(({ r, at, top = 99 }) => y < top && at.some(([bx, bz], i) => { if (!i) return false; const [ax, az] = at[i - 1], dx = bx - ax, dz = bz - az, u = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return (x - ax - dx * u) ** 2 + (z - az - dz * u) ** 2 < r * r; }));
/** The kerb lines of a tile with the colour they have in the street, piece by piece: one line may run round a whole island. */
export function kerbLines(marks: readonly Mark[]): Mark[] {
  return marks.flatMap((k): Mark[] => {
    if (k.kind !== 'double-yellow') return [k]; const p = k.pts, out: Mark[] = []; let q: number[] = [], was = 0, plain = true; const end = (): void => { if (q.length > 3 && was < 2) out.push({ ...k, kind: was ? 'double-red' : 'double-yellow', pts: new Float32Array(q) }); };
    for (let i = 0; i + 5 < p.length; i += 3) { const n = Math.max(1, Math.ceil(Math.hypot(p[i + 3] - p[i], p[i + 5] - p[i + 2]) / 20)); for (let c = 0; c < n; c++) { const at = (u: number): number[] => [0, 1, 2].map((e) => p[i + e] + (p[i + 3 + e] - p[i + e]) * u), a = at(c / n), b = at((c + 1) / n), x = (a[0] + b[0]) / 2, y = a[1], z = (a[2] + b[2]) / 2, is = near(BARE, x, y, z) ? 2 : near(RED, x, y, z) ? 1 : 0; if (is) plain = false; if (!q.length) { q = a; was = is; } else if (is !== was) { end(); q = a; was = is; } q.push(...b); } }
    if (plain) return [k]; end(); return out;
  });
}
