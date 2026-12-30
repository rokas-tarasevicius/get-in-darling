import { Surface, type Crossing, type RoadEdge, type SimMap, type Solid } from '../src/contracts';
import { groundNoise } from '../src/sim/rng';
import type { Deck, LaneEnd, Plan } from './traffic-map';
import { drawParked } from './traffic-shapes';

export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
/** What to draw and how big. `x`, `z` is the middle, `scale` device pixels per metre, `px` device pixels per CSS pixel, `w` and `h` device pixels. */
export interface View { x: number; z: number; scale: number; w: number; h: number; px: number }

/** Pixels along a tile, and the finest level: 2 to the power of this many pixels a metre. */
const SIDE = 512, TOP = 6, KEEP = 260;
/** Samples outside the tile, so that smoothing agrees with the tile next door. */
const EDGE = 8;

const COLOUR: Record<Surface, [number, number, number]> = {
  [Surface.None]: [24, 26, 29], [Surface.Road]: [84, 87, 92], [Surface.BusLane]: [112, 72, 66], [Surface.CycleLane]: [64, 96, 108], [Surface.Crossing]: [84, 87, 92], [Surface.Pavement]: [138, 134, 126],
  [Surface.Plaza]: [154, 147, 134], [Surface.Grass]: [78, 98, 66], [Surface.Water]: [40, 68, 84], [Surface.Gravel]: [128, 116, 96], [Surface.Setts]: [102, 96, 90],
};
const KERB_STONE = [186, 182, 172], WHITE = 'rgba(240,238,230,';
/** Surfaces at road level. Between these and the rest there is a kerb. */
const LOW = new Uint8Array(16); for (const s of [Surface.Road, Surface.BusLane, Surface.CycleLane, Surface.Setts]) LOW[s] = 1;
const ROUGH = new Float32Array(16).fill(0.8); ROUGH[Surface.Road] = ROUGH[Surface.BusLane] = 1; ROUGH[Surface.Grass] = 1.7; ROUGH[Surface.Water] = 0.35;
const ROOFS = ['#3b3b40', '#443f3d', '#3e4146', '#48403b', '#393c3d', '#4b4440', '#403c42'];

const mix32 = (a: number, b: number): number => { let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const GRAIN = Int8Array.from({ length: 16384 }, (_, i) => Math.round((mix32(i, 77) - 0.5) * 8));

const blur = (m: Float32Array, w: number): Float32Array => {
  const a = new Float32Array(w * w), b = new Float32Array(w * w);
  for (let j = 0; j < w; j++) for (let i = 2, o = j * w + 2; i < w - 2; i++, o++) a[o] = (6 * m[o] + 4 * (m[o - 1] + m[o + 1]) + m[o - 2] + m[o + 2]) / 16;
  for (let j = 2; j < w - 2; j++) for (let i = 2, o = j * w + 2; i < w - 2; i++, o++) b[o] = (6 * a[o] + 4 * (a[o - w] + a[o + w]) + a[o - 2 * w] + a[o + 2 * w]) / 16;
  return b;
};
/**
 * One surface as a soft-edged mask: 1 where it is, 0 where it is not. `fine` irons out the half-metre steps along slanting
 * kerbs with a wide blur, and keeps the narrow one where the two disagree: at corners and on thin islands.
 */
const soften = (kind: Uint8Array, k: number, w: number, fine: boolean): Float32Array => {
  const on = new Float32Array(w * w); for (let o = 0; o < on.length; o++) if (kind[o] === k) on[o] = 1;
  const near = blur(on, w); if (!fine) return near;
  const wide = blur(blur(near, w), w); for (let o = 0; o < wide.length; o++) { const d = near[o] - wide[o], t = Math.max(0, Math.min(1, (Math.abs(d) - 0.1) / 0.13)); wide[o] += d * t * t * (3 - 2 * t); }
  return wide;
};

interface Tile { ground: OffscreenCanvas; /** Bridges, drawn over whatever is underneath. */ upper: OffscreenCanvas | null; used: number }

/** Everything that never moves, painted into tiles at double steps of size, so any zoom shrinks a sharp picture and never stretches a soft one. */
export class Ground {
  private readonly tiles = new Map<string, Tile>(); private stamp = 0;
  /** Milliseconds the last tile took. */ lastPaint = 0;
  constructor(private readonly map: SimMap, private readonly plan: Plan) {}

  private level(v: View): number { return Math.max(0, Math.min(TOP, Math.ceil(Math.log2(v.scale / 1.08)))); }
  private span(v: View, size: number): [number, number, number, number] { const a = v.w / 2 / v.scale, b = v.h / 2 / v.scale; return [Math.floor((v.x - a) / size), Math.floor((v.x + a) / size), Math.floor((v.z - b) / size), Math.floor((v.z + b) / size)]; }

  /** Paints what this view lacks, middle first, for about `ms` milliseconds, and the ring around it if there is time. Returns how many visible tiles are still missing. */
  prepare(v: View, ms: number): number {
    const level = this.level(v), size = SIDE / 2 ** level, [i0, i1, j0, j1] = this.span(v, size), end = performance.now() + ms, todo: [number, number, number][] = []; this.stamp++;
    let missing = 0;
    for (let j = j0 - 1; j <= j1 + 1; j++) for (let i = i0 - 1; i <= i1 + 1; i++) {
      const t = this.tiles.get(`${level}/${i}/${j}`); if (t) { t.used = this.stamp; continue; }
      const seen = i >= i0 && i <= i1 && j >= j0 && j <= j1; if (seen) missing++;
      todo.push([Math.hypot((i + 0.5) * size - v.x, (j + 0.5) * size - v.z) + (seen ? 0 : 1e6), i, j]);
    }
    todo.sort((a, b) => a[0] - b[0]);
    for (const [d, i, j] of todo) { if (d >= 1e6 && ms > 1000) break; this.paint(level, i, j); if (d < 1e6) missing--; if (performance.now() > end) break; }
    if (this.tiles.size > KEEP) for (const [k] of [...this.tiles].sort((a, b) => a[1].used - b[1].used).slice(0, this.tiles.size - KEEP + 40)) this.tiles.delete(k);
    return missing;
  }

  draw(c: Ctx, v: View, upper: boolean): void {
    const level = this.level(v), size = SIDE / 2 ** level, [i0, i1, j0, j1] = this.span(v, size); c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingQuality = 'medium';
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      // Until the sharp tile is ready, use the matching corner of a coarser one.
      let t = this.tiles.get(`${level}/${i}/${j}`), s = SIDE, sx = 0, sy = 0;
      for (let up = 1; !t && up <= level; up++) if ((t = this.tiles.get(`${level - up}/${i >> up}/${j >> up}`))) { s = SIDE >> up; sx = (i - ((i >> up) << up)) * s; sy = (j - ((j >> up) << up)) * s; }
      const x0 = Math.round((i * size - v.x) * v.scale + v.w / 2), x1 = Math.round(((i + 1) * size - v.x) * v.scale + v.w / 2), y0 = Math.round((j * size - v.z) * v.scale + v.h / 2), y1 = Math.round(((j + 1) * size - v.z) * v.scale + v.h / 2);
      const img = upper ? t?.upper : t?.ground; if (img) c.drawImage(img, sx, sy, s, s, x0, y0, x1 - x0, y1 - y0);
      else if (!upper) { c.fillStyle = '#1c1f22'; c.fillRect(x0, y0, x1 - x0, y1 - y0); }
    }
  }

  private paint(level: number, i: number, j: number): void {
    const t0 = performance.now(), r = 2 ** level, size = SIDE / r, x0 = i * size, z0 = j * size, x1 = x0 + size, z1 = z0 + size, ground = new OffscreenCanvas(SIDE, SIDE), c = ground.getContext('2d')!;
    this.surface(c, r, x0, z0);
    const place = (k: Ctx): void => { k.setTransform(r, 0, 0, r, -x0 * r, -z0 * r); k.lineJoin = 'round'; };
    place(c);
    for (const e of this.plan.roadsIn(x0 - 4, z0 - 4, x1 + 4, z1 + 4)) this.markings(c, e, r);
    for (const w of this.plan.crossingsIn(x0 - 4, z0 - 4, x1 + 4, z1 + 4)) this.crossing(c, w, r);
    for (const p of this.plan.parkedIn(x0 - 4, z0 - 4, x1 + 4, z1 + 4)) { c.save(); c.translate(p.x, p.z); c.rotate(p.heading); drawParked(c, p, r); c.restore(); }
    const decks = this.plan.decksIn(x0 - 4, z0 - 4, x1 + 4, z1 + 4);
    for (const d of decks) { c.fillStyle = 'rgba(0,0,0,.34)'; c.save(); c.translate(1.3, 1.7); trace(c, d.full); c.fill(); c.restore(); }
    this.solids(c, this.map.solidsNear((x0 + x1) / 2, (z0 + z1) / 2, size * 0.7072 + 10), r);
    let upper: OffscreenCanvas | null = null;
    if (decks.size) { upper = new OffscreenCanvas(SIDE, SIDE); const u = upper.getContext('2d')!; place(u); for (const d of decks) this.deck(u, d, r); }
    this.tiles.set(`${level}/${i}/${j}`, { ground, upper, used: this.stamp }); this.lastPaint = performance.now() - t0;
  }

  /**
   * The surface under every pixel. The map only knows it every half metre, so each kind is softened into a mask and the
   * strongest one wins: curves come out as curves, and the distance to the boundary falls out for the kerb stones.
   */
  private surface(c: Ctx, r: number, x0: number, z0: number): void {
    const near = r >= 8, step = Math.max(0.5, 2 / r), q = step * r, // from far off there is no point in kerb stones 
      w = SIDE / q + 2 * EDGE + 1, kind = new Uint8Array(w * w), tone = new Float32Array(w * w), seen: number[] = [], slot = new Uint8Array(16).fill(255);
    for (let j = 0, o = 0; j < w; j++) for (let i = 0; i < w; i++, o++) {
      const x = x0 + (i - EDGE + 0.5) * step, z = z0 + (j - EDGE + 0.5) * step; let s: number = this.map.surface(x, z); if (s === Surface.Crossing) s = Surface.Road;
      kind[o] = s; if (slot[s] === 255) { slot[s] = seen.length; seen.push(s); }
      tone[o] = (groundNoise(x / 11 + 60, z / 11 + 90) - 0.5) * 9 + (near ? (groundNoise(x / 2.3 + 700, z / 2.3 + 500) - 0.5) * 6 : 0);
    }
    const masks = seen.map((k) => soften(kind, k, w, near)), flat = new Uint8Array(w * w).fill(255);
    for (let j = 2; j < w - 3; j++) for (let i = 2, o = j * w + 2; i < w - 3; i++, o++) { const f = masks[slot[kind[o]]]; if (f[o] > 0.985 && f[o + 1] > 0.985 && f[o + w] > 0.985 && f[o + w + 1] > 0.985) flat[o] = kind[o]; }
    const img = c.createImageData(SIDE, SIDE), out = new Uint32Array(img.data.buffer), cell = new Int32Array(SIDE), part = new Float32Array(SIDE), kerb = Math.max(0.15, 0.8 / r), soft = 0.5 / r;
    for (let p = 0; p < SIDE; p++) { const u = (p + 0.5) / q - 0.5 + EDGE; cell[p] = Math.floor(u); part[p] = u - cell[p]; }
    for (let py = 0, o = 0; py < SIDE; py++) for (let px = 0; px < SIDE; px++, o++) {
      const at = cell[py] * w + cell[px], k = flat[at]; let g = GRAIN[((py & 127) << 7) | (px & 127)] + tone[at];
      if (k !== 255) {
        const t = COLOUR[k as Surface];
        if (k === Surface.Setts && r >= 8) { const row = Math.floor((z0 + py / r) / 0.18); g += (mix32(Math.floor((x0 + px / r) / 0.3 + (row & 1) * 0.5), row) - 0.5) * 22; }
        g *= ROUGH[k]; out[o] = (255 << 24) | ((t[2] + g) << 16) | ((t[1] + g) << 8) | (t[0] + g); continue;
      }
      const u = part[px], v = part[py], a = (1 - u) * (1 - v), b = u * (1 - v), d = (1 - u) * v, e = u * v;
      if (!near) {
        let one = 0, best = -1, two = 0, next = 0; for (let s = 0; s < seen.length; s++) { const f = masks[s], y = f[at] * a + f[at + 1] * b + f[at + w] * d + f[at + w + 1] * e; if (y > best) { two = one; next = best; one = s; best = y; } else if (y > next) { two = s; next = y; } }
        const p = COLOUR[seen[one] as Surface], n = COLOUR[seen[two] as Surface], f = Math.min(1, 0.5 + ((best - Math.max(0, next)) * q) / 0.75), m = 1 - f; out[o] = (255 << 24) | ((p[2] * f + n[2] * m + g) << 16) | ((p[1] * f + n[1] * m + g) << 8) | (p[0] * f + n[0] * m + g); continue;
      }
      let one = 0, best = -1, two = 0, next = -1, low = 0, lx = 0, lz = 0;
      for (let s = 0; s < seen.length; s++) { const f = masks[s], A = f[at], B = f[at + 1], D = f[at + w], E = f[at + w + 1], y = A * a + B * b + D * d + E * e; if (LOW[seen[s]]) { low += y; lx += (B - A) * (1 - v) + (E - D) * v; lz += (D - A) * (1 - u) + (E - B) * u; } if (y > best) { two = one; next = best; one = s; best = y; } else if (y > next) { two = s; next = y; } }
      // How far away the boundary is, from how much stronger the winner is and how fast that changes.
      const M = masks[one], N = masks[two], h = (o: number): number => M[o] - N[o], gx = (h(at + 1) - h(at)) * (1 - v) + (h(at + w + 1) - h(at + w)) * v, gz = (h(at + w) - h(at)) * (1 - u) + (h(at + w + 1) - h(at + 1)) * u;
      const p = COLOUR[seen[one] as Surface], n = COLOUR[seen[two] as Surface], f = Math.min(1, 0.5 + ((best - Math.max(0, next)) * q) / Math.max(0.08, Math.hypot(gx, gz))), m = 1 - f; g *= ROUGH[seen[one]];
      let red = p[0] * f + n[0] * m + g, green = p[1] * f + n[1] * m + g, blue = p[2] * f + n[2] * m + g;
      if (low > 0.004 && low < 0.996) { // metres onto the road from the kerb line
        const on = ((low - 0.5) * step) / Math.max(0.06, Math.hypot(lx, lz)), stone = Math.max(0, Math.min(on + soft, 0) - Math.max(on - soft, -kerb)) * r, dirt = on > 0 ? 15 * Math.max(0, 1 - on / 0.8) : 0;
        red += (KERB_STONE[0] - red) * stone - dirt; green += (KERB_STONE[1] - green) * stone - dirt; blue += (KERB_STONE[2] - blue) * stone - dirt;
      }
      out[o] = (255 << 24) | (blue << 16) | (green << 8) | red;
    }
    c.putImageData(img, 0, 0);
  }

  /** Lane lines, arrows and give-way lines. */
  private markings(c: Ctx, e: RoadEdge, r: number): void {
    const p = this.plan.paint(e); if (e.tunnel) c.globalAlpha = 0.3;
    for (const l of p.lines) {
      c.strokeStyle = `${WHITE}${l.kind === 'bus' ? 0.85 : 0.66})`; c.lineWidth = Math.max(l.kind === 'bus' ? 0.24 : 0.11, 1.2 / r); c.setLineDash(l.kind === 'bus' ? [] : l.kind === 'centre' ? [4, 2.6] : [2, 4]);
      c.beginPath(); for (let i = 0; i < l.pts.length; i += 2) c.lineTo(l.pts[i], l.pts[i + 1]); c.stroke();
    }
    c.setLineDash([]);
    if (r >= 4) for (const a of p.arrows) { if (a.turns.length && r < 8) continue; c.save(); c.translate(a.x, a.z); c.rotate(a.h); arrow(c, a.turns, r); c.restore(); }
    for (const g of p.giveWay) this.giveWay(c, g, r);
    c.globalAlpha = 1;
  }

  private giveWay(c: Ctx, g: LaneEnd, r: number): void {
    const rx = -g.dz * g.half, rz = g.dx * g.half; c.strokeStyle = `${WHITE}.85)`; c.lineWidth = Math.max(0.16, 1.1 / r); c.setLineDash([0.6, 0.32]);
    for (const back of r >= 6 ? [0.1, 0.45] : [0.2]) { const x = g.x - g.dx * back, z = g.z - g.dz * back; c.beginPath(); c.moveTo(x - rx, z - rz); c.lineTo(x + rx, z + rz); c.stroke(); }
    c.setLineDash([]);
  }

  private crossing(c: Ctx, w: Crossing, r: number): void {
    const len = Math.hypot(w.bx - w.ax, w.bz - w.az), ux = (w.bx - w.ax) / len, uz = (w.bz - w.az) / len; c.save(); c.transform(ux, uz, -uz, ux, w.ax, w.az); // now x runs from kerb to kerb
    if (w.kind === 'zebra') {
      c.fillStyle = 'rgba(38,39,42,.75)'; c.fillRect(0, -1.45, len, 2.9); c.fillStyle = '#f2f0e8';
      const n = Math.max(2, Math.round(len / 1.1)), s = len / n; for (let i = 0; i < n; i++) c.fillRect((i + 0.25) * s, -1.4, s * 0.5, 2.8);
    } else if (w.kind === 'signal') {
      c.fillStyle = `${WHITE}.07)`; c.fillRect(0, -1.4, len, 2.8); c.fillStyle = '#ece9df'; const s = Math.max(0.14, 1.3 / r), gap = Math.max(0.55, 4 / r), n = Math.floor(len / gap);
      for (let i = 0; i <= n; i++) for (const y of [-1.4, 1.4]) c.fillRect((i * len) / n - s / 2, y - s / 2, s, s);
    } else { c.fillStyle = `${WHITE}.35)`; for (let x = 0.4; x < len; x += 0.9) c.fillRect(x, -0.08, 0.3, 0.16); }
    if (w.island) { c.fillStyle = `rgb(${KERB_STONE.join()})`; c.beginPath(); c.roundRect(len / 2 - 0.4, -2.3, 0.8, 0.8, 0.3); c.roundRect(len / 2 - 0.4, 1.5, 0.8, 0.8, 0.3); c.fill(); }
    c.restore();
  }

  private solids(c: Ctx, all: Solid[], r: number): void {
    const tall = all.filter((s) => s.kind === 'building');
    // One shape for all the shadows, so that they do not add up where they overlap.
    c.fillStyle = 'rgba(10,12,16,.3)'; c.beginPath();
    for (const s of tall) {
      const l = Math.min(3.4, (s.maxY - s.minY) * 0.16), dx = l * 0.6, dz = l * 0.8, p = s.ring;
      for (let i = 0, k = p.length - 2; i < p.length; k = i, i += 2) { const q = [p[k], p[k + 1], p[i], p[i + 1], p[i] + dx, p[i + 1] + dz, p[k] + dx, p[k + 1] + dz], turn = (q[2] - q[0]) * (q[7] - q[1]) - (q[3] - q[1]) * (q[6] - q[0]); if (turn > 0) { c.moveTo(q[0], q[1]); c.lineTo(q[2], q[3]); c.lineTo(q[4], q[5]); c.lineTo(q[6], q[7]); } else { c.moveTo(q[0], q[1]); c.lineTo(q[6], q[7]); c.lineTo(q[4], q[5]); c.lineTo(q[2], q[3]); } c.closePath(); }
    }
    c.fill();
    for (const s of tall) {
      trace(c, s.ring); c.fillStyle = ROOFS[Math.floor(mix32(s.id, 5) * ROOFS.length)]; c.fill();
      c.save(); c.clip(); c.strokeStyle = 'rgba(255,248,235,.09)'; c.lineWidth = Math.max(1.4, 3 / r); c.stroke(); c.restore();
      c.strokeStyle = 'rgba(18,18,21,.85)'; c.lineWidth = Math.max(0.16, 1.2 / r); c.stroke();
    }
    for (const s of all) {
      if (s.kind === 'building' || (s.kind === 'parked' && this.map.parked)) continue;
      const x = (s.minX + s.maxX) / 2, z = (s.minZ + s.maxZ) / 2;
      if (s.kind === 'tree') {
        for (let k = 0; k < 6; k++) { const a = k * 1.047 + s.id, d = 1.5 + mix32(s.id, k) * 0.9; c.fillStyle = k & 1 ? 'rgba(62,92,50,.5)' : 'rgba(86,118,66,.42)'; c.beginPath(); c.arc(x + Math.cos(a) * d, z + Math.sin(a) * d, 1.7 + mix32(s.id, k + 9) * 0.8, 0, 7); c.fill(); }
        c.fillStyle = '#4a3a2b'; c.beginPath(); c.arc(x, z, Math.max(0.32, 1.4 / r), 0, 7); c.fill();
      } else if (s.kind === 'bollard' || s.kind === 'post') { if (r < 4) continue; c.fillStyle = '#17181b'; c.beginPath(); c.arc(x, z, Math.max(0.16, 1.5 / r), 0, 7); c.fill(); }
      else { trace(c, s.ring); c.fillStyle = c.strokeStyle = s.kind === 'railing' ? '#1d1f22' : s.kind === 'parked' ? '#6b7076' : '#6d675f'; c.lineWidth = Math.max(0.05, 1 / r); c.fill(); c.stroke(); }
    }
  }

  private deck(c: Ctx, d: Deck, r: number): void {
    c.save(); trace(c, d.full); c.fillStyle = `rgb(${COLOUR[Surface.Pavement].join()})`; c.fill(); c.clip();
    trace(c, d.road); c.fillStyle = `rgb(${COLOUR[Surface.Road].join()})`; c.fill(); c.strokeStyle = `rgb(${KERB_STONE.join()})`; c.lineWidth = Math.max(0.15, 0.8 / r); c.stroke();
    this.markings(c, d.edge, r);
    c.restore(); trace(c, d.full); c.strokeStyle = '#d8d2c4'; c.lineWidth = Math.max(0.32, 1.6 / r); c.stroke(); c.strokeStyle = 'rgba(20,20,22,.8)'; c.lineWidth = Math.max(0.08, 0.8 / r); c.stroke();
  }
}

/** Starts a path round a ring of x,z pairs. */
const trace = (c: Ctx, p: ArrayLike<number>): void => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); };

/** Painted arrow pointing up: small and plain between junctions, or the turns this lane may make. */
const arrow = (c: Ctx, turns: string[], r: number): void => {
  const head = (x: number, y: number, a: number, s: number): void => { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, -s); c.lineTo(s * 0.62, s * 0.45); c.lineTo(-s * 0.62, s * 0.45); c.closePath(); c.fill(); c.restore(); };
  c.fillStyle = c.strokeStyle = `${WHITE}${turns.length ? 0.62 : 0.36})`; c.lineWidth = Math.max(turns.length ? 0.2 : 0.13, 1 / r); c.lineCap = 'butt';
  if (!turns.length) { c.beginPath(); c.moveTo(0, 0.95); c.lineTo(0, -0.5); c.stroke(); head(0, -0.7, 0, 0.62); return; }
  c.beginPath(); c.moveTo(0, 1.9); c.lineTo(0, turns.includes('straight') ? -1.1 : 0.2); c.stroke();
  if (turns.includes('straight')) head(0, -1.35, 0, 0.72);
  for (const [t, s] of [['left', -1], ['right', 1]] as const) if (turns.includes(t)) { c.beginPath(); c.moveTo(0, 0.7); c.quadraticCurveTo(0, -0.15, s * 0.62, -0.15); c.stroke(); head(s * 0.8, -0.15, (s * Math.PI) / 2, 0.62); }
  if (turns.includes('uturn') && turns.length < 3) { c.beginPath(); c.arc(0.5, -0.3, 0.5, Math.PI, 0); c.lineTo(1, 0.4); c.stroke(); head(1, 0.7, Math.PI, 0.55); }
};
