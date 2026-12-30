/** Finds what is near a point. Rebuilt every tick around the cab; anything outside the window sits in its border cells. */
export class Grid {
  private readonly head: Int32Array; private next: Int32Array; private readonly px: Float64Array; private readonly pz: Float64Array;
  private ox = 0; private oz = 0; private count = 0;
  constructor(readonly cell = 12, readonly dim = 64, capacity = 1024) {
    this.head = new Int32Array(dim * dim); this.next = new Int32Array(capacity); this.px = new Float64Array(capacity); this.pz = new Float64Array(capacity);
  }

  begin(cx: number, cz: number): void {
    this.head.fill(-1); this.count = 0;
    this.ox = Math.floor(cx / this.cell) - (this.dim >> 1); this.oz = Math.floor(cz / this.cell) - (this.dim >> 1);
  }
  private col(x: number): number { const c = Math.floor(x / this.cell) - this.ox; return c < 0 ? 0 : c >= this.dim ? this.dim - 1 : c; }
  private row(z: number): number { const c = Math.floor(z / this.cell) - this.oz; return c < 0 ? 0 : c >= this.dim ? this.dim - 1 : c; }

  /** `i` is the caller's own index for the thing, 0 to capacity - 1, added at most once. */
  add(i: number, x: number, z: number): void {
    if (i >= this.next.length) return;
    const k = this.row(z) * this.dim + this.col(x);
    this.next[i] = this.head[k]; this.head[k] = i; this.px[i] = x; this.pz[i] = z; this.count++;
  }

  /** Writes the indices within `r` of the point to `out` and returns how many. Order is fixed for a given tick. */
  near(x: number, z: number, r: number, out: Int32Array): number {
    if (!this.count) return 0;
    const c0 = this.col(x - r), c1 = this.col(x + r), r0 = this.row(z - r), r1 = this.row(z + r), r2 = r * r, max = out.length;
    let n = 0;
    for (let j = r0; j <= r1; j++) for (let c = c0; c <= c1; c++) {
      for (let i = this.head[j * this.dim + c]; i >= 0; i = this.next[i]) {
        const dx = this.px[i] - x, dz = this.pz[i] - z;
        if (dx * dx + dz * dz <= r2 && n < max) out[n++] = i;
      }
    }
    return n;
  }
}
