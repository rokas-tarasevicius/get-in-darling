import { CAB } from './spec';

/** A corner of the street as a bag of wall segments, for asking thousands of times whether the cab would fit. */
export class Yard {
  private readonly seg: number[] = []; private readonly bins = new Map<number, number[]>(); private stamp = 0; private seen: number[] = [];
  /** `reach` is how far from (x, z) anything will be asked about. */
  constructor(private readonly x: number, private readonly z: number, private readonly reach: number) {}

  add(ring: ArrayLike<number>): void {
    for (let i = 0, k = ring.length - 2; i < ring.length; k = i, i += 2) {
      const ax = ring[k] - this.x, az = ring[k + 1] - this.z, bx = ring[i] - this.x, bz = ring[i + 1] - this.z, r = this.reach + 4; if ((ax > r && bx > r) || (ax < -r && bx < -r) || (az > r && bz > r) || (az < -r && bz < -r)) continue;
      const id = this.seg.length / 4; this.seg.push(ax, az, bx, bz); this.seen.push(0);
      // Walk along the wall and note it in every 2 m square it touches.
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 1)); let last = NaN;
      for (let s = 0; s <= n; s++) { const px = ax + ((bx - ax) * s) / n, pz = az + ((bz - az) * s) / n; if (Math.abs(px) > r || Math.abs(pz) > r) continue; const key = Math.floor(px / 2) * 4096 + Math.floor(pz / 2); if (key === last) continue; last = key; const b = this.bins.get(key); if (!b) this.bins.set(key, [id]); else if (b[b.length - 1] !== id) b.push(id); }
    }
  }
  /** Whether the cab, centred at (x, z), clears every wall by `pad` metres. */
  clear(x: number, z: number, h: number, pad: number): boolean {
    x -= this.x; z -= this.z; if (Math.abs(x) > this.reach - 3 || Math.abs(z) > this.reach - 3) return false; // nothing is known about out there
    const sh = Math.sin(h), ch = Math.cos(h), hl = CAB.length / 2 + pad, hw = CAB.width / 2 + pad, ex = hl * Math.abs(sh) + hw * Math.abs(ch), ez = hl * Math.abs(ch) + hw * Math.abs(sh), stamp = ++this.stamp, { seg, seen } = this;
    // One square wider than the box, because walls are noted by sample points a metre apart.
    for (let i = Math.floor((x - ex - 0.6) / 2); i <= Math.floor((x + ex + 0.6) / 2); i++) for (let k = Math.floor((z - ez - 0.6) / 2); k <= Math.floor((z + ez + 0.6) / 2); k++) {
      const b = this.bins.get(i * 4096 + k); if (!b) continue;
      for (const id of b) {
        if (seen[id] === stamp) continue; seen[id] = stamp; const q = id * 4, dx0 = seg[q] - x, dz0 = seg[q + 1] - z, dx1 = seg[q + 2] - x, dz1 = seg[q + 3] - z;
        const a0 = dx0 * sh - dz0 * ch, b0 = dx0 * ch + dz0 * sh, da = dx1 * sh - dz1 * ch - a0, db = dx1 * ch + dz1 * sh - b0; let t0 = 0, t1 = 1;
        if (Math.abs(da) > 1e-9) { const u = (-hl - a0) / da, v = (hl - a0) / da; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } else if (Math.abs(a0) > hl) continue;
        if (Math.abs(db) > 1e-9) { const u = (-hw - b0) / db, v = (hw - b0) / db; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } else if (Math.abs(b0) > hw) continue;
        if (t0 <= t1) return false;
      }
    }
    return true;
  }
}
