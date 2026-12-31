import { BoxGeometry, BufferAttribute, CylinderGeometry, Float32BufferAttribute, InstancedMesh, LatheGeometry, Matrix4, MeshStandardMaterial, SphereGeometry, TorusGeometry, Vector2, type BufferGeometry, Color, type Group } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { CityView } from '../contracts';
import type { GearKind } from './wardrobe';

/**
 * Rucksacks, scarves, hats, sunglasses, bags and telephones of everybody in the street, near and far: one draw for each kind, however many people have one. They hang on a joint of whoever
 * wears them, so they neither appear nor vanish when somebody comes close and gets a body of their own.
 */
export type Joint = 'Head' | 'Spine2' | 'LHand' | 'RHand';
/** Which joint each hangs on, and how far away it can still be told apart, in metres. */
export const HANGS: Record<GearKind, { on: Joint; far: number }> = { pack: { on: 'Spine2', far: 110 }, scarf: { on: 'Spine2', far: 70 }, beanie: { on: 'Head', far: 90 }, bobble: { on: 'Head', far: 90 }, cap: { on: 'Head', far: 70 }, sunhat: { on: 'Head', far: 110 }, shades: { on: 'Head', far: 22 }, tote: { on: 'LHand', far: 80 }, phone: { on: 'RHand', far: 40 } };

/** A piece in one shade: 1 takes the colour of whoever wears it as it is, less makes it darker. */
function shade(g: BufferGeometry, k: number | ((x: number, y: number, z: number) => number), x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): BufferGeometry {
  if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); g.translate(x, y, z); const p = g.getAttribute('position') as BufferAttribute, c: number[] = []; for (let i = 0; i < p.count; i++) { const v = typeof k === 'number' ? k : k(p.getX(i), p.getY(i), p.getZ(i)); c.push(v, v, v); } g.setAttribute('color', new Float32BufferAttribute(c, 3)); return g;
}
/** A box with soft corners: a ball pressed into one. */
function cushion(w: number, h: number, d: number, round = 0.45, n = 14): BufferGeometry {
  const g = new SphereGeometry(1, n, n - 2), p = g.getAttribute('position') as BufferAttribute; for (let i = 0; i < p.count; i++) { const f = (v: number): number => Math.sign(v) * Math.abs(v) ** round; p.setXYZ(i, (f(p.getX(i)) * w) / 2, (f(p.getY(i)) * h) / 2, (f(p.getZ(i)) * d) / 2); } g.computeVertexNormals(); return g;
}
const dome = (r: number, h: number, d: number, down = 0): BufferGeometry => { const g = new SphereGeometry(1, 20, 9, 0, Math.PI * 2, 0, Math.PI / 2 + down); g.scale(r, h, d); return g; };
const join = (...g: BufferGeometry[]): BufferGeometry => { const all = mergeGeometries(g); for (const x of g) x.dispose(); return all; };
/** Metres. On the back and round the neck from the joint between the shoulders, on the head from the height of the eyes, in the hand from the wrist. */
const SHAPES: Record<GearKind, () => BufferGeometry> = {
  pack: () => join(
    shade(cushion(0.29, 0.43, 0.15), (_x, y) => (Math.abs(y - 0.06) < 0.012 ? 0.55 : 1), 0, -0.225, -0.205), shade(cushion(0.23, 0.2, 0.08), 0.86, 0, -0.315, -0.285), shade(new TorusGeometry(0.028, 0.006, 5, 10), 0.4, 0, -0.005, -0.17),
    ...[-1, 1].flatMap((s) => { const t = new TorusGeometry(0.135, 0.019, 6, 18, 4.1); t.rotateZ(-0.75); t.scale(1, 1.15, 1.6); return [shade(t, 0.5, s * 0.105, -0.145, -0.025, 0, Math.PI / 2, 0)]; })),
  scarf: () => { const wool = (x: number, y: number, z: number): number => 0.86 + 0.14 * Math.sin((y + 0.3 * x) * 420 + z * 90); return join(
    ...[0, 1, 2].map((i) => { const t = new TorusGeometry(0.084 + i * 0.011, 0.025, 7, 24); t.scale(1, 1.06, 1); return shade(t, wool, 0, 0.046 - i * 0.026, 0.004 + i * 0.006, 1.72 + (i - 1) * 0.12, i === 1 ? 0.12 : -0.08); }),
    shade(cushion(0.085, 0.3, 0.03, 0.6, 12), wool, -0.045, -0.13, 0.142, -0.1, 0, -0.1), shade(cushion(0.08, 0.22, 0.03, 0.6, 12), wool, 0.035, -0.1, 0.136, -0.12, 0, 0.12)); },
  beanie: () => join(shade(dome(0.1, 0.118, 0.12), (x, _y, z) => 0.9 + 0.1 * Math.sin(Math.atan2(x, z) * 44), 0, 0.045, -0.008), shade(new LatheGeometry([[0.09, 0], [0.102, 0.003], [0.1075, 0.02], [0.1065, 0.04], [0.099, 0.053]].map(([x, y]) => new Vector2(x, y)), 36).scale(1, 1, 1.17), (x, _y, z) => 0.86 + 0.1 * Math.sin(Math.atan2(x, z) * 44), 0, 0.03, -0.006)),
  bobble: () => join(SHAPES.beanie(), shade(new SphereGeometry(0.038, 12, 9), (x, y, z) => 1 + 0.25 * Math.sin(x * 900) * Math.sin(y * 900 + z * 700), 0, 0.183, -0.012)),
  cap: () => { const brim = new SphereGeometry(1, 18, 6, 0, Math.PI * 2, 0, Math.PI / 2); brim.scale(0.083, 0.014, 0.085); return join(shade(dome(0.099, 0.095, 0.121), (x, _y, z) => (Math.abs(x) < 0.004 || Math.abs(z + 0.01) < 0.004 ? 0.8 : 1), 0, 0.048, -0.008), shade(brim, 0.8, 0, 0.049, 0.118, 0.14)); },
  sunhat: () => { const brim = new CylinderGeometry(0.096, 0.19, 0.034, 32, 3, true), p = brim.getAttribute('position') as BufferAttribute; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); p.setY(i, p.getY(i) + 0.016 * Math.sin(Math.atan2(x, z) * 2 + 0.6) * Math.max(0, r - 0.1) * 11); } brim.scale(1, 1, 1.12); brim.computeVertexNormals(); return join(shade(dome(0.097, 0.106, 0.118), (_x, y) => (y < 0.082 ? 0.26 : 0.96 + 0.05 * Math.sin(y * 900)), 0, 0.055, -0.006), shade(brim, (x, _y, z) => 0.95 + 0.06 * Math.sin(Math.hypot(x, z) * 900), 0, 0.05, -0.004)); },
  shades: () => join(...[-1, 1].flatMap((s) => [shade(cushion(0.052, 0.038, 0.01, 0.7, 12), 0.018, s * 0.032, -0.004, 0.112, 0.06, s * 0.2), shade(new BoxGeometry(0.004, 0.006, 0.105), 0.03, s * 0.069, 0.004, 0.055, 0, -s * 0.08)]), shade(new BoxGeometry(0.02, 0.005, 0.005), 0.03, 0, 0.006, 0.116)),
  tote: () => join(shade(cushion(0.31, 0.31, 0.055, 0.35), (_x, y) => (Math.abs(y + 0.4) < 0.015 ? 0.8 : 1), 0, -0.42, 0, 0, Math.PI / 2), ...[-1, 1].map((s) => { const t = new TorusGeometry(0.06, 0.007, 4, 14, Math.PI); t.scale(1, 2.6, 1); return shade(t, 0.8, s * 0.016, -0.27, 0, 0, Math.PI / 2); })),
  phone: () => join(shade(cushion(0.074, 0.15, 0.009, 0.3, 12), 0.03), shade(new BoxGeometry(0.066, 0.14, 0.001), 0.5, 0, 0, 0.0052)),
};

type Batch = InstancedMesh<BufferGeometry, MeshStandardMaterial>;
export class Haberdashery {
  private readonly kinds = new Map<GearKind, { mesh: Batch; n: number }>();
  constructor(private readonly group: Group, private readonly city: Pick<CityView, 'adopt'>) { this.get('beanie'); } // now, so that their shader is there before the first of them is
  private get(kind: GearKind): { mesh: Batch; n: number } { let k = this.kinds.get(kind); if (!k) this.kinds.set(kind, (k = { mesh: this.make(SHAPES[kind](), this.city.adopt(new MeshStandardMaterial({ vertexColors: true, roughness: kind === 'shades' || kind === 'phone' ? 0.25 : 0.88, side: 2 }), 'person'), 32), n: 0 })); return k; }
  private make(geo: BufferGeometry, mat: MeshStandardMaterial, room: number): Batch { const m = new InstancedMesh(geo, mat, room); m.setColorAt(0, WHITE); /* from the start, or the first hat would have another shader made in the middle of a picture */ m.name = 'gear'; m.frustumCulled = false; m.count = 0; m.visible = false; this.group.add(m); return m; }
  put(kind: GearKind, at: Matrix4, colour: Color): void {
    const k = this.get(kind); if (k.n >= k.mesh.instanceMatrix.count) { const was = k.mesh; k.mesh = this.make(was.geometry, was.material, k.n * 2); for (let i = 0; i < k.n; i++) { was.getMatrixAt(i, spare); k.mesh.setMatrixAt(i, spare); } if (was.instanceColor) { k.mesh.setColorAt(0, colour); k.mesh.instanceColor!.array.set(was.instanceColor.array); } was.removeFromParent(); was.dispose(); }
    k.mesh.setMatrixAt(k.n, at); k.mesh.setColorAt(k.n++, colour);
  }
  flush(): void { for (const k of this.kinds.values()) { const { mesh, n } = k; mesh.count = n; mesh.visible = n > 0; k.n = 0; if (n) for (const a of [mesh.instanceMatrix, mesh.instanceColor]) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } } }
  dispose(): void { for (const { mesh } of this.kinds.values()) { mesh.removeFromParent(); mesh.dispose(); mesh.geometry.dispose(); mesh.material.dispose(); } this.kinds.clear(); }
}
const spare = new Matrix4(), WHITE = new Color(1, 1, 1);
