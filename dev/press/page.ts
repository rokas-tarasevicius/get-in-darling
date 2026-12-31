/**
 * The half of `dev/press.mjs` that runs in the page: it takes the finished game by `window.__bl`, moves it on frame by frame, tells the camera where to be, and sends
 * every picture out as plain pixels. Nothing in here is part of the game, and the game knows nothing of it: it reaches into the parts of the session by their names,
 * so whoever renames one of `stage.city.post.pFilm`, `tiles.wear` and the like has to look here as well (`need` says which one has gone).
 */
import { FloatType, HalfFloatType, LinearFilter, NearestFilter, NoColorSpace, RGBAFormat, UnsignedByteType, WebGLRenderTarget, type PerspectiveCamera, type WebGLRenderer } from 'three';
import { NO_INPUT, type CabInput, type CabState, type SimMap } from '../../src/contracts';
import type { CameraPose } from '../../src/view/camera';
import { Pass } from '../../src/view/core/gpu';
import { U } from '../../src/view/core/shared';
import { eased, Follow, reckon, type Key, type Lens } from './moves';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;
export interface Hands extends Partial<CabInput> { /** Seconds of the film from which this holds; the time before the film is negative. */ t: number }
export interface Shot {
  name: string; at: [x: number, z: number, degrees: number] | string; time: string; month: number; day?: number; weekday?: number; weather: string; /** Changes to the weather that is drawn: cloud, wet, fog and so on. */ tweak?: Record<number, number>;
  seed?: number; crowd?: number; /** Seconds that go by before the film begins. */ lead?: number; seconds: number; fps?: number;
  drive?: 'stand' | { to: [number, number][] } | { hands: Hands[] }; /** One of the game's own views, or keys. */ camera: 'chase' | 'bonnet' | 'seat' | 'cinematic' | Key[]; /** How a camera with keys goes from one to the next. */ ease?: 'through' | 'inout' | 'in' | 'out' | 'linear';
  /** Seconds in which a camera that belongs to the cab gives in to its turns and bumps. */ soft?: number; /** Trembling of a hand that holds the camera, 0 to 1. */ hand?: number;
  /** For the game's own views: what is sharp. Keys bring their own. */ lens?: Lens; /** Share of the frame during which the shutter is open. */ shutter?: number; hud?: boolean; radio?: string; /** Metres round a camera with keys in which nobody walks and nothing drives (it is not drawn), so that nothing fills the picture. */ clear?: number;
}
export interface Orders { width: number; height: number; /** The picture is drawn so many times larger each way and brought down. */ over: number; samples: number; fps: number; post: string; /** Bring the game this far without a picture. */ hud: boolean }

const bl = (): Any => (window as Any).__bl, sleep = (ms: number): Promise<void> => new Promise((go) => setTimeout(go, ms)), send = globalThis.fetch.bind(globalThis);
function need<T>(o: Any, ...path: string[]): T { let at = o; for (const p of path) { at = at?.[p]; if (at === undefined) throw new Error(`The game has no ${path.join('.')} any more: dev/press/page.ts has to learn its new name`); } return at as T; }

/** To light, added up, and back: many pictures laid over each other the way a film sees them while the shutter is open. */
const LIGHT = 'vec3 lin(vec3 c){ return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)); } vec3 enc(vec3 c){ return mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c)); }';
const ADD = `uniform sampler2D tNew, tSum; uniform int uOver; uniform float uFirst; ${LIGHT}
void main(){ ivec2 p=ivec2(gl_FragCoord.xy); vec3 s=vec3(0.); for(int y=0;y<uOver;y++) for(int x=0;x<uOver;x++) s+=lin(clamp(texelFetch(tNew,p*uOver+ivec2(x,y),0).rgb,0.,1.)); s/=float(uOver*uOver); o=vec4(s+(uFirst>.5?vec3(0.):texelFetch(tSum,p,0).rgb),1.); }`;
/** Upside down, because the first row of a file is the top one, with less than one step of noise, so that a clear sky has no bands. */
const OUT = `uniform sampler2D tSum; uniform float uN, uFlip, uSeed; ${LIGHT} float n(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void main(){ ivec2 s=textureSize(tSum,0), p=ivec2(gl_FragCoord.xy); if(uFlip>.5) p.y=s.y-1-p.y; vec3 c=enc(texelFetch(tSum,p,0).rgb/uN); o=vec4(c+(n(gl_FragCoord.xy+uSeed*5.588238)-.5)/255.,1.); }`;
/**
 * The same as brightness and colour difference, the way a film file holds them (BT.709, 16 to 235, 4:2:0 with the colour on the left pixel of two): all of the brightness, then the two
 * colours at half the size, four bytes to a pixel of the target. That is 2.7 times less to send than four bytes a pixel, and the encoder takes it as it is.
 */
const YUV = `uniform sampler2D tSum; uniform float uN, uSeed; ${LIGHT} float n(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))))-.5; }
vec3 at(ivec2 p, ivec2 s){ p=clamp(p,ivec2(0),s-1); p.y=s.y-1-p.y; return enc(texelFetch(tSum,p,0).rgb/uN); }
void main(){ ivec2 s=textureSize(tSum,0), q=ivec2(gl_FragCoord.xy); vec4 r=vec4(0.); for(int i=0;i<4;i++){ int x=q.x*4+i; float v;
  if(q.y<s.y) v=16.+219.*dot(at(ivec2(x,q.y),s),vec3(.2126,.7152,.0722))+n(vec2(x,q.y)+uSeed*5.588238);
  else { int k=(q.y-s.y)*s.x+x, half_=s.x/2, all=half_*(s.y/2); bool red=k>=all; if(red) k-=all; ivec2 c=ivec2(k%half_,k/half_)*2; vec3 m=vec3(0.); for(int y=0;y<2;y++) m+=at(c+ivec2(-1,y),s)*.125+at(c+ivec2(0,y),s)*.25+at(c+ivec2(1,y),s)*.125;
    float l=dot(m,vec3(.2126,.7152,.0722)); v=128.+224.*(red?(m.r-l)/1.5748:(m.b-l)/1.8556)+n(vec2(c)+uSeed*3.1+7.); }
  r[i]=clamp(floor(v+.5),0.,255.)/255.; } o=r; }`;

export class Press {
  private readonly s: Any = need(bl(), 'session'); private readonly stage: Any = need(this.s, 'stage'); private readonly city: Any = need(this.stage, 'city'); private readonly r: WebGLRenderer = need(this.city, 'renderer'); private readonly map: SimMap = need(this.s, 'world', 'map');
  private full: WebGLRenderTarget; private sums: WebGLRenderTarget[]; private outs: WebGLRenderTarget[]; private tapes: WebGLRenderTarget[]; private yuv: Pass; private add: Pass; private out: Pass; private turn = 0;
  /** Seconds of the film, below nothing before it begins. */ now = 0; frame = 0; private drawn = true; private follow: Follow; private off: [number, number] = [0, 0]; private lens: Lens | null = null; private pinned = -1; private late: (() => void) | null = null; private inside = 0;
  /** Where the cab was at each frame: two runs of the same shot must agree. */ readonly track: number[][] = []; readonly notes: string[] = [];

  constructor(readonly shot: Shot, readonly o: Orders) {
    const { width: w, height: h, over } = o, make = (x: number, y: number, type: typeof FloatType | typeof HalfFloatType | typeof UnsignedByteType): WebGLRenderTarget => { const t = new WebGLRenderTarget(x, y, { type, format: RGBAFormat, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false }); t.texture.colorSpace = NoColorSpace; return t; };
    this.full = make(w * over, h * over, HalfFloatType); this.full.texture.minFilter = this.full.texture.magFilter = LinearFilter; this.sums = [make(w, h, FloatType), make(w, h, FloatType)]; this.outs = [make(w, h, UnsignedByteType)]; this.tapes = [0, 1, 2].map(() => make(w / 4, h * 1.5, UnsignedByteType)); this.yuv = new Pass(YUV, { tSum: { value: null }, uN: { value: 1 }, uSeed: { value: 0 } });
    this.add = new Pass(ADD, { tNew: { value: this.full.texture }, tSum: { value: null }, uOver: { value: over }, uFirst: { value: 1 } }); this.out = new Pass(OUT, { tSum: { value: null }, uN: { value: 1 }, uFlip: { value: 1 }, uSeed: { value: 0 } });
    this.follow = new Follow(shot.soft ?? 0.35); this.patch();
  }

  /** Takes hold of the picture: its size, where it goes, the camera, and what is drawn at all. */
  private patch(): void {
    const { city, stage, s, r } = this, { width: w, height: h, over, hud } = this.o, post = need<Any>(city, 'post'), W = w * over, H = h * over;
    // The size of what is drawn has nothing to do with the page any more. Finer pictures on the walls than the pixels ask for, where many are laid over each other.
    const bias = over > 1 ? 0 : -Math.min(0.8, Math.log2(this.o.samples + 1) * 0.2);
    stage.fit = city.resize = city.fit = (): void => { if (hud && (r.domElement.width !== w || r.domElement.height !== h)) r.setSize(w, h, false); if (!hud && r.domElement.width !== 64) r.setSize(64, 36, false); city.camera.aspect = w / h; city.camera.updateProjectionMatrix(); post.set.scale = 1; U.uBias.value = bias; U.uKeen.value = 2 ** bias; post.resize(W, H); need<Any>(city, 'mirror').resize(W, H, city.look.mirror); }; stage.fit();
    const film = need<Any>(post, 'pFilm'), print = film.draw.bind(film); film.draw = (x: WebGLRenderer, to: WebGLRenderTarget | null) => print(x, to ?? this.full);
    // Everything shows, whether or not the chip thinks a house hides it: its answer comes a picture late. And shadows as far as a camera on a roof sees them.
    need<Any>(city, 'tiles', 'veil').on = false; const reach = need<number[]>(city, 'shadows', 'reach'); [reach[0], reach[1], reach[2]] = [26, 125, 400]; city.shadows.invalidate(); need<Any>(city, 'lib').rush();
    if (hud) { const back = need<Any>(stage, 'back'), show = back.show.bind(back); back.show = (...a: unknown[]) => { this.late = () => show(...a); }; }
    // The camera, and the streets round it instead of round the cab when it is far away.
    const aim = stage.aim.bind(stage); stage.aim = (m: Any): void => { m.pose = this.pose(m.cab, m.dt) ?? null; aim(m); const c = city.camera as PerspectiveCamera; city.lens = null; this.shift(c); };
    const update = city.update.bind(city), tweak = this.shot.tweak; city.update = (f: Any): void => { const c = city.camera.position, d = Math.hypot(c.x - f.focus.x, c.z - f.focus.z), k = Math.min(1, Math.max(0, (d - 70) / 130)), x = f.focus.x + (c.x - f.focus.x) * k, z = f.focus.z + (c.z - f.focus.z) * k; update({ ...f, ...(k ? { focus: { x, y: this.map.ground(x, z, f.focus.y + 1).y, z } } : {}), ...(tweak ? { weather: { ...f.weather, ...tweak } } : {}) }); };
    for (const who of ['people', 'traffic'] as const) { const view = need<Any>(stage, who), list = who === 'people' ? 'peds' : 'vehicles', draw = view.update.bind(view); view.update = (sim: Any, ...a: unknown[]): void => { const e = city.camera.position, d = typeof this.shot.camera === 'string' ? 0 : this.shot.clear ?? 0; draw(d ? Object.create(sim, { [list]: { value: sim[list].filter((q: Any) => Math.hypot(q.x - e.x, q.z - e.z) > d + (q.length ?? 0) / 2 || q.y + (q.height ?? 2) < e.y - d) } }) : sim, ...a); }; }
    const render = city.render.bind(city); city.render = (): void => { if (this.drawn) render(); };
    // A piece of a frame that is nearly a sixtieth of a second must not be taken for one.
    const go = need<Any>(s, 'stepper'), advance = go.advance.bind(go); go.advance = (dt: number, read: () => CabInput): number => (Math.abs(dt - 1 / 60) < 0.0017 && Math.abs(dt - 1 / 60) > 1e-9 ? advance(dt / 2, read) + advance(dt / 2, read) : advance(dt, read));
    need<Any>(s, 'feet'); const { drive } = this.shot, feet = s.feet.bind(s), hands = drive && typeof drive === 'object' && 'hands' in drive ? [...drive.hands].sort((a, b) => a.t - b.t) : null;
    s.feet = (title: boolean): CabInput => { if (drive === 'stand') return { ...NO_INPUT, brake: 1, handbrake: true }; if (!hands) return feet(title); const t = this.now; let i = hands.findIndex((k) => k.t > t); if (i < 0) i = hands.length; const a = hands[Math.max(0, i - 1)]!, b = hands[Math.min(hands.length - 1, i)]!, k = b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 0, mid = (n: 'throttle' | 'brake' | 'steer'): number => (a[n] ?? 0) + ((b[n] ?? 0) - (a[n] ?? 0)) * k; return { ...NO_INPUT, ...a, throttle: mid('throttle'), brake: mid('brake'), steer: mid('steer') } as CabInput; };
  }

  /** The camera of this moment, or null for the game's own. */
  private pose(cab: CabState, dt: number): CameraPose | null {
    const { shot, map } = this, c = this.follow.step(cab, dt); this.lens = shot.lens ?? null; if (typeof shot.camera === 'string') return null;
    const p = reckon(shot.camera, this.now, eased(shot.ease ?? (shot.camera.length > 2 ? 'through' : 'inout')), c, cab, (x, z, y) => map.ground(x, z, y).y); this.lens = p.lens;
    const h = (shot.hand ?? 0) * 0.006, t = this.now, wave = (a: number, b: number, d: number): number => Math.sin(t * a) * 0.5 + Math.sin(t * b + 1.7) * 0.3 + Math.sin(t * d + 4.1) * 0.2;
    if (this.drawn && map.solidsNear(p.x, p.z, 0.1).some((q) => q.kind === 'building' && q.maxY > p.y && q.minY < p.y && within(q.ring, p.x, p.z)) && this.inside++ % 30 === 0) this.notes.push(`at ${this.now.toFixed(1)} s the camera is inside a building (${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)})`);
    if (this.drawn && !shot.clear) for (const q of this.s.world.vehicles) { const dx = p.x - q.x, dz = p.z - q.z, a = Math.abs(dx * Math.sin(q.heading) - dz * Math.cos(q.heading)), b = Math.abs(dx * Math.cos(q.heading) + dz * Math.sin(q.heading)); if (a < q.length / 2 + 0.2 && b < q.width / 2 + 0.2 && p.y < q.y + (q.kind === 'bus' ? 4.5 : q.length > 6 ? 3.6 : 2.2) && this.inside++ % 30 === 0) this.notes.push(`at ${this.now.toFixed(1)} s the camera is inside a ${q.kind}: go another way, higher, or set "clear": 3`); }
    return { x: p.x, y: p.y, z: p.z, heading: p.heading + h * wave(2.1, 3.7, 7.3), pitch: p.pitch + h * 0.8 * wave(1.7, 4.3, 6.1), roll: p.roll + h * 0.5 * wave(1.3, 2.9, 5.3), fov: p.fov, near: p.near };
  }
  /** Moves the eye to one point of a real lens, and the picture back, so that only what is not at the focus moves. */
  private shift(c: PerspectiveCamera): void {
    const { width: w, height: h } = this.o, open = this.lens?.open ?? 0, [a, b] = this.off; if (!open || (!a && !b)) { if (c.view) c.clearViewOffset(); return; }
    const f = Math.max(0.3, this.focus()), dx = (a * open) / 2, dy = (b * open) / 2, e = c.matrixWorld.elements; c.clearViewOffset(); c.updateMatrixWorld(); const X = c.projectionMatrix.elements[0]!, Y = c.projectionMatrix.elements[5]!;
    c.position.x += e[0]! * dx + e[4]! * dy; c.position.y += e[1]! * dx + e[5]! * dy; c.position.z += e[2]! * dx + e[6]! * dy; c.setViewOffset(w, h, (-dx * X * w) / (2 * f), (dy * Y * h) / (2 * f), w, h); c.updateMatrixWorld();
  }
  /** Metres to what is sharp. */
  private focus(): number { const f = this.lens?.focus ?? 'cab', p = this.city.camera.position, c = this.s.stepper.cab as CabState; return typeof f === 'number' ? f : Math.max(0.5, Math.hypot(p.x - c.x, p.y - c.y - 0.9, p.z - c.z) - 1.2); }

  // ---- Time

  /** Puts everything where the shot begins, and lets the time before it go by. */
  async begin(): Promise<void> {
    const { s, shot, city } = this, { world, game } = s, at = typeof shot.at === 'string' ? null : shot.at, c = world.cab, x = at?.[0] ?? c.x, z = at?.[1] ?? c.z, heading = at ? (at[2] * Math.PI) / 180 : c.heading;
    const [h, m] = shot.time.split(':').map(Number); world.setClock({ month: shot.month, day: shot.day ?? 14, weekday: shot.weekday ?? 3, minutes: h! * 60 + m! }); world.setWeather(shot.weather, 0); world.placeCab(x, z, heading); s.last = { x, z }; this.stage.cut(c); this.now = -(shot.lead ?? 5); s.bot.on = !shot.drive || (typeof shot.drive === 'object' && 'to' in shot.drive); if (!s.bot.on) game.setPin(null);
    if (typeof shot.camera === 'string') s.look(shot.camera); else this.stage.setMode('chase'); this.drawn = false; await city.preload(x, z, 420);
    const frames = Math.round((shot.lead ?? 5) * this.o.fps); for (let i = 0; i < frames; i++) { this.lead(); if (i % 20 === 19) await sleep(0); }
    this.now = 0; this.frame = 0;
  }
  private lead(): void { this.steer(); this.now += 1 / this.o.fps; this.s.frame(0, 1 / this.o.fps); }
  /** The next place to drive to, when the last one is near. */
  private steer(): void {
    const d = this.shot.drive; if (d && typeof d === 'object' && 'to' in d) { const c = this.s.world.cab; if (this.pinned < 0 || (this.pinned < d.to.length - 1 && Math.hypot(c.x - d.to[this.pinned]![0], c.z - d.to[this.pinned]![1]) < 25)) { const [x, z] = d.to[++this.pinned]!; this.s.game.setPin({ x, z }); } }
  }
  /** One frame of film without a picture: the same steps, so that whoever begins in the middle meets the same people with the same foot in front. */
  skip(): void { this.drawn = false; this.steer(); this.frame++; this.now = this.frame / this.o.fps; this.s.frame(0, 1 / this.o.fps); this.mark(); }
  private mark(): void { const c = this.s.world.cab; this.track[this.frame - 1] = [c.x, c.z, c.heading, this.s.world.vehicles.length, this.s.world.peds.length]; }

  /** What is still on its way for this view. */
  private pending(): number {
    const { city, stage } = this, t = city.tiles, d = t.debug(), l = city.lib, { x, z } = t.want;
    return (d.st.loading ?? 0) + d.near + d.quads + d.door + d.signs + d.outer + d.kinds.length + t.queued.length + t.wear.busy + t.floor.busy + (l.walls.waiting() || l.within.waiting() ? 1 : 0) + l.flying + t.landmarks.lacking(x, z) + t.lacking(x, z).length + (stage.people.active ?? 0);
  }
  /** Waits until all that has been asked for is there. The world stands still meanwhile, so nothing arrives late in a film. `fades`: and is there fully, for a new beginning or a still. */
  async settle(most: number, fades = false): Promise<boolean> {
    const { city } = this, t = city.tiles, { x, z } = t.want, until = performance.now() + most; let quiet = 0;
    while (performance.now() < until) {
      t.plan(x, z, 99); t.admit(6e7); t.write(1e9); t.wear.since = 1e9; t.wear.update(x, z, fades ? 0.4 : 0); t.floor.since = 1e9; t.floor.update(x, z, fades ? 0.4 : 0, true); city.looked = 1; city.browse(fades ? 1 : 0); if (fades) for (let i = 0; i < 3; i++) t.update(x, 0, z, 0.5, t.hour);
      if (this.pending()) quiet = 0; else if (++quiet > (fades ? 6 : 1)) return true; await sleep(this.pending() ? 6 : 1);
    } this.notes.push(`at ${this.now.toFixed(1)} s ${this.pending()} things had not arrived after ${Math.round(most / 1000)} s: ${JSON.stringify(t.debug()).slice(0, 300)}`); return false;
  }

  // ---- Pictures

  /** Draws one frame of film: `samples` pictures while the shutter is open. */
  expose(first: boolean, dt = 1 / this.o.fps, n = this.o.samples): void {
    const { r, sums } = this, open = this.shot.shutter ?? 0.5, step = n > 1 ? (open * dt) / n : 0, from = this.now; this.drawn = true;
    for (let i = 0; i < n; i++) {
      const d = i ? step : dt - step * (n - 1), k = Math.sqrt((i + 0.5) / n), a = i * 2.39996323; this.off = n > 1 ? [k * Math.cos(a), k * Math.sin(a)] : [0, 0]; this.now = from + (dt ? (i ? dt - step * (n - 1) + step * i : d) : 0); this.s.frame(0, d);
      this.add.u.uFirst.value = first && !i ? 1 : 0; this.add.u.tSum.value = sums[this.turn]!.texture; this.turn = 1 - this.turn; this.add.draw(r, sums[this.turn]!);
    } r.setRenderTarget(null);
  }
  private print(n: number, to: WebGLRenderTarget | null): void { const u = this.out.u; u.tSum.value = this.sums[this.turn]!.texture; u.uN.value = n; u.uFlip.value = to ? 1 : 0; u.uSeed.value = this.frame % 64; this.out.draw(this.r, to); this.r.setRenderTarget(null); if (!to) { this.late?.(); this.late = null; } }
  private bytes(n: number): Promise<Uint8Array> { const { width: w, height: h } = this.o, to = this.outs[0]!; this.print(n, to); return this.r.readRenderTargetPixelsAsync(to, 0, 0, w, h, new Uint8Array(w * h * 4)) as Promise<Uint8Array>; }
  /** A frame for the encoder. */
  private tape(n: number): Promise<Uint8Array> { const { width: w, height: h } = this.o, u = this.yuv.u, to = this.tapes[this.frame % 3]!; u.tSum.value = this.sums[this.turn]!.texture; u.uN.value = n; u.uSeed.value = this.frame % 64; this.yuv.draw(this.r, to); this.r.setRenderTarget(null); return this.r.readRenderTargetPixelsAsync(to, 0, 0, w / 4, h * 1.5, new Uint8Array(w * h * 1.5)) as Promise<Uint8Array>; }
  /** As a blob: that goes through memory that both sides see. Chrome sends a plain array in crumbs, six times as slowly. */
  private post(i: number, b: Uint8Array): Promise<unknown> { return send(`${this.o.post}/frame?i=${i}`, { method: 'POST', body: new Blob([b as BlobPart]) }).then((r) => { if (!r.ok) throw new Error(`frame ${i}: ${r.status}`); }); }

  /** Runs up to the frame `from`, and draws the last bit before it, so that the picture has settled. */
  async reach(from: number, eye?: number[]): Promise<void> {
    const run = 14; while (this.frame < from) { this.skip(); if (this.frame % 20 === 0) await sleep(0); if (this.frame === from - run) await this.settle(25000, true); if (this.frame >= from - run && this.frame < from) { this.drawn = true; this.s.frame(0, 0); if (eye) this.eyes(eye); } }
    this.drawn = true; if (!from) this.stage.cut(this.s.world.cab); await this.settle(30000, true); for (let i = 0; i < (from ? 10 : 30); i++) { this.s.frame(0, 0); if (eye) this.eyes(eye); }
  }
  /** How bright the scene looked to the eye of the film, to be taken over by the next piece: otherwise there would be a step in the light at the join. */
  eyes(set?: number[]): number[] {
    const post = this.city.post, e = post.eye as WebGLRenderTarget[], gl = this.r.getContext() as WebGL2RenderingContext; if (set) { for (const t of e) { this.r.setRenderTarget(t); gl.clearBufferfv(gl.COLOR, 0, set); } this.r.setRenderTarget(null); return set; }
    const b = new Float32Array(4); this.r.setRenderTarget(e[post.frame & 1]!); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, b); this.r.setRenderTarget(null); return [...b];
  }
  /** Films from here to the frame `to`, or until the time is up. Pictures are read back and sent while the next one is drawn. */
  async film(to: number, until: number): Promise<{ frame: number; eye: number[] }> {
    const going = new Set<Promise<unknown>>(); let failed: unknown = null;
    while (this.frame < to && Date.now() < until && !failed) {
      this.steer(); this.now = this.frame / this.o.fps; this.expose(true); const i = this.frame++; this.now = this.frame / this.o.fps; this.mark();
      const p: Promise<unknown> = this.tape(this.o.samples).then((b) => this.post(i, b)).catch((e) => { failed = e; }).finally(() => going.delete(p)); going.add(p); if (this.frame % 6 === 0 || this.pending()) await this.settle(6000); else await sleep(0); while (going.size > 2) await Promise.race(going);
    } await Promise.all(going); if (failed) throw failed; return { frame: this.frame, eye: this.eyes() };
  }
  /** The same with the interface over it: one frame on the page, for a screenshot. */
  async show(): Promise<number> { this.steer(); this.now = this.frame / this.o.fps; this.expose(true); this.frame++; this.now = this.frame / this.o.fps; this.mark(); await this.settle(6000); this.print(this.o.samples, null); return this.frame; }
  /** A still of this moment: the world stands, and many pictures are laid over each other, each a part of a pixel and a point of the lens further. */
  async still(id: number, onPage: boolean): Promise<void> {
    await this.settle(40000, true); this.drawn = true; for (let i = 0; i < 44; i++) { this.s.frame(0, 0); if (i % 4 === 3) await sleep(0); } await this.settle(8000, true);
    const n = this.o.samples; for (let i = 0; i < n; i++) { const k = Math.sqrt((i + 0.5) / n), a = i * 2.39996323; this.off = this.lens?.open ? [k * Math.cos(a), k * Math.sin(a)] : [0, 0]; this.s.frame(0, 0); this.add.u.uFirst.value = i ? 0 : 1; this.add.u.tSum.value = this.sums[this.turn]!.texture; this.turn = 1 - this.turn; this.add.draw(this.r, this.sums[this.turn]!); if (i % 4 === 3) await sleep(0); }
    this.off = [0, 0]; if (onPage) this.print(n, null); else await this.post(id, await this.bytes(n));
  }
  stats(): Record<string, unknown> { const t = this.city.tiles; return { wear: t.wear.stats(), floor: t.floor.stats(), city: this.city.stats(), mb: Math.round(t.bytes / 1e6), vehicles: this.s.world.vehicles.length, people: this.s.world.peds.length }; }

  // ---- Sound

  /** The game's own sound for the same drive, made into a file and not into the loudspeakers: the clock of the sound stands still at every frame while the game takes its step. No pictures are drawn. */
  async listen(rate = 48000): Promise<{ peak: number }> {
    const { s, shot } = this, { Sound } = await import('../../src/app/sound'), lead = shot.lead ?? 5, seconds = shot.seconds + 0.5, fps = this.o.fps, ctx = new OfflineAudioContext(2, Math.ceil((lead + seconds) * rate), rate), sound: Any = new Sound({ ctx }); await sound.load(); const { rig } = need<Any>(sound, 'engine'), bank = rig.bank; bank.budget = 4e9;
    const { SFX } = await import('../../src/audio/bank'); await bank.load(...Object.keys(SFX)); sound.apply({ ...s.o.ui.state.settings.peek(), radio: shot.radio ? s.o.ui.state.settings.peek().radio : 0 }); if (shot.radio) { await sound.loadRest(shot.seed ?? 7); sound.playing(true); if (shot.radio !== 'on') sound.radio?.tune(shot.radio); } sound.attach(s.game); s.o.sound = sound;
    this.drawn = false; const step = async (k: number): Promise<void> => { if (k > 0) { if (this.now < -1e-6) this.lead(); else { if (!this.frame) this.now = 0; this.skip(); } } for (let i = 0; i < 400 && bank.active; i++) await sleep(3); };
    const total = Math.floor((lead + seconds) * fps); let k = 0; const ask = (): void => { k++; if (k < total) void ctx.suspend(k / fps).then(() => step(k)).then(() => { ask(); return ctx.resume(); }); };
    this.now = -lead; ask(); const all = await ctx.startRendering(), skip = Math.round(lead * rate), n = Math.min(all.length - skip, Math.round(shot.seconds * rate)), out = new Float32Array(n * 2), a = all.getChannelData(0), b = all.getChannelData(1); let peak = 0;
    for (let i = 0; i < n; i++) { out[i * 2] = a[skip + i]!; out[i * 2 + 1] = b[skip + i]!; peak = Math.max(peak, Math.abs(a[skip + i]!), Math.abs(b[skip + i]!)); }
    await this.post(0, new Uint8Array(out.buffer)); return { peak };
  }
  /** `begin` without the time before the film: the sound has to hear that as well. */
  async ready(): Promise<void> { const lead = this.shot.lead; this.shot.lead = 0; await this.begin(); this.shot.lead = lead; }
}
function within(p: ArrayLike<number>, x: number, z: number): boolean { let inside = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1]! > z !== p[j + 1]! > z && x < ((p[j]! - p[i]!) * (z - p[i + 1]!)) / (p[j + 1]! - p[i + 1]!) + p[i]!) inside = !inside; return inside; }
