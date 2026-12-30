import { Surface, type GroundHit, type SimMap, type Solid } from '../contracts';
import type { Around } from './around';
import { clamp, ease, smooth } from './rig';

/** Rays are this long. Further away than that is sky. */
const REACH = 46, RAYS = 16;

/** What the place sounds like, from the map alone. Distances in metres, the rest 0 to 1. */
export interface SpaceView {
  /** To the nearest wall on either side of the cab. */ left: number; right: number;
  /** How boxed in the street is by buildings. */ narrow: number; /** Big square, park or river: the far walls answer late and faintly. */ open: number;
  /** Under a bridge or in a tunnel. */ roof: number; /** On a bridge, with nothing around but air. */ deck: number;
  /** Height of the walls about here. */ height: number; /** How much grass and how many trees there are around. */ green: number;
  /** Metres to water, and which way it is as a heading. */ water: number; waterAt: number;
}
export const OPEN_AIR = (): SpaceView => ({ left: REACH, right: REACH, narrow: 0, open: 1, roof: 0, deck: 0, height: 0, green: 0, water: 999, waterAt: 0 });

/** Distance along a ray to a closed outline, or Infinity. */
function hitRing(r: Float32Array, x: number, z: number, dx: number, dz: number): number {
  let best = Infinity;
  for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) {
    const ex = r[i] - r[k], ez = r[i + 1] - r[k + 1], den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue;
    const qx = r[k] - x, qz = r[k + 1] - z, t = (qx * ez - qz * ex) / den, u = (qx * dz - qz * dx) / den;
    if (t > 0 && u >= 0 && u <= 1 && t < best) best = t;
  }
  return best;
}
const boxFar = (s: Solid, x: number, z: number, reach: number): boolean => s.minX > x + reach || s.maxX < x - reach || s.minZ > z + reach || s.maxZ < z - reach;

/**
 * Feels its way round the cab with rays against the real building outlines, a few each frame, so it costs almost nothing.
 * Everything it reports moves smoothly.
 */
export class Space {
  readonly view = OPEN_AIR();
  private readonly reach = new Float32Array(RAYS).fill(REACH); private readonly tall = new Float32Array(RAYS); private ray = 0; private near: Solid[] = []; private nearX = 1e9; private nearZ = 1e9; private wait = 0; private spot = 0;
  private roof = 0; private deck = 0; private readonly hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: Surface.Road, edge: -1 };
  private readonly spots = new Float32Array(24 * 2); private wx = 0; private wz = 0; private wd = 999; private grass = 0; private greenNow = 0;
  /** Railway bridges and buildings over the road, once they have been fetched. The map itself only knows tunnels and flyovers. */ around: Around | null = null;
  constructor(private readonly map: SimMap) {}

  update(dt: number, x: number, y: number, z: number, heading: number): SpaceView {
    const { map, view } = this;
    if (Math.hypot(x - this.nearX, z - this.nearZ) > 8) {
      const far = Math.hypot(x - this.nearX, z - this.nearZ) > 60;
      this.near = map.solidsNear(x, z, REACH + 10).filter((s) => (s.kind === 'building' || s.kind === 'wall') && s.maxY > y + 2.6 && s.minY < y + 6); this.nearX = x; this.nearZ = z;
      if (far) { for (let i = 0; i < RAYS; i++) this.cast(i, x, y, z); this.overhead(x, y, z); for (let i = 0; i < 24; i++) this.look(x, z); this.settle(1e3, heading); return view; }
    }
    for (let i = 0; i < 4; i++) { this.cast(this.ray, x, y, z); this.ray = (this.ray + 1) % RAYS; }
    if ((this.wait -= dt) <= 0) { this.wait = 0.12; this.overhead(x, y, z); this.look(x, z); this.look(x, z); }
    this.settle(dt, heading); return view;
  }
  private cast(i: number, x: number, y: number, z: number): void {
    const a = (i / RAYS) * 2 * Math.PI, dx = Math.sin(a), dz = -Math.cos(a); let best = REACH, top = 0;
    for (const s of this.near) { if (boxFar(s, x, z, best)) continue; const d = hitRing(s.ring, x, z, dx, dz); if (d < best) { best = d; top = s.maxY - y; } }
    this.reach[i] = best; this.tall[i] = best < REACH ? top : 0;
  }
  /** Is there a road, or a tunnel roof, above? Is there one below? */
  private overhead(x: number, y: number, z: number): void {
    const { map } = this, g = map.ground(x, z, y + 9, this.hit), above = g.y > y + 3.2; const here = map.ground(x, z, y, this.hit), e = here.edge >= 0 ? map.graph.edges[here.edge] : null;
    const upstairs = !!e && (e.bridge || e.layer > 0); this.roof = above || e?.tunnel || (!upstairs && this.around?.roofed(x, z)) ? 1 : 0; this.deck = e?.bridge && !this.roof ? 1 : 0;
  }
  /** Samples the ground in a slow spiral, for water and grass. */
  private look(x: number, z: number): void {
    const i = this.spot, a = i * 2.399963, d = 12 + 9.2 * i; this.spot = (i + 1) % 24;
    if (i === 0) { this.greenNow = clamp(Math.max(this.grass / 24, 0.75 * (this.around?.leaves(x, z) ?? 0))); this.grass = 0; this.wd = Math.hypot(this.wx - x, this.wz - z) < 260 && this.spots[46] ? Math.hypot(this.wx - x, this.wz - z) : 999; this.spots[46] = 0; }
    const px = x + Math.sin(a) * d, pz = z - Math.cos(a) * d, s = this.map.surface(px, pz);
    if (s === Surface.Grass) this.grass++;
    if (s === Surface.Water && (!this.spots[46] || d < Math.hypot(this.wx - x, this.wz - z))) { this.wx = px; this.wz = pz; this.spots[46] = 1; this.wd = Math.min(this.wd, d); }
  }
  private settle(dt: number, heading: number): void {
    const v = this.view, at = (h: number): number => { const f = (((h / (2 * Math.PI)) % 1) + 1) % 1 * RAYS, i = Math.floor(f) % RAYS, k = f - Math.floor(f); return Math.min(this.reach[i] * (1 - k) + this.reach[(i + 1) % RAYS] * k, REACH); };
    // Sides: a small fan, so a shop doorway does not count as the end of the wall.
    const side = (h: number): number => Math.min(at(h), (at(h - 0.35) + at(h + 0.35)) * 0.5), l = side(heading - Math.PI / 2), r = side(heading + Math.PI / 2);
    let shut = 0, tall = 0, far = 0; for (let i = 0; i < RAYS; i++) { shut += 1 - this.reach[i] / REACH; tall += this.tall[i]; if (this.reach[i] > 24) far++; } shut /= RAYS; tall /= RAYS;
    const t = 0.35, narrow = clamp(smooth(shut, 0.18, 0.62) * smooth(tall, 1, 9));
    v.left = ease(v.left, l, dt, 0.2); v.right = ease(v.right, r, dt, 0.2); v.narrow = ease(v.narrow, narrow, dt, t); v.height = ease(v.height, tall, dt, 0.8);
    v.open = ease(v.open, clamp((far / RAYS - 0.3) * 1.7) * (1 - this.roof), dt, t); v.roof = ease(v.roof, this.roof, dt, 0.09); v.deck = ease(v.deck, this.deck, dt, 0.5); v.green = ease(v.green, this.greenNow, dt, 1.5);
    v.water = this.wd; v.waterAt = this.wd < 900 ? Math.atan2(this.wx - this.nearX, -(this.wz - this.nearZ)) : 0;
  }
  /** 1 when a building stands between two points, 0 when they can see each other. */
  blocked(x0: number, z0: number, x1: number, z1: number, y: number): number {
    const dx = x1 - x0, dz = z1 - z0, d = Math.hypot(dx, dz); if (d < 6) return 0;
    const solids = d < REACH + 8 && Math.hypot(x0 - this.nearX, z0 - this.nearZ) < 12 ? this.near : this.map.solidsNear((x0 + x1) / 2, (z0 + z1) / 2, d / 2);
    for (const s of solids) { if ((s.kind !== 'building' && s.kind !== 'wall') || s.maxY < y + 2.6 || s.minY > y + 6) continue; if (s.minX > Math.max(x0, x1) || s.maxX < Math.min(x0, x1) || s.minZ > Math.max(z0, z1) || s.maxZ < Math.min(z0, z1)) continue; if (hitRing(s.ring, x0, z0, dx / d, dz / d) < d - 1.5) return 1; }
    return 0;
  }
}

// ---------------------------------------------------------------- reverb

/** Makes the echo of a kind of place out of noise. The first 80 ms are separate bounces; after that it is a wash. */
function impulse(ctx: BaseAudioContext, o: { seconds: number; t60: number; late: number; bounces: readonly (readonly [number, number])[]; bright: number; bass: number; seed: number }): AudioBuffer {
  const sr = ctx.sampleRate, n = Math.floor(o.seconds * sr), b = ctx.createBuffer(2, n, sr); let s = o.seed >>> 0;
  const rnd = (): number => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2147483648 - 1; };
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c); let lo = 0, hi = 0, hp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, k = Math.exp((-6.9 * t) / o.t60), dull = 1 - Math.exp((-2 * Math.PI * (o.bright * (0.25 + 0.75 * Math.exp(-t * 5)))) / sr);
      const w = rnd() * k * Math.min(1, t / o.late); lo += dull * (w - lo); hi = lo - hp; hp += (1 - Math.exp((-2 * Math.PI * o.bass) / sr)) * (lo - hp); d[i] = hi * o.late ** 0.25;
    }
    for (const [at, g] of o.bounces) { const j = Math.floor(at * (c ? 1.07 : 0.95) * sr), w = Math.floor(0.0006 * sr) + 1; for (let k = 0; k < w * 3 && j + k < n; k++) d[j + k] += (g * (k < w ? 1 : -0.35)) / Math.sqrt(w); }
  }
  return b;
}

/** The three rooms a street can be, always running, faded one into another. */
export class Reverb {
  readonly input: GainNode; readonly output: GainNode; private readonly rooms: { gain: GainNode; last: number }[] = []; private readonly tone: BiquadFilterNode;
  constructor(private readonly ctx: BaseAudioContext, small: boolean) {
    this.input = ctx.createGain(); this.output = ctx.createGain(); this.tone = ctx.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 9000; this.tone.Q.value = 0.5; this.tone.connect(this.output);
    const s = small ? 0.6 : 1;
    const kinds = [
      { seconds: 1.5 * s, t60: 1.25 * s, late: 0.03, bright: 4200, bass: 130, seed: 11, bounces: [[0.022, 0.5], [0.041, 0.38], [0.067, 0.27], [0.093, 0.2], [0.128, 0.14]] },
      { seconds: 2.3 * s, t60: 2.1 * s, late: 0.008, bright: 5200, bass: 80, seed: 23, bounces: [[0.011, 0.6], [0.019, 0.55], [0.031, 0.45], [0.046, 0.38], [0.063, 0.3]] },
      { seconds: 1.9 * s, t60: 1.7 * s, late: 0.16, bright: 2600, bass: 160, seed: 37, bounces: [[0.16, 0.5], [0.235, 0.4], [0.31, 0.22]] },
    ] as const;
    for (const k of kinds) { const g = ctx.createGain(), c = ctx.createConvolver(); g.gain.value = 0; c.normalize = true; c.buffer = impulse(ctx, k); this.input.connect(g); g.connect(c); c.connect(this.tone); this.rooms.push({ gain: g, last: -1 }); }
  }
  /** Snow swallows it: `soft` 0 to 1. */
  update(v: SpaceView, soft: number, now: number): void {
    const dry = 1 - 0.75 * soft, levels = [(0.2 + 0.8 * v.narrow) * (1 - v.roof) * (1 - 0.6 * v.deck) * dry, v.roof * 1.35, v.open * 0.5 * (1 - v.roof) * dry];
    levels.forEach((g, i) => { const r = this.rooms[i]; if (Math.abs(g - r.last) > 0.01) { r.last = g; r.gain.gain.setTargetAtTime(g, now, 0.12); } });
    this.tone.frequency.setTargetAtTime(9000 - 6500 * soft, now, 0.5);
  }
  dispose(): void { this.input.disconnect(); this.output.disconnect(); }
}

/** The two nearest walls, one bounce each: what makes your own tyres whisper back at you, and stop when a side street opens. */
export class Walls {
  readonly input: GainNode; private readonly sides: { delay: DelayNode; gain: GainNode; tone: BiquadFilterNode }[] = [];
  constructor(ctx: BaseAudioContext, to: AudioNode) {
    this.input = ctx.createGain();
    for (const p of [-0.75, 0.75]) { const delay = ctx.createDelay(0.4), tone = ctx.createBiquadFilter(), gain = ctx.createGain(), pan = ctx.createStereoPanner(); delay.delayTime.value = 0.05; tone.type = 'lowpass'; tone.frequency.value = 3200; tone.Q.value = 0.3; gain.gain.value = 0; pan.pan.value = p; this.input.connect(delay); delay.connect(tone); tone.connect(gain); gain.connect(pan); pan.connect(to); this.sides.push({ delay, gain, tone }); }
  }
  update(v: SpaceView, soft: number, now: number): void {
    [v.left, v.right].forEach((d, i) => {
      const s = this.sides[i], under = v.roof, level = d > 40 ? 0 : (0.95 / (1 + d / 5)) * (1 - 0.8 * soft) * (1 + 0.5 * under);
      s.delay.delayTime.setTargetAtTime(clamp((2 * Math.max(1, d)) / 343, 0.004, 0.39), now, 0.18); s.gain.gain.setTargetAtTime(level, now, 0.09);
    });
  }
}
