/**
 * The map book, printed from the road graph the cab really drives on. Orange main roads, yellow lesser ones, white streets
 * with their names written in the road, green parks, blue river.
 *
 * It is printed in tiles: a ground tile and a tile of words, at five scales. Printing is done in small slices with
 * `work(ms)`, so the little map on the dash can print the next street while you drive without costing a frame.
 */
import { Surface, type Place, type RoadClass, type RoadEdge, type SimMap } from '../../contracts';
import { canvas } from '../materials';
import { STATIONS } from '../../map/stations';
import { markSize, printMarks, spots } from './stations';

/** Metres per CSS pixel at each level. A tile is always 256 CSS pixels wide. */
export const LEVELS = [16, 8, 4, 2, 1, 0.5] as const;
const PX = 256;
// Marching squares samples a rim just outside each tile so that adjacent outlines meet.
const SAMPLES = 96, P = 3, N = SAMPLES + 2 * P + 1;
export type Kind = 'ground' | 'words';
export interface Tile { image: HTMLCanvasElement; done: boolean; used: number }
interface Job { key: string; run: Generator<void>; /** Smallest first. */ order: number; asked: number; keep: boolean }

interface Look { width: number; fill: string; rank: number; from: number; size: number }
/** Widths in metres are wider than life, as on any street map, so there is room for the name. `from` is the first level that shows it. */
const ROADS: Record<RoadClass, Look> = {
  motorway: { width: 26, fill: '#5b86c4', rank: 9, from: 0, size: 12 }, trunk: { width: 21, fill: '#f29a4c', rank: 8, from: 0, size: 11.5 }, primary: { width: 20, fill: '#f29a4c', rank: 7, from: 0, size: 11.5 },
  secondary: { width: 18, fill: '#fbdc6a', rank: 6, from: 0, size: 11 }, tertiary: { width: 15.5, fill: '#fdf0a8', rank: 5, from: 1, size: 10.5 }, unclassified: { width: 13.5, fill: '#fffefa', rank: 4, from: 2, size: 10 }, residential: { width: 12.5, fill: '#fffefa', rank: 3, from: 2, size: 9.5 },
  living_street: { width: 11, fill: '#fffefa', rank: 3, from: 3, size: 9.5 }, pedestrian: { width: 9.5, fill: '#f4dcd3', rank: 2, from: 3, size: 9 }, service: { width: 6.5, fill: '#fffefa', rank: 1, from: 4, size: 8.5 },
};
const LAND = '#f3eedf', PARK = '#c3dfa6', WATER = '#a9d4ec', BUILT = '#e7dcc8', LINE = '#6f675b', BLUE = '#2b6cb0', RED = '#b51f2b', INK = '#1d1c1a';
/** Laid over what lies outside the edge of the map. */ const BEYOND = 'rgba(176,172,164,.72)';
const SIGN = `"BL Sign", "Arial Narrow", sans-serif`;
const roadWidth = (l: Look, m: number): number => Math.max(l.rank > 6 ? 3 : l.rank > 4 ? 2.1 : l.rank > 2 ? 1 : 0.7, l.width / m);

/** What map makers do when a street is shorter than its name. */
const SHORT: [RegExp, string][] = [[/\bStreet$/, 'St'], [/\bRoad$/, 'Rd'], [/\bAvenue$/, 'Ave'], [/\bPlace$/, 'Pl'], [/\bSquare$/, 'Sq'], [/\bGardens$/, 'Gdns'], [/\bGarden$/, 'Gdn'], [/\bCourt$/, 'Ct'], [/\bLane$/, 'La'], [/\bTerrace$/, 'Ter'], [/\bCrescent$/, 'Cres'], [/\bBuildings$/, 'Bldgs'], [/\bPassage$/, 'Pas'], [/\bYard$/, 'Yd'], [/\bGrove$/, 'Gro'], [/\bEmbankment$/, 'Emb'], [/\bBridge$/, 'Bri'], [/\bUpper\b/, 'Up'], [/\bLower\b/, 'Lwr'], [/\bGreat\b/, 'Gt'], [/\bLittle\b/, 'Lit'], [/\bSaint\b/, 'St'], [/\bNorth\b/, 'Nth'], [/\bSouth\b/, 'Sth']];
export const shorten = (name: string): string => SHORT.reduce((n, [a, b]) => n.replace(a, b), name);

interface Glyph { ch: string; x: number; z: number; a: number }
interface Word { glyphs: Glyph[]; font: string; fill: string; halo: string; x0: number; z0: number; x1: number; z1: number }
/** One run of road with one name, as x,z pairs. */
export interface Chain { name: string; rank: number; cls: RoadClass; pts: number[]; length: number }

/** Joins edges that share a name into the longest runs that do not turn back on themselves. */
export function chains(edges: readonly RoadEdge[], names: readonly string[]): Chain[] {
  const at = new Map<number, number[]>(), used = new Set<number>(), out: Chain[] = [], key = (n: number, name: number): number => n * 65536 + name;
  for (const e of edges) if (e.name) for (const n of [e.a, e.b]) { const k = key(n, e.name), l = at.get(k); if (l) l.push(e.id); else at.set(k, [e.id]); }
  const from = (e: RoadEdge, node: number): number[] => { const p: number[] = [], q = e.line ?? e.pts; if (e.a === node) for (let i = 0; i < q.length; i += 3) p.push(q[i], q[i + 2]); else for (let i = q.length - 3; i >= 0; i -= 3) p.push(q[i], q[i + 2]); return p; };
  const grow = (start: RoadEdge, node: number): number[] => {
    const pts: number[] = []; let n = node, dx = 0, dz = 0; { const p = from(start, node === start.a ? start.b : start.a), l = p.length; dx = p[l - 2] - p[l - 4]; dz = p[l - 1] - p[l - 3]; }
    for (;;) {
      let best: RoadEdge | null = null, straight = 0.55; const d = Math.hypot(dx, dz) || 1;
      for (const id of at.get(key(n, start.name)) ?? []) { if (used.has(id)) continue; const e = edges[id], p = from(e, n), ex = p[2] - p[0], ez = p[3] - p[1], c = (ex * dx + ez * dz) / (d * (Math.hypot(ex, ez) || 1)); if (c > straight) { straight = c; best = e; } }
      if (!best) return pts; used.add(best.id); const p = from(best, n), l = p.length; for (let i = 2; i < l; i++) pts.push(p[i]); dx = p[l - 2] - p[l - 4]; dz = p[l - 1] - p[l - 3]; n = best.a === n ? best.b : best.a;
    }
  };
  for (const e of [...edges].sort((a, b) => ROADS[b.cls].rank - ROADS[a.cls].rank || b.length - a.length)) {
    if (!e.name || used.has(e.id) || e.tunnel) continue; used.add(e.id);
    const ahead = grow(e, e.b), behind = grow(e, e.a), pts: number[] = []; for (let i = behind.length - 2; i >= 0; i -= 2) pts.push(behind[i], behind[i + 1]); pts.push(...from(e, e.a), ...ahead);
    let length = 0; for (let i = 2; i < pts.length; i += 2) length += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
    out.push({ name: names[e.name], rank: ROADS[e.cls].rank, cls: e.cls, pts, length });
  }
  return out;
}

export class Atlas {
  private readonly tiles = new Map<string, Tile>(); private readonly queue = new Map<string, Job>(); private stamp = 0; private readonly cells = new Map<number, number[]>(); private runs: Chain[] | null = null; private readonly words = new Map<number, { list: Word[]; cells: Map<number, number[]>; done: boolean }>(); private wording: Generator<void> | null = null; private readonly pen: CanvasRenderingContext2D; private readonly widths = new Map<string, number>();
  /** Goes up when a tile is finished, so whoever is showing them knows to look again. */ version = 0;
  private lettered = false;
  constructor(readonly map: SimMap, readonly dpr = Math.min(2, typeof devicePixelRatio === 'number' ? devicePixelRatio : 1), private readonly room = 130) {
    this.pen = canvas(4, 4)[1];
    const ready = (): void => { this.lettered = true; }; Promise.all([`600 12px ${SIGN}`, `600 condensed 12px ${SIGN}`].map((f) => document.fonts.load(f))).then(ready, ready);
    for (const e of map.graph.edges) { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; const p = e.line ?? e.pts; for (let i = 0; i < p.length; i += 3) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 2]); z1 = Math.max(z1, p[i + 2]); } for (let a = Math.floor(x0 / 256); a <= Math.floor(x1 / 256); a++) for (let b = Math.floor(z0 / 256); b <= Math.floor(z1 / 256); b++) { const k = a * 4096 + b, l = this.cells.get(k); if (l) l.push(e.id); else this.cells.set(k, [e.id]); } }
  }
  /** The level to print at for a scale in CSS pixels per metre: never blown up by more than half, so names stay readable. */
  static level(scale: number): number { let l = 0; while (l < LEVELS.length - 1 && scale * LEVELS[l] > 1.5) l++; return l; }
  static span(level: number): number { return LEVELS[level] * PX; }

  /** Say this before asking for a screenful. Pages asked for before the last one and never printed are dropped. */
  begin(): void { this.stamp++; }
  /** A tile if it is ready, or null and it goes on the list, smallest `order` first; -1 only looks. `keep` holds its place in the queue whatever else is asked for. */
  tile(kind: Kind, level: number, i: number, j: number, order = 0, keep = false): Tile | null {
    const key = `${kind[0]}${level}_${i}_${j}`; let t = this.tiles.get(key);
    if (order >= 0 && !t?.done) {
      // Keep all ground ahead of the lettering on repeat requests, too.
      const priority = kind === 'ground' ? order : order + 1e6;
      const q = this.queue.get(key); if (q) { q.order = priority; q.asked = this.stamp; q.keep ||= keep; }
      else { const [image] = canvas(PX * this.dpr, PX * this.dpr); t = { image, done: false, used: 0 }; this.tiles.set(key, t); this.queue.set(key, { key, run: kind === 'ground' ? this.ground(t, level, i, j) : this.write(t, level, i, j), order: priority, asked: this.stamp, keep }); }
    }
    if (t) t.used = this.stamp;
    return t?.done ? t : null;
  }
  /** True while there is something left to print. */
  get busy(): boolean { return this.queue.size > 0 || this.wording !== null; }
  work(ms: number): void {
    const end = performance.now() + ms;
    while (performance.now() < end) {
      let job: Job | null = null;
      for (const q of this.queue.values()) { if (!q.keep && q.asked < this.stamp) { this.queue.delete(q.key); this.forget(q.key); continue; } if (!this.here(q.key)) continue; if (!job || q.order < job.order) job = q; }
      if (!job) { if (!this.wording) return; if (this.wording.next().done) this.wording = null; continue; }
      if (job.key[0] === 'w' && this.wording) { if (this.wording.next().done) this.wording = null; else continue; }
      if (job.run.next().done) { this.queue.delete(job.key); const t = this.tiles.get(job.key); if (t) t.done = true; this.version++; this.trim(); }
    }
  }
  /** Has the ground of this page arrived? Until then it stays on the list. */
  private here(key: string): boolean { const { arrived } = this.map; if (key[0] === 'w' || !arrived || arrived.whole) return true; const [level, i, j] = key.slice(1).split('_').map(Number), span = LEVELS[level] * PX; return arrived.here((i + 0.5) * span, (j + 0.5) * span, span * 0.8); }
  private forget(key: string): void { const t = this.tiles.get(key); if (t) { t.image.width = t.image.height = 0; this.tiles.delete(key); } }
  /** Forgets the printed pages nobody has looked at for longest. */
  private trim(): void { if (this.tiles.size <= this.room) return; const old = [...this.tiles].filter(([, t]) => t.done && t.used < this.stamp).sort((a, b) => a[1].used - b[1].used).slice(0, this.tiles.size - this.room); for (const [k] of old) this.forget(k); }
  dispose(): void { for (const k of [...this.tiles.keys()]) this.forget(k); this.queue.clear(); this.wording = null; }

  private near(x0: number, z0: number, x1: number, z1: number, level: number): RoadEdge[] {
    const ids = new Set<number>(), { edges } = this.map.graph; for (let a = Math.floor(x0 / 256); a <= Math.floor(x1 / 256); a++) for (let b = Math.floor(z0 / 256); b <= Math.floor(z1 / 256); b++) for (const id of this.cells.get(a * 4096 + b) ?? []) if (ROADS[edges[id].cls].from <= level) ids.add(id);
    return [...ids].map((id) => edges[id]).sort((p, q) => p.layer - q.layer || ROADS[p.cls].rank - ROADS[q.cls].rank || p.id - q.id);
  }
  private *ground(t: Tile, level: number, i: number, j: number): Generator<void> {
    const m = LEVELS[level], span = m * PX, x0 = i * span, z0 = j * span, g = t.image.getContext('2d')!, k = this.dpr / m, { map } = this;
    g.setTransform(k, 0, 0, k, -x0 * k, -z0 * k); g.fillStyle = LAND; g.fillRect(x0, z0, span, span); yield;
    yield* this.surfaces(g, x0, z0, span, m);
    if (level >= 3) {
      g.fillStyle = BUILT; g.strokeStyle = '#cfc1a8'; g.lineWidth = 0.6 * m; let n = 0;
      for (const s of map.solidsNear(x0 + span / 2, z0 + span / 2, span * 0.75)) { if (s.kind !== 'building') continue; g.beginPath(); const r = s.ring; for (let q = 0; q < r.length; q += 2) if (q) g.lineTo(r[q], r[q + 1]); else g.moveTo(r[q], r[q + 1]); g.closePath(); g.fill(); if (level >= 4) g.stroke(); if (++n % 24 === 0) yield; }
    }
    const pad = 30, edges = this.near(x0 - pad, z0 - pad, x0 + span + pad, z0 + span + pad, level); g.lineCap = 'round'; g.lineJoin = 'round';
    const line = (e: RoadEdge): void => { const p = e.line ?? e.pts; g.beginPath(); g.moveTo(p[0], p[2]); for (let q = 3; q < p.length; q += 3) g.lineTo(p[q], p[q + 2]); };
    // Outlines first, then every filling, so that junctions open into one another. Flyovers go on top as a whole.
    for (const layer of [...new Set(edges.map((e) => e.layer))].sort((a, b) => a - b)) {
      const here = edges.filter((e) => e.layer === layer); let n = 0;
      for (const e of here) { const l = ROADS[e.cls], w = roadWidth(l, m); if (e.tunnel || (w < 2.2 && l.rank < 5)) continue; line(e); g.lineCap = e.bridge && layer > 0 ? 'butt' : 'round'; g.strokeStyle = e.bridge ? '#3b3731' : LINE; g.lineWidth = (w + (e.bridge ? 2.4 : level >= 4 ? 1.5 : 1.1)) * m; g.stroke(); if (++n % 40 === 0) yield; }
      g.lineCap = 'round';
      for (const e of here) { const l = ROADS[e.cls], w = roadWidth(l, m); line(e); if (e.tunnel) { g.setLineDash([5 * m, 4 * m]); g.strokeStyle = LINE; g.lineWidth = 1.2 * m; g.stroke(); g.setLineDash([]); continue; } g.strokeStyle = w < 2.2 && l.rank < 5 ? '#b9ad98' : l.fill; g.lineWidth = w * m; g.stroke(); if (++n % 40 === 0) yield; }
    }
    if (level >= 5) { g.fillStyle = LINE; for (const e of edges) if (e.oneway && !e.tunnel && e.length > 26) this.arrow(g, e); }
    printMarks(g, level, m, x0, z0, span); this.beyond(g, x0, z0, span, m);
  }
  /** Where the cab does not go is faded, with a broken line round what is left. */
  private beyond(g: CanvasRenderingContext2D, x0: number, z0: number, span: number, m: number): void {
    const p = this.map.playable; if (p.length < 3) return;
    const round = (): void => { p.forEach((q, i) => { if (i) g.lineTo(q.x, q.z); else g.moveTo(q.x, q.z); }); g.closePath(); };
    g.save(); g.beginPath(); g.rect(x0, z0, span, span); g.clip(); g.beginPath(); g.rect(x0 - 1e5, z0 - 1e5, span + 2e5, span + 2e5); round(); g.fillStyle = BEYOND; g.fill('evenodd');
    g.beginPath(); round(); g.strokeStyle = LINE; g.lineWidth = 1.4 * m; g.setLineDash([7 * m, 5 * m]); g.stroke(); g.setLineDash([]); g.restore();
  }
  private arrow(g: CanvasRenderingContext2D, e: RoadEdge): void {
    const p = e.line ?? e.pts, n = p.length / 3, i = Math.max(1, Math.floor(n * 0.78)), a = i * 3 - 3, b = i * 3, h = Math.atan2(p[b + 2] - p[a + 2], p[b] - p[a]), x = p[a] + (p[b] - p[a]) * 0.6, z = p[a + 2] + (p[b + 2] - p[a + 2]) * 0.6;
    g.save(); g.translate(x, z); g.rotate(h); g.beginPath(); g.moveTo(3.2, 0); g.lineTo(-1.6, 1.9); g.lineTo(-1.6, -1.9); g.closePath(); g.fill(); g.fillRect(-4.4, -0.42, 3, 0.84); g.restore();
  }
  /** Both masks come from the same raster. Only look up each cell once and yield frequently on the dash. */
  private *surfaces(g: CanvasRenderingContext2D, x0: number, z0: number, span: number, m: number): Generator<void> {
    const c = span / SAMPLES, grass = new Uint8Array(N * N), water = new Uint8Array(N * N);
    let green = 0, blue = 0;
    for (let b = 1; b < N - 1; b++) {
      const z = z0 + (b - P) * c;
      for (let a = 1; a < N - 1; a++) {
        const surface = this.map.surface(x0 + (a - P) * c, z);
        if (surface === Surface.Grass) { grass[b * N + a] = 1; green++; }
        else if (surface === Surface.Water) { water[b * N + a] = 1; blue++; }
      }
      if (b % 5 === 0) yield;
    }
    if (green) yield* this.shapes(g, x0, z0, span, m, grass, green, PARK);
    if (blue) yield* this.shapes(g, x0, z0, span, m, water, blue, WATER);
  }
  private *shapes(g: CanvasRenderingContext2D, x0: number, z0: number, span: number, m: number, at: Uint8Array, count: number, fill: string): Generator<void> {
    const c = span / SAMPLES;
    g.fillStyle = fill;
    if (count === (N - 2) ** 2) { g.fillRect(x0, z0, span, span); return; }
    // Marching squares on a half-step grid: each piece of outline is filed under where it starts, then the pieces are followed round.
    const next = new Map<number, number[]>(), W = 2 * N, add = (ax: number, ay: number, bx: number, by: number): void => { const k = ay * W + ax, l = next.get(k); if (l) l.push(by * W + bx); else next.set(k, [by * W + bx]); };
    for (let b = 0; b < N - 1; b++) for (let a = 0; a < N - 1; a++) {
      if (a === 0 && b % 20 === 19) yield;
      const p = b * N + a, v = at[p] | (at[p + 1] << 1) | (at[p + N + 1] << 2) | (at[p + N] << 3); if (!v || v === 15) continue;
      const tx = 2 * a + 1, ty = 2 * b, rx = 2 * a + 2, ry = 2 * b + 1, ux = 2 * a + 1, uy = 2 * b + 2, lx = 2 * a, ly = 2 * b + 1;
      switch (v) { case 1: add(lx, ly, tx, ty); break; case 2: add(tx, ty, rx, ry); break; case 3: add(lx, ly, rx, ry); break; case 4: add(rx, ry, ux, uy); break; case 5: add(lx, ly, tx, ty); add(rx, ry, ux, uy); break; case 6: add(tx, ty, ux, uy); break; case 7: add(lx, ly, ux, uy); break;
        case 8: add(ux, uy, lx, ly); break; case 9: add(ux, uy, tx, ty); break; case 10: add(tx, ty, rx, ry); add(ux, uy, lx, ly); break; case 11: add(ux, uy, rx, ry); break; case 12: add(rx, ry, lx, ly); break; case 13: add(rx, ry, tx, ty); break; case 14: add(tx, ty, lx, ly); break; }
    }
    yield; g.beginPath(); const X = (k: number): number => x0 + ((k % W) / 2 - P) * c, Z = (k: number): number => z0 + (Math.floor(k / W) / 2 - P) * c;
    while (next.size) {
      const start = next.keys().next().value as number, run: number[] = []; let k = start;
      do { const l = next.get(k); if (!l) break; const e = l.pop()!; if (!l.length) next.delete(k); run.push(k); k = e; } while (k !== start);
      if (run.length < 4) continue; let area = 0; for (let q = 0; q < run.length; q++) { const p = run[q], o = run[(q + 1) % run.length]; area += X(p) * Z(o) - X(o) * Z(p); } if (Math.abs(area) / 2 < Math.max(60, 26 * m * m)) continue;
      const Q = (q: number): number => run[q % run.length]; g.moveTo((X(Q(0)) + X(Q(1))) / 2, (Z(Q(0)) + Z(Q(1))) / 2);
      for (let q = 1; q <= run.length; q++) g.quadraticCurveTo(X(Q(q)), Z(Q(q)), (X(Q(q)) + X(Q(q + 1))) / 2, (Z(Q(q)) + Z(Q(q + 1))) / 2); g.closePath();
    }
    g.fill('evenodd'); yield;
  }

  // ---- Words

  private widthOf(font: string, text: string): number { const k = font + text; let w = this.widths.get(k); if (w === undefined) { this.pen.font = font; w = this.pen.measureText(text).width; this.widths.set(k, w); } return w; }
  /** Decides, once for each level, where every name goes. Big roads first, and nothing on top of anything else. */
  private *place(level: number): Generator<void> {
    const m = LEVELS[level], own = this.words.get(level)!, taken = new Set<number>(), said = new Map<string, number[]>(), cell = 9, { graph, places } = this.map; while (!this.lettered) yield; this.runs ??= chains(graph.edges, graph.names); yield;
    const spot = (x: number, z: number): number => Math.floor(x / (cell * m)) * 65536 + Math.floor(z / (cell * m));
    const put = (w: Word): void => { const n = own.list.push(w) - 1, span = m * PX; for (let a = Math.floor(w.x0 / span); a <= Math.floor(w.x1 / span); a++) for (let b = Math.floor(w.z0 / span); b <= Math.floor(w.z1 / span); b++) { const k = a * 4096 + b, l = own.cells.get(k); if (l) l.push(n); else own.cells.set(k, [n]); } };
    const word = (glyphs: Glyph[], font: string, fill: string, halo: string, size: number): Word => { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const q of glyphs) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); } const p = size * m * 1.2; return { glyphs, font, fill, halo, x0: x0 - p, x1: x1 + p, z0: z0 - p, z1: z1 + p }; };
    let count = 0;
    const flat = (text: string, x: number, z: number, font: string, size: number, fill: string, must = false): boolean => {
      const w = this.widthOf(font, text) * m, cells: number[] = []; for (let a = -w / 2 - 3 * m; a <= w / 2 + 3 * m; a += cell * m * 0.8) for (const b of [-0.5, 0.35]) cells.push(spot(x + a, z + b * size * m)); if (!must && cells.some((c) => taken.has(c))) return false; for (const c of cells) taken.add(c);
      const glyphs: Glyph[] = []; let at = x - w / 2; for (const ch of text) { const cw = this.widthOf(font, ch) * m; glyphs.push({ ch, x: at + cw / 2, z, a: 0 }); at += cw; } put(word(glyphs, font, fill, LAND, size)); return true;
    };
    // Stations and the places everyone steers by. Nothing is written over a roundel.
    for (const s of spots(level)) { const w = (markSize(level) / 2) * m; for (let a = -w; a <= w; a += cell * m * 0.8) for (let b = -w * 0.8; b <= w; b += cell * m * 0.8) taken.add(spot(s.x + a, s.z + b)); }
    // Under its roundel, or where something else is in the way there, over it or beside it.
    if (level > 1) for (const s of STATIONS.stations) { const font = `700 condensed 11.5px ${SIGN}`, off = markSize(level) * 0.5 + 9, wide = this.widthOf(font, s.name) / 2 + markSize(level) * 0.5 + 5; for (const [dx, dz] of [[0, off], [0, -off], [wide, 0], [-wide, 0]]) if (flat(s.name, s.x + dx * m, s.z + dz * m, font, 11.5, RED)) break; }
    for (const p of [...places].sort((a, b) => rankOf(a) - rankOf(b))) {
      const r = rankOf(p); if (level < (r < 2 ? 2 : r < 4 ? 3 : r < 6 ? 4 : 5) || p.kind === 'street' || !p.real || (p.kind === 'station' && STATIONS.stations.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < 260))) continue; const size = r < 2 ? 11.5 : 10.5, station = p.kind === 'station';
      flat(p.name, p.x, p.z + (station ? size * 1.25 * m : 0), `${station ? 700 : 600} condensed ${size}px ${SIGN}`, size, station ? RED : p.kind === 'park' ? '#2f6b2a' : p.kind === 'bridge' ? BLUE : '#4a2f6b'); if (++count % 20 === 0) yield;
    }
    for (const c of this.runs) {
      const l = ROADS[c.cls]; if (l.from > level || (level < 2 && l.rank < 6) || (level === 2 && l.rank < 5)) continue;
      const px = c.length / m, room = roadWidth(l, m), size = Math.min(l.size + (level === 5 ? 3.5 : level === 4 ? 1 : 0), Math.max(room * 0.82, l.rank > 4 ? 9.5 : 8.6)); if (level > 2 && room < 5) continue;
      const font = `${l.rank > 5 ? 700 : 600} ${l.rank > 5 ? 'condensed' : 'extra-condensed'} ${size.toFixed(1)}px ${SIGN}`, name = l.rank > 6 ? c.name.toUpperCase() : c.name, gap = size * 0.06;
      let text = name, w = this.widthOf(font, text) + gap * text.length; if (w > px - 6) { text = shorten(c.name); if (l.rank > 6) text = text.toUpperCase(); w = this.widthOf(font, text) + gap * text.length; if (w > px - 4) continue; }
      const every = Math.max(330, w * 2.6), times = Math.max(1, Math.floor(px / every));
      for (let t = 0; t < times; t++) {
        const mid = ((t + 0.5) / times) * c.length;
        for (const nudge of [0, 0.22, -0.22, 0.4, -0.4]) {
          const start = mid + nudge * Math.min(every * m, c.length - w * m) - (w * m) / 2; if (start < 0 || start + w * m > c.length) { if (times === 1 && nudge === 0) continue; else continue; }
          const glyphs = this.bend(c.pts, start, text, font, gap, m); if (!glyphs) continue;
          const cells = glyphs.map((q) => spot(q.x, q.z)); if (cells.some((k) => taken.has(k))) continue;
          const midG = glyphs[glyphs.length >> 1], before = said.get(c.name) ?? []; let close = false; for (let q = 0; q < before.length; q += 2) if (Math.hypot(before[q] - midG.x, before[q + 1] - midG.z) < 210 * m) { close = true; break; } if (close) break;
          for (const q of glyphs) for (const [a, b] of [[0, 0], [0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]]) taken.add(spot(q.x + a * size * m, q.z + b * size * m)); said.set(c.name, [...before, midG.x, midG.z]);
          put(word(glyphs, font, INK, l.fill, size)); break;
        }
      }
      if (++count % 12 === 0) yield;
    }
    own.done = true;
  }
  /** Sets letters along a line, the right way up. Null if the road bends too hard for them. */
  private bend(pts: number[], start: number, text: string, font: string, gap: number, m: number): Glyph[] | null {
    const at = (d: number): { x: number; z: number; a: number } | null => { let left = d; for (let i = 2; i < pts.length; i += 2) { const dx = pts[i] - pts[i - 2], dz = pts[i + 1] - pts[i - 1], l = Math.hypot(dx, dz); if (left <= l) return { x: pts[i - 2] + (dx * left) / l, z: pts[i - 1] + (dz * left) / l, a: Math.atan2(dz, dx) }; left -= l; } return null; };
    const total = (this.widthOf(font, text) + gap * text.length) * m, a = at(start), b = at(start + total); if (!a || !b) return null; const back = b.x < a.x || (Math.abs(b.x - a.x) < 0.02 * total && b.z > a.z);
    if (Math.hypot(b.x - a.x, b.z - a.z) < total * 0.8) return null;
    const out: Glyph[] = []; let d = 0, last: number | null = null;
    for (const ch of text) {
      const w = (this.widthOf(font, ch) + gap) * m, c = d + w / 2, lead = at(start + (back ? total - c + w * 0.6 : Math.max(0, c - w * 0.6))), tail = at(start + (back ? Math.max(0, total - c - w * 0.6) : Math.min(total, c + w * 0.6))), p = at(start + (back ? total - c : c)); if (!p || !lead || !tail) return null;
      const angle = Math.atan2(tail.z - lead.z, tail.x - lead.x); if (last !== null) { let turn = Math.abs(angle - last); if (turn > Math.PI) turn = 2 * Math.PI - turn; if (turn > 0.42) return null; } last = angle; out.push({ ch, x: p.x, z: p.z, a: angle }); d += w;
    }
    return out;
  }
  private write(t: Tile, level: number, i: number, j: number): Generator<void> {
    if (!this.words.has(level)) { this.words.set(level, { list: [], cells: new Map(), done: false }); const before = this.wording, mine = this.place(level); this.wording = before ? (function* () { yield* before; yield* mine; })() : mine; }
    return this.letter(t, level, i, j);
  }
  private *letter(t: Tile, level: number, i: number, j: number): Generator<void> {
    const own = this.words.get(level)!; while (!own.done) yield;
    const m = LEVELS[level], span = m * PX, g = t.image.getContext('2d')!, k = this.dpr, x0 = i * span, z0 = j * span; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; let n = 0;
    for (const at of own.cells.get(i * 4096 + j) ?? []) {
      const w = own.list[at]; g.font = w.font;
      for (const pass of w.halo === LAND ? [0, 1] : [1]) for (const q of w.glyphs) { if (q.ch === ' ') continue; const c = Math.cos(q.a) * k, s = Math.sin(q.a) * k; g.setTransform(c, s, -s, c, ((q.x - x0) / m) * k, ((q.z - z0) / m) * k); if (pass) { g.fillStyle = w.fill; g.fillText(q.ch, 0, 0.6); } else { g.strokeStyle = 'rgba(250,246,234,.9)'; g.lineWidth = 3; g.strokeText(q.ch, 0, 0.6); } }
      if (++n % 10 === 0) yield;
    }
  }
}
const rankOf = (p: Place): number => ({ station: 0, landmark: 1, park: 1, bridge: 2, museum: 3, theatre: 5, hospital: 2, market: 3, court: 5, hotel: 5, shelter: 1, rank: 9, garage: 9, street: 9, pub: 6, club: 6, restaurant: 7, shop: 7, other: 8 })[p.kind] ?? 8;
