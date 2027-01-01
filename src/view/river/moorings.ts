import { Matrix4, Quaternion, Vector3, Euler } from 'three';
import type { SimMap } from '../../contracts';
import { barges, buoys, houseboats, piers, ships, jetties } from '../../sim/river/places';
import { SIZE } from '../../sim/river/places';

/** Something that lies or stands in the river for good. */
export interface Fixture {
  model: string; x: number; z: number; /** Radians from north. */ h: number; /** Stretch of the drawing: across, up, along. */ sx: number; sy: number; sz: number;
  /** `float` rides on the tide but never sinks below `ground`; `stand` is fixed at height `ground`; `brow` hangs between quay and pontoon. */ how: 'float' | 'stand' | 'brow'; ground: number; to?: { x: number; z: number; /** Above the water. */ up: number };
  /** Metres to which it is worth drawing, and from its middle to its ends. */ far: number; radius: number; /** Which colours, and whether the lamps are on after dark. */ variant: number; lit: number; load: number;
}
const R = Math.PI / 180;
/** Length and width of the drawings that come in one size and are stretched to fit. */
const DRAWN: Record<string, [number, number]> = { 'pt-bare': [30, 8], 'pt-canopy': [30, 8], 'pt-vault': [30, 8], 'pt-hut': [30, 8], 'pt-steel': [30, 8], rnli: [50, 11.6], brow: [30, 3], 'brow-vault': [30, 3], jetty: [10, 4], 'hb-ark': [22, 5.4], 'hb-barge': [24, 5], 'hb-long': [18, 3.6], dutch: [30, 6.4] };
const hash = (n: number): number => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

/** Where the ground has not arrived yet nobody knows how high the quay is, and the gangway is left out until then: `ground` is NaN. */
export function fixtures(map: SimMap): Fixture[] {
  const out: Fixture[] = [], put = (f: Partial<Fixture> & Pick<Fixture, 'model' | 'x' | 'z' | 'h'>): void => { out.push({ sx: 1, sy: 1, sz: 1, how: 'float', ground: -9, far: 1400, radius: 20, variant: 0, lit: 1, load: 0.4, ...f }); };
  const quay = (x: number, z: number): number => { let y = 0; for (const [a, b] of [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4], [8, 0], [-8, 0], [0, 8], [0, -8]]) { const g = map.ground(x + a, z + b, 60).y; if (g > y && g < 9.5) y = g; } return y > 3.4 ? y : 6; };
  for (const p of piers) {
    const a = p.h * R, f = [Math.sin(a), -Math.cos(a)], r = [Math.cos(a) * p.side, Math.sin(a) * p.side], model = p.kind === 'rnli' ? 'rnli' : `pt-${p.kind === 'walk' ? 'bare' : p.kind}`, [L, W] = DRAWN[model], n = p.kind === 'rnli' ? 1 : Math.max(1, Math.round(p.l / L)), each = p.l / n, wood = p.kind === 'vault' || p.kind === 'hut' || p.kind === 'walk';
    for (let i = 0; i < n; i++) { const o = (i + 0.5) * each - p.l / 2, m = model === 'pt-hut' && i !== n >> 1 ? 'pt-bare' : model; put({ model: m, x: p.x + f[0] * o, z: p.z + f[1] * o, h: a + (p.side < 0 ? Math.PI : 0), sx: p.w / W, sz: each / L, radius: each * 0.6, far: 1600, variant: i, load: 0.5 }); }
    const piles = Math.max(2, Math.round(p.l / 26)); for (let i = 0; i < piles; i++) { const o = piles === 2 ? (i ? 0.36 : -0.36) * p.l : ((i + 0.5) / piles - 0.5) * p.l, s = -(p.w / 2 + 0.75); put({ model: wood ? 'post' : 'pile', x: p.x + f[0] * o + r[0] * s, z: p.z + f[1] * o + r[1] * s, h: a, how: 'stand', ground: 0, radius: 8, far: 900 }); }
    for (const [x0, z0, x1, z1] of p.brow) { const long = Math.hypot(x1 - x0, z1 - z0); put({ model: p.kind === 'vault' ? 'brow-vault' : long > 9 ? 'brow' : 'jetty', x: x0, z: z0, h: Math.atan2(x1 - x0, -(z1 - z0)), how: 'brow', to: { x: x1, z: z1, up: 0.95 }, radius: long * 0.6, far: 1200, sz: long }); let y = NaN; Object.defineProperty(out[out.length - 1], 'ground', { get: () => (Number.isNaN(y) && (map.arrived?.here(x0, z0, 12) ?? true) ? (y = quay(x0, z0)) : y) }); }
  }
  for (const s of ships) { const [L] = DRAWN[s.model] ?? [0], k = s.l && L ? s.l / L : 1; put({ model: s.model, x: s.x, z: s.z, h: s.h * R, sx: k > 1 ? 1 + (k - 1) * 0.4 : k, sy: 1, sz: k, radius: s.model === 'belfast' ? 96 : 42, far: 3000, lit: 1, load: 0.6, variant: s.id.length, ground: s.id === 'tamesis' || s.id === 'battersea-barge' ? 0.3 : -9 }); }
  barges.forEach((b, i) => put({ model: b.model, x: b.x, z: b.z, h: b.h * R, radius: SIZE[b.model][0] * 0.6, far: 1800, variant: i, lit: 0.6 }));
  buoys.forEach(([x, z, k], i) => put({ model: k ? 'barrel' : 'buoy', x, z, h: i, radius: 3, far: 700, variant: i }));
  houseboats.forEach(([x, z, h, l, w], i) => {
    const q = hash(i), turn = hash(i + 50) < 0.5 ? 180 : 0, model = l < 17 ? (w < 3.2 ? 'hb-long' : q < 0.6 ? 'hb-ark' : 'hb-long') : q < 0.42 ? 'hb-ark' : q < 0.8 ? 'hb-barge' : 'dutch', [L, W] = DRAWN[model];
    put({ model, x, z, h: (h + turn) * R, sx: Math.min(1.35, Math.max(0.6, (w - 0.35) / W)), sy: 0.86 + 0.26 * hash(i + 9), sz: (l - 0.6) / L, radius: l * 0.6, far: 1100, variant: i, ground: x < -2500 ? 0.4 : x > 4000 ? -0.6 : -9, lit: 0.8, load: 0.12 });
  });
  for (const { path, w, y } of jetties) path.slice(1).forEach(([x1, z1], i) => { const [x0, z0] = path[i], long = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(long / 10)), h = Math.atan2(x1 - x0, -(z1 - z0)); for (let k = 0; k < n; k++) { const u = (k + 0.5) / n; put({ model: 'jetty', x: x0 + (x1 - x0) * u, z: z0 + (z1 - z0) * u, h, how: 'stand', ground: y, sx: w / 4, sz: long / n / 10, radius: 8, far: 1200 }); } });
  return out;
}

const q = new Quaternion(), e = new Euler(0, 0, 0, 'YXZ'), at = new Vector3(), size = new Vector3();
/** Where it is at this height of the tide. */
export function seat(f: Fixture, level: number, time: number, m: Matrix4): Matrix4 {
  if (f.how === 'brow') { const y0 = f.ground + 0.1, y1 = level + f.to!.up, dy = y1 - y0, long = Math.hypot(f.sz, dy); return m.compose(at.set((f.x + f.to!.x) / 2, (y0 + y1) / 2, (f.z + f.to!.z) / 2), q.setFromEuler(e.set(Math.atan2(dy, f.sz), -f.h, 0)), size.set(1, 1, long / (f.model === 'jetty' ? 10 : 30))); }
  if (f.how === 'stand') return m.compose(at.set(f.x, f.ground, f.z), q.setFromEuler(e.set(0, -f.h, 0)), size.set(f.sx, f.sy, f.sz));
  const dry = f.ground > level, k = dry ? 0 : Math.min(1, 9 / f.radius), s = f.x * 0.7 + f.z; return m.compose(at.set(f.x, Math.max(level, f.ground) + 0.03 * k * Math.sin(time * 0.9 + s), f.z), q.setFromEuler(e.set(0.006 * k * Math.sin(time * 0.7 + s), -f.h, 0.016 * k * Math.sin(time * 0.83 + s * 1.3) + (dry ? 0.02 * Math.sin(s) : 0))), size.set(f.sx, f.sy, f.sz));
}
