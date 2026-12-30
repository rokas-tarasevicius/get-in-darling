import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh, type ShaderMaterial } from 'three';
import type { Boat, RiverState } from '../../contracts/river';
import { washMaterial } from './water';

const ROWS = 40, COLS = 11, STEP = 6, MOST = 26;
/** How much water each kind pushes about. */
const WASH: Partial<Record<Boat['kind'], number>> = { clipper: 1, cruiser: 0.8, launch: 0.65, rib: 1, lifeboat: 1, police: 0.9, fireboat: 0.85, tug: 1, bargebox: 0.3, bargesand: 0.35, lighter: 0.2, eight: 0.14, sailing: 0.4 };

/** The wash behind everything under way, one strip along the path each has sailed. */
export class Wash {
  readonly mesh: Mesh; private pos = new Float32Array(ROWS * COLS * MOST * 3); private wash = new Float32Array(ROWS * COLS * MOST * 4); private way = new Float32Array(ROWS * COLS * MOST * 4); private path = new Float32Array(ROWS * 2); private n = 0; private readonly at: BufferAttribute[]; private readonly material: ShaderMaterial;
  constructor() {
    const g = new BufferGeometry(), I = new Uint32Array(MOST * (ROWS - 1) * (COLS - 1) * 6); let k = 0; for (let b = 0; b < MOST; b++) for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < COLS - 1; c++) { const o = (b * ROWS + r) * COLS + c; I.set([o, o + 1, o + COLS, o + 1, o + COLS + 1, o + COLS], k); k += 6; }
    this.at = [new BufferAttribute(this.pos, 3), new BufferAttribute(this.wash, 4), new BufferAttribute(this.way, 4)]; ['position', 'aWash', 'aWay'].forEach((name, i) => { this.at[i].setUsage(DynamicDrawUsage); g.setAttribute(name, this.at[i]); }); g.setIndex(new BufferAttribute(I, 1)); this.mesh = new Mesh(g, (this.material = washMaterial())); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.mesh.name = 'river-wash';
  }
  begin(): void { this.n = 0; }
  add(b: Boat, river: RiverState): void {
    if (this.n >= MOST || b.speed < 0.6) return; const { path, pos, wash, way } = this, got = river.trail(b.id, STEP, path); if (got < 2) return; const k = (WASH[b.kind] ?? 0.5) * Math.min(1, (b.speed - 0.5) / 3), y = river.level + 0.02, base = this.n++ * ROWS * COLS, slim = b.kind === 'eight' ? 0.8 : b.width;
    for (let r = 0; r < ROWS; r++) {
      const i = Math.min(r, got - 1), j = Math.max(0, i - 1), x = path[i * 2], z = path[i * 2 + 1]; let dx = i ? path[j * 2] - x : Math.sin(b.heading), dz = i ? path[j * 2 + 1] - z : -Math.cos(b.heading); const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const back = i * STEP, half = slim * 0.55 + back * 0.4 + 2.5, fade = r >= got ? 0 : Math.min(1, (ROWS - 1 - r) / 12);
      for (let c = 0; c < COLS; c++) { const u = (c / (COLS - 1)) * 2 - 1, o = base + r * COLS + c; pos[o * 3] = x - dz * half * u; pos[o * 3 + 1] = y; pos[o * 3 + 2] = z + dx * half * u; wash[o * 4] = u; wash[o * 4 + 1] = back; wash[o * 4 + 2] = k * fade; wash[o * 4 + 3] = half; way[o * 4] = dx; way[o * 4 + 1] = dz; way[o * 4 + 2] = slim; way[o * 4 + 3] = b.speed; }
    }
  }
  finish(): void { const n = this.n * ROWS * COLS; this.mesh.visible = n > 0; this.mesh.geometry.setDrawRange(0, this.n * (ROWS - 1) * (COLS - 1) * 6); if (n) for (const a of this.at) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } }
  dispose(): void { this.mesh.geometry.dispose(); this.material.dispose(); }
}
