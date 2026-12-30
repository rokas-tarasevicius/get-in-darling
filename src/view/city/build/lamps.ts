import { onLeaf } from '../setpieces/arches';
import { GroundMat, type Lamp, type Prop, type TileData } from '../../../contracts/tile';
import { hyp, hash } from '../kit/rng';
import type { GroundIndex } from './ground';
import type { Walls } from './light';

/** Height of the light and its reach along the arm, by model variant (props/furniture-a-lamps.ts). */
type HR = readonly [height: number, reach: number]; const POST: HR[] = [[5.93, .78], [8.02, 1.47], [5.12, .82], [4.53, .78]], ORNATE: HR[] = [[3.46, 0], [5.57, 0], [4.29, 0]], WALL: HR[] = [[.09, .92], [.07, 1.03]];

/**
 * Colour of a street lamp in kelvin. The map says which districts have warm light, gas or old sodium, but most of London has gone over to white LED since:
 * sodium is left in about one street in twelve, and a whole street always has the same.
 */
function light(mapped: number, x: number, z: number): number { const old = hash(Math.floor(x / 150), Math.floor(z / 150), 77) < .08; return mapped < 2400 ? (old ? 2350 : 4100) : mapped < 2800 ? 2700 : mapped < 3400 ? 3350 : 4100; }
/** Heading from a point on the pavement to the road: square to the nearest kerb. */
function toRoad(t: TileData, x: number, z: number): number | null {
  let best = 25, h: number | null = null; for (const k of t.kerbs) for (let i = 0; i + 5 < k.length; i += 3) { const dx = k[i + 3] - k[i], dz = k[i + 5] - k[i + 2], l = dx * dx + dz * dz; if (l < .04 || Math.abs(k[i] - x) + Math.abs(k[i + 2] - z) > 60) continue; const u = Math.min(1, Math.max(0, ((x - k[i]) * dx + (z - k[i + 2]) * dz) / l)), d = (x - k[i] - dx * u) ** 2 + (z - k[i + 2] - dz * u) ** 2; if (d < best) { best = d; h = Math.atan2(dz, dx); } } return h;
}
/** The map's area railings: fronts already build their own, so a second row right against a wall goes. */
function hugsWall(w: Walls, p: Prop): boolean { for (const s of w.near(p.x, p.z, 3)) { const dx = s.bx - s.ax, dz = s.bz - s.az, l = dx * dx + dz * dz || 1e-6, u = Math.min(1, Math.max(0, ((p.x - s.ax) * dx + (p.z - s.az) * dz) / l)); if ((p.x - s.ax - dx * u) ** 2 + (p.z - s.az - dz * u) ** 2 < 4.6) return true; } return false; }
/**
 * Every light with something to hang from, and every lamp post with its light where the lantern is. The map has only the lamps someone has
 * surveyed, so gaps are filled until no stretch of kerb is more than about 17 m from one: on the wall in narrow streets, on a post elsewhere.
 */
export function standLamps(t: TileData, around: readonly TileData[], walls: Walls, idx: GroundIndex): { lamps: Lamp[]; posts: Prop[]; rest: Prop[] } {
  const lamps: Lamp[] = [], posts: Prop[] = [], rest = t.props.filter((p) => p.kind !== 'lamp' && p.kind !== 'lamp-ornate' && !(p.kind === 'railing' && hugsWall(walls, p))).map((p) => (p.kind === 'railing' && !p.variant ? { ...p, variant: 1 } : p)), all = around.flatMap((q) => q.lamps.map((l) => [l.x, l.z] as [number, number])), near = (x: number, z: number, r: number): boolean => all.some(([a, b]) => (a - x) ** 2 + (b - z) ** 2 < r * r);
  const post = (x: number, z: number, y: number, h: number, high: number, kelvin: number, power: number, s: number): void => {
    if (onLeaf(x,z)) return;
    const grand = high < 4.7 ? s < .8 : s > .93, v = grand ? (high < 4.7 ? (s < .45 ? 0 : 2) : 1) : high > 7 ? 1 : high > 5.6 ? 0 : high > 4.8 ? (s < .5 ? 2 : 0) : 3, [H, R] = grand ? ORNATE[v] : POST[v]; posts.push({ kind: grand ? 'lamp-ornate' : 'lamp', x, y, z, heading: h, variant: v }); lamps.push({ x: x + Math.sin(h) * R, y: y + H, z: z - Math.cos(h) * R, height: H, kelvin: grand ? Math.min(kelvin, 2700) : kelvin, power });
  };
  for (const l of t.lamps) { const g = idx.at(l.x, l.z)?.y ?? l.y - l.height, s = hash(Math.round(l.x * 5), Math.round(l.z * 5)), high = l.y - g > 2 ? l.y - g : l.height; post(l.x, l.z, g, toRoad(t, l.x, l.z) ?? s * 6.283, high, light(l.kelvin, l.x, l.z), l.power, s); }
  const known = (x: number, z: number): number => { let b = 1e9, k = 4000; for (const l of t.lamps) { const d = (l.x - x) ** 2 + (l.z - z) ** 2; if (d < b) { b = d; k = l.kelvin; } } return light(k, x, z); };
  for (const k of t.kerbs) for (let i = 0, run = 4; i + 5 < k.length; i += 3) {
    const dx = k[i + 3] - k[i], dz = k[i + 5] - k[i + 2], L = hyp(dx, dz); if (L < .01) continue;
    for (; run < L; run += 3) {
      const x = k[i] + (dx * run) / L, z = k[i + 2] + (dz * run) / L; if (near(x, z, 17)) continue; const px = x - (dz / L) * .5, pz = z + (dx / L) * .5, g = idx.at(px, pz); if (!g || (g.mat !== GroundMat.Paving && g.mat !== GroundMat.Plaza)) continue;
      let wx = 0, wz = 0, wh = 0, wall = 3.4; for (const s of walls.near(px, pz, 5)) { const ex = s.bx - s.ax, ez = s.bz - s.az, l = hyp(ex, ez) || 1, u = ((px - s.ax) * ex + (pz - s.az) * ez) / (l * l), d = ((px - s.ax) * -ez + (pz - s.az) * ex) / l; if (u > .02 && u < .98 && d > 0 && d < wall && s.top > g.y + 6.5) { wall = d; wx = s.ax + ex * u; wz = s.az + ez * u; wh = Math.atan2(-ez / l, -ex / l); } }
      const s = hash(Math.round(x * 3), Math.round(z * 3)), kelvin = known(x, z); all.push([x, z]);
      if (wall < 3.3) { const v = s > .5 ? 1 : 0, y = g.y + 4.7 + s * .9, nx = Math.sin(wh), nz = -Math.cos(wh); posts.push({ kind: 'lamp-wall' as Prop['kind'], x: wx + nx * .01, y, z: wz + nz * .01, heading: wh, variant: v }); lamps.push({ x: wx + nx * WALL[v][1], y: y + WALL[v][0], z: wz + nz * WALL[v][1], height: y - g.y, kelvin, power: .95 }); } else post(px, pz, g.y, Math.atan2(dz, dx), s > .78 ? 4.4 : s > .3 ? 6 : 8, kelvin, 1.15, (s * 7.31) % 1);
    } run -= L;
  }
  return { lamps, posts, rest };
}
