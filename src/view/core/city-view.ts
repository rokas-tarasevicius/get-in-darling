import { Color, Frustum, LinearSRGBColorSpace, Matrix4, Mesh, PerspectiveCamera, Scene, SkinnedMesh, Vector3, WebGLRenderer, type Material, type Object3D, type WebGLRenderTarget } from 'three';
import type { WeatherState } from '../../contracts/sim';
import type { TileSource } from '../city/source';
import { CityTiles, Fades } from '../city/tiles';
import type { CityView, FrameInput, Quality } from '../contracts';
import { computeEnv } from '../sky/atmosphere';
import { hold, SkyDome } from '../sky/dome';
import { newEnv, type LightEnv } from '../sky/env';
import { Precip } from '../sky/precip';
import { adoptMaterial } from './adopt';
import { Ahead } from './ahead';
import { G_LIGHT_AT } from './adopt';
import { Bones } from './bones';
import { Forge, later } from './forge';
import { Pass, Stopwatch } from './gpu';
import { Glints, LightWorld, type VehicleLight } from './lights';
import { disposeMaterials } from './materials';
import { Mirror, MIRROR } from './mirror';
import { balance, lowSun, Post, rt } from './post';
import { LOOKS, type Look } from './quality';
import { slimTo } from './slim';
import { follow, steady } from './steady';
import { SUN0, SUN1, SunShadows } from './shadows';
import { U } from './shared';
import { SunnyGround } from './sunny';
import { REACH, sides } from '../city/build/stuff';
import { Library } from './textures';

/** How many times softer than it should be a wall may be when the front page opens. */ const SOFT = 1.8;
/** Share of the leaves on a London plane, month by month. */
const LEAF = [.02, .02, .05, .42, .92, 1, 1, 1, .96, .74, .3, .06];

/** The city as the game sees it. `src/view/core/index.ts` makes one. */
export class City implements CityView {
  readonly renderer: WebGLRenderer; readonly tiles: CityTiles; readonly scene = new Scene(); readonly camera = new PerspectiveCamera(55, 16 / 9, .12, 6000); readonly env: LightEnv = newEnv();
  private lib: Library; private lights: LightWorld; private glints = new Glints(); private mirror = new Mirror(); private shadows: SunShadows; private sunny = new SunnyGround(); private post: Post; private ahead: Ahead; private dome = new SkyDome(28, U.uJit); /** Light of the street over `env.exposure`, by day. */ private gain = 1; private rain: Precip; private rainScene = new Scene(); private look: Look; private q: Quality;
  private vehicles: readonly VehicleLight[] = []; private w = 1; private h = 1; private pr = 1; private ground = 0; private n = new Vector3(0, 1, 0); private first = true; private wet = 0; private frame = 0; private dt = .016; /** Milliseconds between pictures, and each picture's own time on the graphics chip. */ readonly times = { gap: [] as number[], gpu: [] as { ms: number; yard: number }[] };  private t0 = 0; private draws = 0; private tris = 0; private v = new Vector3();
  private gl: WebGL2RenderingContext; private ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null; private queries: { q: WebGLQuery; y: WebGLQuery | null; to: { ms: number; yard: number }[] }[] = []; private gpu = 0; private input: FrameInput | null = null; /** Extra render scale the governor applies. */ private squeeze = 1; /** Checks in a row with time to spare. */ private ease = 0; private kept = new Set<object>(); private small: WebGLRenderTarget | null = null; private placed = false;
  /** Time the graphics chip ourselves. Only for the picture page: the game has its own clock round everything it draws, and two at once are not allowed. */ measure = false; readonly watch: Stopwatch; /** Also time a piece of work that never changes before each picture, to see how much of the chip other programs are taking. */ yard = false;

  /** `auto`: give up resolution by itself when frames get late. The game has a governor of its own and leaves this off. */
  constructor(canvas: HTMLCanvasElement, source: TileSource | Promise<TileSource>, q: Quality, public auto: boolean) {
    slimTo(LOOKS[q].slim ? 512 : Infinity); const look = (this.look = LOOKS[q]), base = new URL(import.meta.env.BASE_URL, location.href).href, r = (this.renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }));
    r.capabilities.maxTextures = 32; // three.js holds the pictures of both shaders of a material against the limit of one. Every WebGL 2 has sixteen for each and 32 together (Firefox says eight when it hides who you are): what counts is that walls never ask for more than sixteen in their pixels
    r.shadowMap.enabled = false; r.outputColorSpace = LinearSRGBColorSpace; /* the film pass writes the final values itself, and shaders made ahead of time then match the ones that draw */ r.debug.checkShaderErrors = import.meta.env.DEV; for (const x of ['EXT_color_buffer_float', 'EXT_color_buffer_half_float', 'OES_texture_float_linear']) r.getContext().getExtension(x);
    const lights = new LightWorld(r), fades = new Fades(), tiles = (this.tiles = new CityTiles(r, (this.lib = new Library(r, base, look.texture, Math.min(look.aniso, r.capabilities.getMaxAnisotropy()), look.page, look.slim, look.relief)), fades, lights, { ...look.tiles }, base, source));
    this.ahead = new Ahead(fades.uniform); this.watch = new Stopwatch(r); this.q = q; this.lights = lights; this.post = new Post({ ao: this.look.ao, taa: this.look.taa, scale: this.look.scale }); this.gl = r.getContext() as WebGL2RenderingContext; this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2');
    this.shadows = new SunShadows(this.look.shadowMap, this.look.still); this.shadows.init(r); this.scene.add(tiles.group, tiles.grounds, tiles.veil.probe, this.dome.mesh, this.glints.mesh); this.own = new Set(this.scene.children); for (const m of [this.dome.mesh, this.glints.mesh]) m.layers.enable(MIRROR); this.scene.matrixWorldAutoUpdate = false; // once per frame is enough, not once per pass
    follow(r); { const sky = this.dome.mesh; sky.onAfterRender = (_r, _s, _c, _g, m) => { sky.onAfterRender = () => {}; steady(r, m); }; }
    this.dome.mesh.renderOrder = 10; // sky last, road before it, buildings first: what is hidden is not shaded
    this.rain = new Precip(q, { ...U, ...this.post.shared }, G_LIGHT_AT); this.rainScene.add(this.rain.group);
    tiles.onChange = () => { this.glints.setLamps(lights.all); this.post.halos.setLamps(lights.all); this.shadows.invalidate(); };
    this.forge = new Forge(r, this.camera); this.kindle(); tiles.stock();
  }
  private forge: Forge; private spare = { scene: rt({ depth: true }), flat: rt(), grey: rt({ red: true, byte: true }) }; private heat = 0;
  /** Everything of our own that will be drawn with, whatever the weather. */
  private kindle(): void {
    const { forge: f, spare: s } = this, own = new Scene(); own.add(...this.tiles.samples()); own.add(this.ahead.sample(own.children[0] as Mesh)); f.look(own, s.scene); { const { ways, to } = this.tiles.crane(); for (const m of ways) f.look(m, to); } f.look(this.scene, s.scene, true); f.look(later(this.rainScene), s.flat, true); f.look(this.post.halos.scene, s.flat); for (const p of Pass.all) f.look(p.sample(), p.grey ? s.grey : s.flat); this.shadows.samples((own.children as Mesh[]).filter((m) => m.material !== this.ahead.mat), f);
    let n = 0; this.heat = window.setInterval(() => { if (this.frame > 400 && !f.waiting) { clearInterval(this.heat); return; } /* a page of its own that never asked to begin */ if (this.frame > 20) f.open(); if (this.frame > 20 && !f.waiting && ++n % 12) return; f.look(this.scene, s.scene, true); if (!f.opened || ++n % 2) f.strike(); }, 25);
  }
  get lens(): { sharp: number; blur: number } | null { return this.post.lens; }
  set lens(to: { sharp: number; blur: number } | null) { this.post.lens = to; }
  get way(): boolean { return U.uWay.value > 0; }
  set way(on: boolean) { U.uWay.value = on ? 1 : 0; if (on) this.lib.stay(); }
  get calm(): boolean { return U.uCalm.value > 0; }
  set calm(on: boolean) { U.uCalm.value = on ? 1 : 0; }
  /** Pictures drawn so far. */ get pictures(): number { return this.frame; }
  get quality(): Quality { return this.q; }
  set quality(q: Quality) { this.q = q; this.look = LOOKS[q]; this.post.set = { ao: this.look.ao, taa: this.look.taa, scale: this.look.scale }; Object.assign(this.tiles.set, this.look.tiles); this.shadows.resize(this.look.shadowMap, this.look.still); this.shadows.init(this.renderer); this.squeeze = 1; this.resize(this.w, this.h, this.pr); }
  expect(at: { x: number; z: number; radius: number } | null): void { this.tiles.expect(at); }
  readonly alsoWait: ((x: number, z: number) => Promise<unknown> | null)[] = [];
  /** Resolves when the streets are there and nothing in them is so soft that it shows at a glance. The rest follows within seconds. */
  async preload(x: number, z: number, radius: number): Promise<void> {
    this.first = true; const others = Promise.race([Promise.allSettled(this.alsoWait.map((f) => f(x, z))), new Promise((go) => setTimeout(go, 9000))]); let there = false; const streets = this.tiles.preload(x, z, radius).then(() => { there = true; }); await this.lib.ready;
    // Pictures are sent for while the houses go up. The camera will stand somewhere behind the cab, so everything may be some metres closer than it is from here.
    const ahead = this.tiles.landmarks.ahead(x, z), dx = ahead === null ? 0 : Math.sin(ahead), dz = ahead === null ? 0 : -Math.cos(ahead), /* Where it is known which way it will look, only what is in sight counts, seen from the cab and from where the camera stands behind it. */ view = ahead === null ? undefined : sides([-dz, 0, dx], [0, 1, 0], [dx, 0, dz], .75, Math.max(1, .55 * this.camera.aspect)), less = view ? 2 : 7;
    for (let last = false; !last; ) { last = there; const y = (this.tiles.height(x, z) ?? 0) + 2, near = this.tiles.nearest(view ? [{ x, y, z }, { x: x - dx * 8, y, z: z - dz * 8 }] : [{ x, y, z }], view); for (let i = 0; i < near.length; i++) if (near[i]! < REACH) near[i]! -= less; this.lib.look(near, this.fine() / SOFT, 512); if (last) await this.lib.sharpTo(512); else await Promise.race([streets, new Promise((go) => setTimeout(go, 90))]); } await streets; await others;
  }
  /** Resolves when everything that shows from here is as sharp as this level draws it. Nothing in the game waits for it. */ get sharp(): Promise<void> { return this.lib.sharp(); }
  /** Pixels that a metre fills at a distance of one metre, as finely as walls and ground are looked up. */ private fine(): number { return this.post.size.h / (2 * Math.tan((this.camera.fov * Math.PI) / 360)) / U.uKeen.value; }
  private looked = 1; private pace = 0; private eye = new Vector3(1e9, 0, 0);
  /** A few times a second: what is close, and what will be in a moment, decides which pictures are worth fetching. */
  private browse(dt: number): void {
    this.lib.fade(dt); if ((this.looked += dt) < .25) return; this.tiles.wear.fine = this.fine(); const c = this.camera, p = c.getWorldPosition(new Vector3()), m = c.matrixWorld.elements, tall = Math.tan((c.fov * Math.PI) / 360) / c.zoom, view = sides([m[0]!, m[1]!, m[2]!], [m[4]!, m[5]!, m[6]!], [-m[8]!, -m[9]!, -m[10]!], tall, tall * c.aspect), step = p.clone().sub(this.eye).multiplyScalar(1.6 / this.looked), jumped = step.length() >= 60; /* slows down at once, and is not fast for a jerk of the camera */ this.pace = jumped ? 0 : Math.min(step.length() / 1.6, this.pace + 4); this.eye.copy(p); this.looked = 0; this.lib.look(this.tiles.nearest(jumped ? [p] : [p, step.add(p)], view), this.fine(), Infinity, this.pace);
  }
  /** The front page is up: what it had only small copies of comes in full. */ rest(): Promise<void> { return this.lib.rest(); }
  /** Has the shaders of these made before what they stand for is here. */ expects(them: readonly Object3D[]): void { for (const o of them) this.forge.look(o, this.spare.scene); }
  /** Resolves when the first picture can be drawn: every shader is there that it needs, for this weather and from where the camera stands now. What it does not need is made afterwards, and shows as soon as it is there. */
  async open(w: WeatherState): Promise<void> {
    const { forge: f, spare: s } = this, c = this.camera, sight = new Frustum(), seen = new Set<Material>(); f.look(this.scene, s.scene, true); c.updateMatrixWorld(); sight.setFromProjectionMatrix(new Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    const go = (o: Object3D): void => { if (!o.visible || o.userData.patient /* it may come a moment after the page, and nobody looks there first */) return; const m = o as Mesh & { isInstancedMesh?: boolean; count?: number }; if (m.isMesh && m.geometry.drawRange.count > 0 && (m.isInstancedMesh ? m.count! > 0 : !m.frustumCulled || sight.intersectsObject(m))) for (const x of [m.material].flat()) seen.add(x); for (const x of o.children) go(x); }; this.scene.updateMatrixWorld(); go(this.scene);
    const falls = new Set([...(w.rain > 0 ? ['rain', 'rain-near', 'splash'] : []), ...(w.snow > 0 ? ['snow'] : []), ...(w.leaves > 0 && w.wind > 3 ? ['leaves'] : [])]); f.want((m) => seen.has(m) || falls.has(m.name));
    for (const end = performance.now() + 20000; !this.gone && performance.now() < end && !f.has(); ) { f.strike(); await new Promise((go) => setTimeout(go, 16)); } f.open();
  }
  add(o: Object3D): void { this.scene.add(o); }
  remove(o: Object3D): void { this.scene.remove(o); }
  async prepare(o: Object3D): Promise<void> {
    const { forge: f, spare: s } = this, own = new Set<Material>(); f.look(o, s.scene); o.traverse((x) => { if (x instanceof Mesh) for (const m of [x.material].flat()) own.add(m); });
    // Bodies near by throw a shadow with their bones in it, which is a way of drawing of its own.
    if (this.look.shadows && !this.look.still) o.traverse((x) => { if (x instanceof SkinnedMesh && (x.material as Material).name === 'body') { const k = new SkinnedMesh(x.geometry, x.material as Material); k.bindMode = x.bindMode; k.bind(x.skeleton, x.bindMatrix); this.shadows.samples([k], f); own.add(this.shadows.mat); } });
    // Whatever the driver is up to, nobody stays unseen for longer than this.
    for (let end = Infinity; !this.gone && performance.now() < end && !f.has(own); ) { if (f.opened && end === Infinity) end = performance.now() + 8000; f.strike(); await new Promise((go) => setTimeout(go, 40)); }
  }
  private gone = false;
  adopt<M extends Material>(m: M, kind: 'vehicle' | 'person' | 'prop'): M { return adoptMaterial(m, kind); }
  get lamps(): CityView['lamps'] { return this.lights.all; }
  setVehicleLights(l: readonly VehicleLight[]): void { this.vehicles = l; }
  carries(who: unknown, at: Matrix4, width: number, length: number): void { this.post.movers.tell(who, at, width, length, this.camera.position); }

  resize(width: number, height: number, pixelRatio: number): void {
    // Asked for less than the screen has, the canvas stays as sharp as this level allows and the picture inside it is drawn smaller: a new canvas would flash, and the text of the street stays crisp.
    this.w = width; this.h = height; this.pr = pixelRatio; const top = Math.max(pixelRatio, Math.min(globalThis.devicePixelRatio || 1, this.look.maxRatio)), W = Math.max(16, Math.round(width * top)), H = Math.max(16, Math.round(height * top)), r = this.renderer; this.share = pixelRatio / top;
    if (r.domElement.width !== W || r.domElement.height !== H) { r.setPixelRatio(1); r.setSize(W, H, false); } this.camera.aspect = width / height; this.camera.updateProjectionMatrix(); this.fit();
  }
  private share = 1;
  private fit(): void { const c = this.renderer.domElement; this.post.set.scale = Math.min(this.look.scale, Math.sqrt((this.look.pixels * 1e6) / (c.width * c.height))) * this.squeeze * this.share; U.uBias.value = this.look.keen * Math.min(0, Math.log2(this.post.set.scale)); U.uKeen.value = 2 ** U.uBias.value; this.post.resize(c.width, c.height); const s = this.post.size; this.mirror.resize(s.w, s.h, this.look.mirror); }

  update(f: FrameInput): void {
    if (this.calm && f.weather.lightning > 0) f = { ...f, weather: { ...f.weather, lightning: 0 } };
    this.tiles.veil.hear(); this.input = f; this.placed = false; this.dt = f.dt; const e = this.env, w = f.weather; computeEnv(f.clock, w, e, this.dome.over); const lu = (c: Color): number => c.r * .2126 + c.g * .7152 + c.b * .0722, sunny = Math.min(1, Math.max(0, (lu(e.sun) * Math.max(0, e.sunDir.y)) / (lu(e.skyUp) + 1e-6) / 4)), x = e.exposure * (1 + 1.5 * e.lamps * e.night) * (1 - .22 * sunny) * (1.12 + (.3 + .42 * (1 - sunny)) * (1 - e.night) * (1 - e.lamps)), dim = 1 - .45 * e.night; this.gain = 1 + (x / e.exposure - 1) * (1 - e.lamps) * (1 - e.night);
    const set = (c: { value: Color }, a: Color): void => { c.value.copy(a).multiplyScalar(x); }; U.uSunDir.value.copy(e.sunDir); set(U.uSun, e.sun); hold(U.uSun.value, 4.2, .7, .8); /* the lower the sun, the wider the eye is open for the shade, and what faces the sun would be a yellow patch with no carving in it */ set(U.uAmbUp, e.skyUp); set(U.uAmbSide, e.skySide); set(U.uAmbSun, e.skySun); set(U.uHaze, e.haze); { const t = Math.min(1, Math.max(0, (e.fog - .004) / .012)), l = lu(U.uHaze.value); this.dome.mist = 1 - t * (1 - Math.min(1, .95 / Math.max(l, .01))) * (1 - e.night); U.uHaze.value.multiplyScalar(dim * this.dome.mist); /* fog by day is as grey as the street in it, and not white */ } // full sun leaves the shade only a fifth of the light, and the eye takes some of the blue out of it
    const low = lowSun(e) * (1 - e.lamps); for (const c of [U.uAmbUp.value, U.uAmbSide.value]) { const l = lu(c), k = 1 - .12 * sunny, q = .2 * sunny + .05 + .3 * low; c.setRGB((c.r + (l - c.r) * q) * k, (c.g + (l - c.g) * q) * k, (c.b + (l - c.b) * q) * k); }
    U.uTime.value = f.time % 3600; U.uHour.value = e.hour; U.uLampsOn.value = Math.max(e.lamps, e.night * .9, w.cloud * .35 * (1 - e.night)); U.uLampK.value = e.lamps * x; /* rooms and signs are far brighter than walls at dusk, and only level off at night when the eye has opened up */ U.uEmitK.value = Math.min(x * 2.6, Math.max(2.1, x * .95)); U.uRoomK.value = Math.min(x * 4.6, Math.max(2.5, x * 1.15)); U.uSpillK.value = Math.min(x * 3, Math.max(2.9, x * 1.35)); U.uFloodK.value = e.lamps * x * .62;
    U.uWet.value = w.wet; U.uPuddle.value = w.puddles; U.uRain.value = w.rain; U.uSnow.value = w.snowCover; U.uWind.value = w.wind; U.uMonth.value = f.clock.month + (f.clock.day - 1) / 31; const m = f.clock.month - 1; U.uLeaf.value = LEAF[m] + (LEAF[(m + 1) % 12] - LEAF[m]) * ((f.clock.day - 1) / 31) * .5; U.uFallen.value = w.leaves; U.uFog.value = e.fog; this.wet = Math.max(w.wet, w.puddles); balance(e, this.v); U.uWhite.value.setRGB(1 / this.v.x, 1 / this.v.y, 1 / this.v.z);
    U.uCab.value.set(f.focus.x, f.focus.y + 1, f.focus.z); const p = f.focus, y = this.tiles.height(p.x, p.z) ?? p.y; // a plane through the road near the cab, for the mirror
    const h = (a: number, b: number): number => this.tiles.height(p.x + a, p.z + b) ?? y, gx = (h(14, 0) - h(-14, 0)) / 28, gz = (h(0, 14) - h(0, -14)) / 28, k = this.first ? 1 : 1 - Math.exp(-f.dt * 3); this.n.lerp(this.v.set(-gx, 1, -gz).normalize(), k).normalize(); this.ground = this.first ? y : this.ground + (y - this.ground) * (1 - Math.exp(-f.dt * 8)); this.first = false; U.uPlane.value.set(this.n.x, this.n.y, this.n.z, -(this.n.x * p.x + this.n.y * this.ground + this.n.z * p.z));
    this.tiles.update(p.x, p.y, p.z, f.dt, e.hour, this.mirrors() && this.age > 0 ? .5 : 1); this.tiles.signals(f.signal); this.lights.flush(); this.lights.setVehicles(this.vehicles, p.x, p.z, x * .32); this.glints.setVehicles(this.vehicles); this.post.setCab(f.cab);
  }

  /** Everything that moves goes where it belongs, once a frame. */
  private place(): void { if (!this.placed) { this.scene.updateMatrixWorld(); Bones.send(this.renderer, this.scene); this.tiles.send(); } this.placed = true; }
  /** A small, cheap look from another camera: simpler houses, fewer lamps, no mirror in the road. Exposed and balanced like the picture itself, for a plain tone curve. */
  glimpse(camera: PerspectiveCamera, target: WebGLRenderTarget): void {
    const { renderer: r, scene } = this, f = this.input; if (!f) return; const to = r.getRenderTarget(), ac = r.autoClear, small = (this.small ??= rt({ depth: true })), eye = this.v.copy(U.uCam.value).clone(), w = U.uRes.value.x, h = U.uRes.value.y, mirror = U.uReflOn.value, echo = U.uEcho.value;
    this.place(); camera.updateMatrixWorld(); if (small.width !== target.width || small.height !== target.height) small.setSize(target.width, target.height);
    this.glimpsed = true; U.uPass.value = 3; U.uReflOn.value = U.uEcho.value = 0; this.lights.trail(U.uCam.value.setFromMatrixPosition(camera.matrixWorld)); U.uRes.value.set(small.width, small.height); this.dome.update(this.env, f.weather, f.time, camera, this.gain); this.tiles.show('glimpse'); this.tiles.veil.probe.visible = false;
    r.autoClear = false; r.setRenderTarget(small); r.setClearColor(0, 0); r.clear(true, true, false); r.render(scene, camera); this.tiles.veil.probe.visible = true; this.post.peek(r, small, target, camera, this.env, this.ground);
    U.uPass.value = 0; U.uReflOn.value = mirror; U.uEcho.value = echo; U.uCam.value.copy(eye); U.uRes.value.set(w, h); r.autoClear = ac; r.setRenderTarget(to);
  }
  render(): void {
    const { renderer: r, scene, camera: c, look } = this, f = this.input; if (!f) return; const now = performance.now(); if (this.t0) { this.times.gap.push(now - this.t0); if (this.times.gap.length > 90) this.times.gap.shift(); } this.t0 = now; this.frame++;
    this.poll(); this.browse(this.dt); let q: WebGLQuery | null = null; if (this.measure && !this.watch.on && this.ext && this.queries.length < 4) { const { gl, ext } = this; let y: WebGLQuery | null = null; if (this.yard) { y = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, y!); this.watch.yardstick(); gl.endQuery(ext.TIME_ELAPSED_EXT); } q = gl.createQuery()!; gl.beginQuery(ext.TIME_ELAPSED_EXT, q); this.queries.push({ q, y, to: this.times.gpu }); }
    r.info.autoReset = false; r.info.reset(); this.place(); c.updateMatrixWorld(); this.tiles.frame(c); this.lights.trail(U.uCam.value.setFromMatrixPosition(c.matrixWorld)); this.dome.update(this.env, f.weather, f.time, c, this.gain); const base = this.ground;
    const lap = (n?: string): void => this.watch.lap(n); const sun = look.shadows && this.shadows.shines(), wet = this.mirrors() && this.mirrorSees(), due = wet && (this.age > 1 || this.mirror.empty || (this.age > 0 && !this.glimpsed)); this.sift(c, due, sun && !look.still); lap('shadows'); if (look.shadows) this.shadows.render(r, scene, c, this.tiles, [this.tiles.grounds, this.tiles.veil.probe, this.dome.mesh, this.glints.mesh]); else U.uShOn.value = 0; if (U.uShOn.value > 0) this.sunny.update(r, this.shadows.turns);
    lap('mirror'); this.post.jitter(c); r.setClearColor(0, 0); const s = this.post.size; U.uRes.value.set(s.w, s.h);
    if (!wet) { U.uReflOn.value = 0; this.age = 9; } else if (!due) { this.age++; lap('smear'); this.mirror.turn(r); } else { const none = this.age > 8 || this.mirror.empty; this.age = 0; this.dome.update(this.env, f.weather, f.time, this.mirror.cam, this.gain, true); this.tiles.show('mirror'); this.mirror.render(r, scene, c, [this.tiles.grounds, this.tiles.veil.probe]); this.dome.update(this.env, f.weather, f.time, c, this.gain); if (none) { lap('smear'); this.mirror.turn(r); } } this.glimpsed = false;
    this.mirror.lend(!look.mirror && this.seen && this.wet > .04 ? this.post.last : null); lap('city'); this.tiles.show('main'); r.setRenderTarget(this.post.hdr); r.autoClear = false; r.clear(true, true, false); this.ahead.draw(r, this.tiles.nears, c); r.render(scene, c);
    this.rain.update({ dt: this.dt, time: f.time }, f.weather, this.env, c, base, f.cab); this.post.finish(r, c, this.env, this.dt, base, this.rain.group.visible && (f.weather.rain > .02 || f.weather.snow > .02 || f.weather.leaves > .3) ? { visible: true, scene: this.rainScene, cam: c } : null, this.vehicles, lap); lap();
    for (const p of r.info.programs ?? []) if (!this.kept.has(p)) { this.kept.add(p); p.usedTimes++; } // keep every shader: three.js drops one with the last person wearing it, and making it again stops the picture for 100 ms
    c.updateProjectionMatrix(); if (!look.mirror) U.uReflM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); this.seen = true; this.draws = r.info.render.calls; this.tris = r.info.render.triangles; if (q) this.gl.endQuery(this.ext!.TIME_ELAPSED_EXT); this.govern();
  }
  /** Pictures since the wet-road mirror was last drawn. It is drawn for every other one, and smeared in the one between: the road looks a reflection up by where it is, not by where it was on the screen, so it stays in place, and there is time in between for the rear window and for new streets. */ private age = 9; private glimpsed = false; /** The last picture shows the place we are at. */ private seen = false;
  private mirrors(): boolean { return this.look.mirror > 0 && this.wet > .04 && U.uSnow.value < .7; }
  private sizes = new WeakMap<object, number>(); /** What we have put into the scene ourselves. */ private readonly own: Set<Object3D>;
  /**
   * Decides what others have put into the scene is worth showing in the mirror, and what is worth a shadow. A wing mirror or a door handle would be a couple of
   * blurred pixels there, and the cab alone has over a hundred such parts. Shadows come from what says it throws one; of people the body will do, and only close by.
   */
  private sift(c: PerspectiveCamera, mirror: boolean, sun: boolean): void {
    if (!mirror && !sun) return; const e = U.uCam.value, k = this.post.size.h * c.projectionMatrix.elements[5] * .5;
    const go = (o: Object3D): void => {
      const m = o as Mesh & { isInstancedMesh?: boolean };
      if (m.isMesh) {
        const l = o.layers; let r = 9; if (!m.isInstancedMesh) { r = this.sizes.get(m.geometry) ?? -1; if (r < 0) { if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); this.sizes.set(m.geometry, (r = m.geometry.boundingSphere!.radius)); } }
        if (mirror) { const w = m.matrixWorld.elements; if ((Array.isArray(m.material) ? m.material[0] : m.material).name !== 'city-ground' /* the river's bed: it lies below the mirror, and reads it */ && (r === 9 || r * k > 13 * Math.max(.5, Math.hypot(w[12] - e.x, w[13] - e.y, w[14] - e.z) - r))) l.enable(MIRROR); else l.disable(MIRROR); }
        if (sun) { const throws = o.castShadow && r > .14; if (throws || (Array.isArray(m.material) ? m.material[0] : m.material).name === 'body') l.enable(SUN0); else l.disable(SUN0); if (throws) l.enable(SUN1); else l.disable(SUN1); }
      }
      for (const x of o.children) if (x.visible) go(x);
    };
    for (const o of this.scene.children) if (o.visible && !this.own.has(o)) go(o);
  }
  /** The mirror is worth drawing only when the road is in the picture and not from a rooftop. */
  private mirrorSees(): boolean { const y = U.uCam.value.y - this.ground; this.v.set(0, 0, -1).transformDirection(this.camera.matrixWorld); return y < 28 && this.v.y < .55; }
  private poll(): void {
    const { gl, queries: o } = this, ready = (q: WebGLQuery | null): boolean => !q || !!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE), read = (q: WebGLQuery | null): number => (q ? (gl.getQueryParameter(q, gl.QUERY_RESULT) as number) / 1e6 : 0);
    while (o.length && ready(o[0].y) && ready(o[0].q)) { const { q, y, to } = o.shift()!; if (!gl.getParameter(this.ext!.GPU_DISJOINT_EXT)) { const ms = read(q); this.gpu = this.gpu ? this.gpu * .85 + ms * .15 : ms; if (to.length < 4000) to.push({ ms, yard: read(y) }); } gl.deleteQuery(q); if (y) gl.deleteQuery(y); }
  }
  /** Gives up resolution before it gives up frames, in steps too small to notice, and takes it back slowly when there is room to spare. Where the GPU has no clock, the time between frames has to do. */
  private govern(): void {
    if (!this.auto || this.frame % 24 || this.times.gap.length < 24) return; const late = this.times.gap.slice(-24).sort((p, q) => p - q)[20], load = this.gpu ? this.gpu / this.look.budget : late / (this.look.budget * 1.3); this.ease = load < .8 ? this.ease + 1 : 0;
    const s = Math.min(1, Math.max(.6, load > 1.03 ? this.squeeze * Math.max(.94, load ** -.5) : this.ease > 4 ? this.squeeze * 1.02 : this.squeeze)); if (Math.abs(s - this.squeeze) < .004) return;
    this.squeeze = s; this.fit();
  }
  /** Say that the camera jumped, so old frames are not blended in. */
  cut(): void { this.post.cut(); this.tiles.veil.forget(); this.first = true; this.age = 9; this.seen = false; }

  lightAt(x: number, y: number, z: number, out: { r: number; g: number; b: number; sun: number }): void {
    this.lights.at(x, y, z, out); const k = U.uLampK.value, s = U.uAmbUp.value; out.r = out.r * k + s.r * .9; out.g = out.g * k + s.g * .9; out.b = out.b * k + s.b * .9; const l = U.uSun.value; out.sun = Math.min(1, (l.r + l.g + l.b) * .3 * Math.max(0, U.uSunDir.value.y));
  }
  stats(): { fps: number; frameMs: number; draws: number; triangles: number; tiles: number; gpuMs?: number; scale: number } { const t = this.times.gap, a = t.length ? t.reduce((p, c) => p + c, 0) / t.length : 0; return { fps: a ? Math.round(1000 / a) : 0, frameMs: Math.round(a * 100) / 100, draws: this.draws, triangles: this.tris, tiles: this.tiles.count, ...(this.measure ? { gpuMs: Math.round(this.gpu * 100) / 100 } : {}), scale: Math.round(this.post.set.scale * 100) / 100 }; }
  dispose(): void { this.gone = true; this.tiles.dispose(); this.lib.dispose(); this.lights.dispose(); clearInterval(this.heat); for (const t of Object.values(this.spare)) t.dispose(); this.small?.dispose(); this.post.dispose(); this.mirror.dispose(); this.shadows.dispose(); this.sunny.dispose(); this.rain.dispose(); this.dome.dispose(); this.ahead.dispose(); this.glints.dispose(); disposeMaterials(); this.renderer.dispose(); }
}
