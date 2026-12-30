import { BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace, Vector3 } from 'three';
import type { SimMap } from '../../src/contracts';
import { hashString } from '../../src/sim/rng';
import { humpHeight } from '../../src/sim/vehicle/relief';

/** Streets out of simple shapes, straight from the sim's own map: if you can hit it, you can see it, and it is where it looks. */
const PALETTE = [0x8f7a5d, 0x9c6a4e, 0xb7a88e, 0xd9d2c2, 0x7d5a45, 0xa89880, 0x6f6a62, 0xc9bda4, 0x8a4b3a, 0xe3ddd0];
const rnd = (n: number): number => hashString(String(n)) / 4294967296;

function windows(): CanvasTexture {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d')!;
  g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5000; i++) { const v = 205 + Math.floor(rnd(i) * 50); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(Math.floor(rnd(i + 9e4) * 64) * 4, Math.floor(rnd(i + 5e4) * 128) * 2, 4, 2); }
  g.fillStyle = '#e8e4da'; g.fillRect(78, 52, 100, 150); g.fillStyle = '#2b3238'; g.fillRect(86, 60, 84, 134); g.fillStyle = '#e8e4da'; g.fillRect(125, 60, 6, 134); g.fillRect(86, 124, 84, 6); g.fillStyle = '#9b958a'; g.fillRect(70, 200, 116, 8); g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(0, 246, 256, 10);
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

/** A line of x,y,z triples with some metres cut off each end. */
function trimmed(p: Float32Array, start: number, end: number): Float32Array {
  let total = 0; for (let i = 3; i < p.length; i += 3) total += Math.hypot(p[i] - p[i - 3], p[i + 2] - p[i - 1]); const out: number[] = []; let run = 0;
  const at = (i: number, f: number): void => { for (let k = 0; k < 3; k++) out.push(p[i - 3 + k] + (p[i + k] - p[i - 3 + k]) * f); };
  for (let i = 3; i < p.length; i += 3) { const l = Math.hypot(p[i] - p[i - 3], p[i + 2] - p[i - 1]) || 1e-9; if (run <= start && run + l > start) at(i, (start - run) / l); else if (run > start && run < total - end) out.push(p[i - 3], p[i - 2], p[i - 1]); if (run < total - end && run + l >= total - end) at(i, (total - end - run) / l); run += l; }
  return out.length >= 6 ? Float32Array.from(out) : p;
}

/** The ground from above, painted, then laid over the hills. */
function paintGround(map: SimMap, x0: number, z0: number, size: number): CanvasTexture {
  const px = 4096, k = px / size, c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d')!, { edges, lanes } = map.graph;
  // What is underfoot, asked of the sim point by point, so a kerb is drawn exactly where a wheel will meet it.
  const n = 2048, m = n / size, img = new ImageData(n, n), kinds = new Uint8Array(n * n), d = img.data;
  const colour: Record<number, [number, number, number]> = { 1: [63, 65, 68], 2: [107, 58, 52], 3: [62, 84, 78], 4: [70, 72, 75], 5: [141, 136, 126], 6: [156, 150, 140], 7: [85, 102, 59], 8: [57, 71, 75], 9: [128, 118, 98], 10: [104, 97, 88] };
  for (let j = 0, i = 0; j < n; j++) for (let k = 0; k < n; k++, i++) kinds[i] = map.surface(x0 + (k + 0.5) / m, z0 + (j + 0.5) / m);
  const low = (v: number): boolean => v <= 4 || v === 10;
  for (let i = 0; i < n * n; i++) { const v = kinds[i], c = colour[v] ?? [119, 115, 106], edge = !low(v) && v !== 8 && (low(kinds[i - 1] ?? v) || low(kinds[i + 1] ?? v) || low(kinds[i - n] ?? v) || low(kinds[i + n] ?? v)); d[i * 4] = edge ? 188 : c[0]; d[i * 4 + 1] = edge ? 182 : c[1]; d[i * 4 + 2] = edge ? 170 : c[2]; d[i * 4 + 3] = 255; }
  const small = document.createElement('canvas'); small.width = small.height = n; small.getContext('2d')!.putImageData(img, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(small, 0, 0, px, px);
  g.setTransform(k, 0, 0, k, -x0 * k, -z0 * k); g.lineCap = 'round'; g.lineJoin = 'round';
  const line = (p: ArrayLike<number>, w: number, colour: string, dash: number[] = [], shift = 0): void => { g.strokeStyle = colour; g.lineWidth = w; g.setLineDash(dash); g.beginPath(); for (let i = 0; i < p.length; i += 3) { const a = Math.max(3, i), dx = p[a] - p[a - 3], dz = p[a + 2] - p[a - 1], l = Math.hypot(dx, dz) || 1, x = p[i] - (dz / l) * shift, z = p[i + 2] + (dx / l) * shift; if (i) g.lineTo(x, z); else g.moveTo(x, z); } g.stroke(); };
  const near = edges.filter((e) => { const m = Math.floor(e.pts.length / 6) * 3; return e.pts[m] > x0 - 150 && e.pts[m] < x0 + size + 150 && e.pts[m + 2] > z0 - 150 && e.pts[m + 2] < z0 + size + 150 && e.layer === 0; });
  const inner = (e: (typeof edges)[number]): Float32Array => { const own = e.lanes.map((i) => lanes[i]).filter((l) => l.dir === 1), a = own[0]?.pts, p = e.pts; if (!a) return p; const cut = Math.hypot(a[0] - p[0], a[2] - p[2]); return e.length > 2 * cut + 4 ? trimmed(p, cut, cut) : p; };
  for (const e of near) { const p = inner(e); if (e.lanesBack && e.cls !== 'living_street' && e.cls !== 'service') line(p, 0.11, '#dedbd2', [2, 4]); for (const [count, dir] of [[e.lanesFwd, 1], [e.lanesBack, -1]]) for (let i = 1; i < count; i++) line(p, 0.09, '#cfccc4', [1, 5], -dir * (e.width / 2 - (i * e.width) / (e.lanesFwd + e.lanesBack))); }
  for (const e of near) for (const id of e.lanes) { const l = lanes[id], p = l.pts, q = p.length; if (!l.links.some((j) => j.signal >= 0)) continue; const dx = p[q - 3] - p[q - 6], dz = p[q - 1] - p[q - 4], h = Math.hypot(dx, dz) || 1, w = e.width / (e.lanesFwd + e.lanesBack) / 2 - 0.1; g.setLineDash([]); g.strokeStyle = '#e8e5dc'; g.lineWidth = 0.3; g.lineCap = 'butt'; g.beginPath(); g.moveTo(p[q - 3] - (dz / h) * w, p[q - 1] + (dx / h) * w); g.lineTo(p[q - 3] + (dz / h) * w, p[q - 1] - (dx / h) * w); g.stroke(); }
  for (const c2 of map.crossings ?? []) { g.strokeStyle = '#e8e5dc'; g.setLineDash(c2.kind === 'zebra' ? [0.6, 0.6] : [0.25, 0.5]); g.lineCap = 'butt'; if (c2.kind === 'zebra') { g.lineWidth = 2.6; g.beginPath(); g.moveTo(c2.ax, c2.az); g.lineTo(c2.bx, c2.bz); g.stroke(); } else for (const s of [-1.3, 1.3]) { const dx = c2.bx - c2.ax, dz = c2.bz - c2.az, l = Math.hypot(dx, dz) || 1; g.lineWidth = 0.12; g.beginPath(); g.moveTo(c2.ax - (dz / l) * s, c2.az + (dx / l) * s); g.lineTo(c2.bx - (dz / l) * s, c2.bz + (dx / l) * s); g.stroke(); } }
  g.setTransform(1, 0, 0, 1, 0, 0); g.setLineDash([]);
  // Grain and patches: without them there is nothing on the road to tell you how fast you are going.
  for (let i = 0; i < 260000; i++) { const v = Math.random(); g.fillStyle = v < 0.5 ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.055)'; g.fillRect(Math.random() * px, Math.random() * px, 1 + Math.random() * 2, 1 + Math.random() * 2); }
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(0,0,0,${0.04 + Math.random() * 0.07})`; g.fillRect(Math.random() * px, Math.random() * px, 6 + Math.random() * 26, 4 + Math.random() * 14); }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 16; return t;
}

export function buildCity(map: SimMap, cx: number, cz: number, size = 540): Group {
  const root = new Group(), x0 = cx - size / 2, z0 = cz - size / 2;
  // Ground.
  const n = 216, plane = new PlaneGeometry(size, size, n, n); plane.rotateX(-Math.PI / 2); plane.translate(cx, 0, cz); const pos = plane.attributes.position as BufferAttribute;
  for (let i = 0; i < pos.count; i++) pos.setY(i, map.terrain(pos.getX(i), pos.getZ(i))); plane.computeVertexNormals();
  const ground = new Mesh(plane, new MeshStandardMaterial({ map: paintGround(map, x0, z0, size), roughness: 0.92 })); ground.receiveShadow = true; ground.name = 'ground'; root.add(ground);

  // Kerbs: a low step wherever a road edge runs, so they can be seen as well as felt. Bridges: a deck.
  const strip = (pts: Float32Array, off: number, w: number, up: number, colour: number, thick: number): void => {
    const v: number[] = [], ix: number[] = []; for (let i = 0; i < pts.length; i += 3) { const a = Math.max(3, i), dx = pts[a] - pts[a - 3], dz = pts[a + 2] - pts[a - 1], l = Math.hypot(dx, dz) || 1, rx = -dz / l, rz = dx / l; for (const [s, h] of [[off, up - thick], [off, up], [off + w, up], [off + w, up - thick]]) v.push(pts[i] + rx * s, pts[i + 1] + h, pts[i + 2] + rz * s); const b = (i / 3) * 4; if (i) for (let q = 0; q < 4; q++) { const r = (q + 1) % 4; ix.push(b - 4 + q, b - 4 + r, b + q, b + q, b - 4 + r, b + r); } }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(v), 3)); g.setIndex(ix); g.computeVertexNormals(); const m = new Mesh(g, new MeshStandardMaterial({ color: colour, roughness: 0.9, side: DoubleSide })); m.receiveShadow = m.castShadow = true; root.add(m);
  };
  for (const e of map.graph.edges) if (e.bridge && Math.abs(e.pts[0] - cx) < size && Math.abs(e.pts[2] - cz) < size) { strip(e.pts, -e.width / 2 - 2, e.width + 4, 0.015, 0x46484a, 0.7); strip(e.pts, -0.06, 0.12, 0.03, 0xdedbd2, 0.01); }
  for (const e of map.graph.edges) for (const h of e.humps ?? []) { const g = new PlaneGeometry(e.width, 9, 2, 36); g.rotateX(-Math.PI / 2); let left = h.t, i = 3; for (; i + 3 < e.pts.length; i += 3) { const l = Math.hypot(e.pts[i] - e.pts[i - 3], e.pts[i + 2] - e.pts[i - 1]); if (left <= l) break; left -= l; } const dx = e.pts[i] - e.pts[i - 3], dz = e.pts[i + 2] - e.pts[i - 1], l = Math.hypot(dx, dz), a = Math.atan2(dx, -dz); g.rotateY(-a); g.translate(e.pts[i - 3] + (dx / l) * left, 0, e.pts[i - 1] + (dz / l) * left); const q = g.attributes.position as BufferAttribute; for (let k = 0; k < q.count; k++) q.setY(k, map.terrain(q.getX(k), q.getZ(k)) + humpHeight(map, e.id, q.getX(k), q.getZ(k)) + 0.012); g.computeVertexNormals(); const m = new Mesh(g, new MeshStandardMaterial({ color: 0x7a4238, roughness: 0.9 })); m.receiveShadow = true; root.add(m); }

  // Everything solid.
  const face = windows(), walls = new Map<number, { p: number[]; n: number[]; u: number[]; i: number[] }>(), posts: number[][] = [], bollards: number[][] = [], trees: number[][] = [], cars: number[][] = [];
  for (const s of map.solidsNear(cx, cz, size * 0.75)) {
    const mx = (s.minX + s.maxX) / 2, mz = (s.minZ + s.maxZ) / 2, y = map.terrain(mx, mz), r = s.ring;
    if (s.kind === 'post') { posts.push([mx, y, mz, s.maxX - s.minX]); continue; } if (s.kind === 'bollard') { bollards.push([mx, y, mz, 0.18]); continue; } if (s.kind === 'tree') { trees.push([mx, y, mz, s.maxX - s.minX]); continue; }
    if (s.kind === 'parked') { const dx = r[2] - r[0], dz = r[3] - r[1], ex = r[4] - r[2], ez = r[5] - r[3], a = Math.hypot(dx, dz), b2 = Math.hypot(ex, ez), long = a > b2; cars.push([mx, y, mz, long ? Math.atan2(dx, -dz) : Math.atan2(ex, -ez), Math.max(a, b2), Math.min(a, b2), s.maxY - y, s.id]); continue; }
    const key = s.kind === 'building' ? PALETTE[Math.floor(rnd(s.id + 77) * PALETTE.length)] : s.kind === 'railing' ? 1 : 2; let w = walls.get(key); if (!w) walls.set(key, (w = { p: [], n: [], u: [], i: [] }));
    let run = 0; const area = (() => { let a = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; a += r[i] * r[j + 1] - r[j] * r[i + 1]; } return a; })(), top = s.maxY, low = s.minY;
    for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, dx = r[j] - r[i], dz = r[j + 1] - r[i + 1], l = Math.hypot(dx, dz); if (l < 1e-6) continue; const f = area < 0 ? 1 : -1, nx = (-dz / l) * f, nz = (dx / l) * f, b = w.p.length / 3; w.p.push(r[i], low, r[i + 1], r[j], low, r[j + 1], r[j], top, r[j + 1], r[i], top, r[i + 1]); for (let q = 0; q < 4; q++) w.n.push(nx, 0, nz); const a0 = run / 3.4, a1 = (run + l) / 3.4, h = (top - low) / 3.3; w.u.push(a0, 0, a1, 0, a1, h, a0, h); w.i.push(b, b + 1, b + 2, b, b + 2, b + 3); run += l; }
    const c0 = w.p.length / 3; for (let i = 0; i < r.length; i += 2) { w.p.push(r[i], top, r[i + 1]); w.n.push(0, 1, 0); w.u.push(0.02, 0.02); } for (let i = 1; i < r.length / 2 - 1; i++) w.i.push(c0, c0 + i, c0 + i + 1);
  }
  for (const [key, w] of walls) { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(w.p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(w.n), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(w.u), 2)); g.setIndex(w.i); const m = new Mesh(g, new MeshStandardMaterial(key > 2 ? { color: new Color(key), map: face, roughness: 0.95, side: DoubleSide } : { color: key === 1 ? 0x15171a : 0x8f8a80, roughness: 0.8, side: DoubleSide })); m.castShadow = m.receiveShadow = true; m.name = 'walls'; root.add(m); }
  const many = (list: number[][], g: BufferGeometry, colour: number, fit: (m: Matrix4, q: number[]) => void): void => { if (!list.length) return; const m = new InstancedMesh(g, new MeshStandardMaterial({ color: colour, roughness: 0.8 }), list.length), t = new Matrix4(); list.forEach((q, i) => { fit(t.identity(), q); m.setMatrixAt(i, t); }); m.castShadow = true; m.frustumCulled = false; root.add(m); };
  many(posts, new CylinderGeometry(0.07, 0.1, 7, 8), 0x22262a, (t, q) => t.makeTranslation(q[0], q[1] + 3.5, q[2])); many(posts, new BoxGeometry(0.9, 0.12, 0.25), 0xd8d2c0, (t, q) => t.makeTranslation(q[0], q[1] + 7, q[2]));
  many(bollards, new CylinderGeometry(0.08, 0.09, 1, 8), 0x101214, (t, q) => t.makeTranslation(q[0], q[1] + 0.5, q[2]));
  many(trees, new CylinderGeometry(0.22, 0.35, 6, 8), 0x5b5142, (t, q) => t.makeTranslation(q[0], q[1] + 3, q[2])); many(trees, new IcosahedronGeometry(3.4, 1), 0x4d6135, (t, q) => t.makeTranslation(q[0], q[1] + 8, q[2]));
  if (cars.length) for (const roof of [false, true]) {
    const m = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ roughness: 0.45, metalness: 0.2 }), cars.length), t = new Matrix4(), c = new Color(), paint = [0x20242a, 0xb9bcbf, 0x6f757b, 0x2d3f57, 0x7a2222, 0xe6e6e2, 0x3c4a3e];
    cars.forEach((q, i) => { const h = q[6]; t.makeRotationY(-q[3]).scale(new Vector3(roof ? q[5] * 0.86 : q[5], roof ? h * 0.42 : h * 0.5, roof ? q[4] * 0.55 : q[4])).setPosition(q[0], q[1] + (roof ? h * 0.79 : h * 0.37), q[2]); m.setMatrixAt(i, t); m.setColorAt(i, c.setHex(roof ? 0x15191d : paint[q[7] % paint.length])); }); m.castShadow = true; m.frustumCulled = false; root.add(m);
  }
  return root;
}
