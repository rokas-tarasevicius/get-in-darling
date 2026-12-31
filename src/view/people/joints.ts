import type { Matrix4, Object3D, Skeleton } from 'three';

/**
 * Where the bones of one body are, worked out in one go for the crowd, of whom there can be a hundred in the picture. The sums are those of three.js, to the last bit
 * (`joints.test.ts`), without its walk from joint to joint: every matrix here ends in 0 0 0 1, so a quarter of each is left out.
 */
export class Joints {
  /** Parents first. `up`: the parent's place in `bones`, or -1 for what hangs on something that never moves. */
  private readonly order: { bone: Object3D; at: number; up: number; root: Matrix4 | null }[] = [];
  private readonly world: Float64Array;
  private readonly inverse: Float64Array;
  /** Whoever the body belongs to has to be in place already: what the first bone hangs on is not looked at again. */
  constructor(skeleton: Skeleton) {
    const { bones, boneInverses } = skeleton;
    this.world = new Float64Array(bones.length * 12);
    this.inverse = new Float64Array(bones.length * 12);
    boneInverses.forEach((m, i) => { for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) this.inverse[i * 12 + c * 3 + r] = m.elements[c * 4 + r]; });
    const at = new Map<Object3D, number>(bones.map((b, i) => [b, i])), depth = (o: Object3D | null): number => (o ? 1 + depth(o.parent) : 0);
    for (const bone of [...bones].sort((a, b) => depth(a) - depth(b))) {
      const up = at.get(bone.parent!) ?? -1;
      if (up < 0) bone.parent!.updateWorldMatrix(true, false);
      this.order.push({ bone, at: at.get(bone)!, up, root: up < 0 ? bone.parent!.matrixWorld : null });
    }
  }
  /** Writes sixteen numbers for every bone into `out`, from `from` on. */
  write(out: Float32Array, from: number): void {
    const { world: w, inverse: v, order } = this;
    for (let k = 0; k < order.length; k++) {
      const { bone, at, up, root } = order[k], q = bone.quaternion, p = bone.position, s = bone.scale, o = at * 12;
      const x = q.x, y = q.y, z = q.z, u = q.w, x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = u * x2, wy = u * y2, wz = u * z2, sx = s.x, sy = s.y, sz = s.z;
      const l0 = (1 - (yy + zz)) * sx, l1 = (xy + wz) * sx, l2 = (xz - wy) * sx, l3 = (xy - wz) * sy, l4 = (1 - (xx + zz)) * sy, l5 = (yz + wx) * sy, l6 = (xz + wy) * sz, l7 = (yz - wx) * sz, l8 = (1 - (xx + yy)) * sz, px = p.x, py = p.y, pz = p.z;
      let a0, a1, a2, a3, a4, a5, a6, a7, a8, a9, a10, a11;
      if (root) { const e = root.elements; a0 = e[0]; a1 = e[1]; a2 = e[2]; a3 = e[4]; a4 = e[5]; a5 = e[6]; a6 = e[8]; a7 = e[9]; a8 = e[10]; a9 = e[12]; a10 = e[13]; a11 = e[14]; }
      else { const n = up * 12; a0 = w[n]; a1 = w[n + 1]; a2 = w[n + 2]; a3 = w[n + 3]; a4 = w[n + 4]; a5 = w[n + 5]; a6 = w[n + 6]; a7 = w[n + 7]; a8 = w[n + 8]; a9 = w[n + 9]; a10 = w[n + 10]; a11 = w[n + 11]; }
      const m0 = (w[o] = a0 * l0 + a3 * l1 + a6 * l2), m1 = (w[o + 1] = a1 * l0 + a4 * l1 + a7 * l2), m2 = (w[o + 2] = a2 * l0 + a5 * l1 + a8 * l2);
      const m3 = (w[o + 3] = a0 * l3 + a3 * l4 + a6 * l5), m4 = (w[o + 4] = a1 * l3 + a4 * l4 + a7 * l5), m5 = (w[o + 5] = a2 * l3 + a5 * l4 + a8 * l5);
      const m6 = (w[o + 6] = a0 * l6 + a3 * l7 + a6 * l8), m7 = (w[o + 7] = a1 * l6 + a4 * l7 + a7 * l8), m8 = (w[o + 8] = a2 * l6 + a5 * l7 + a8 * l8);
      const m9 = (w[o + 9] = a0 * px + a3 * py + a6 * pz + a9), m10 = (w[o + 10] = a1 * px + a4 * py + a7 * pz + a10), m11 = (w[o + 11] = a2 * px + a5 * py + a8 * pz + a11);
      for (let c = 0; c < 4; c++) {
        const i = o + c * 3, t = from + at * 16 + c * 4, b0 = v[i], b1 = v[i + 1], b2 = v[i + 2], last = c === 3;
        out[t] = last ? m0 * b0 + m3 * b1 + m6 * b2 + m9 : m0 * b0 + m3 * b1 + m6 * b2;
        out[t + 1] = last ? m1 * b0 + m4 * b1 + m7 * b2 + m10 : m1 * b0 + m4 * b1 + m7 * b2;
        out[t + 2] = last ? m2 * b0 + m5 * b1 + m8 * b2 + m11 : m2 * b0 + m5 * b1 + m8 * b2;
        out[t + 3] = last ? 1 : 0;
      }
    }
  }
  /** Where a bone is after `write`, with its turn and size. */
  frame(bone: Object3D, to: Matrix4): Matrix4 { const n = this.order.find((o) => o.bone === bone)!.at * 12, w = this.world; return to.set(w[n], w[n + 3], w[n + 6], w[n + 9], w[n + 1], w[n + 4], w[n + 7], w[n + 10], w[n + 2], w[n + 5], w[n + 8], w[n + 11], 0, 0, 0, 1); }
  /** Where a bone is after `write`, without its turn. */
  place(bone: Object3D, to: Matrix4): Matrix4 { const n = this.order.find((o) => o.bone === bone)!.at * 12, w = this.world; return to.makeTranslation(w[n + 9], w[n + 10], w[n + 11]); }
}
