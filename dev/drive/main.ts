import { BoxGeometry, BufferAttribute, BufferGeometry, Color, DirectionalLight, DynamicDrawUsage, Fog, HemisphereLight, Mesh, MeshBasicMaterial, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, Scene, SRGBColorSpace, WebGLRenderer, type Object3D } from 'three';
import { NO_INPUT, forwardX, forwardZ, type CabInput, type Place, type SimMap, type WeatherPreset } from '../../src/contracts';
import { createStepper } from '../../src/sim/stepper';
import { createTraffic } from '../../src/sim/traffic';
import { CAB } from '../../src/sim/vehicle/spec';
import { createSimWorld, type WorldOptions } from '../../src/sim/world';
import { createInput } from '../../src/ui/input';
import { CabView } from '../../src/view/cab';
import { applyCamera, createCameraRig, type CameraMode } from '../../src/view/camera';
import type { CityView, FrameInput } from '../../src/view/contracts';
import { httpSource, loadSimMap } from '../../src/map';
import { gridMap } from '../../tests/fixtures/gridMap';
import { buildCity } from './city';

// eslint-disable-next-line -- the bot driver lands separately
interface Bot { status: string; why: string; goTo(to: unknown): boolean; cancel(): void; drive(): CabInput }
const bots = import.meta.glob<{ createDriver(w: unknown, o?: unknown): Bot }>('../../src/sim/driver.ts'), botModule = await Object.values(bots)[0]?.().catch(() => undefined);
const createDriver = (w: unknown, o?: unknown): Bot => botModule?.createDriver(w, o) ?? { status: 'idle', why: 'no driver yet', goTo: () => false, cancel: () => {}, drive: () => NO_INPUT };

/**
 * The driving on its own: real physics, real input, real cameras, streets out of simple shapes.
 * ?map=real for Soho, otherwise the invented test map  ?at=<place> or x,z,degrees  ?weather=  ?cam=  ?bot=1  ?traffic=1  ?power= &grip= &boost=  ?film=1 (no clock: `__drive.play` moves time)
 */
const q = new URLSearchParams(location.search), film = q.get('film') === '1', $ = (id: string): HTMLElement => document.getElementById(id)!;
const map: SimMap = q.get('map') === 'real' ? await loadSimMap(httpSource('/map/')) : gridMap(), canvas = $('view') as HTMLCanvasElement;
const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: film }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap; renderer.outputColorSpace = SRGBColorSpace;
const scene = new Scene(), camera = new PerspectiveCamera(60, 16 / 9, 0.1, 900); scene.background = new Color(0xb9c2c8); scene.fog = new Fog(0xb9c2c8, 60, 420);
scene.add(new HemisphereLight(0xdfe6ea, 0x6b655c, 2.1)); const sun = new DirectionalLight(0xfff1dc, 1.9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 220 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; scene.add(sun, sun.target);

const spot = (at: string | null): { x: number; z: number; heading: number } => { if (at && /^-?[\d.]+,/.test(at)) { const [x, z, h = 0] = at.split(',').map(Number); return { x, z, heading: (h * Math.PI) / 180 }; } const p: Place = map.places.find((k) => k.id === at) ?? map.places[0]; return p.stop; };
const num = (k: string, d: number): number => Number(q.get(k) ?? d), tune = { power: num('power', 1), grip: num('grip', 1), brakes: num('brakes', 1), suspension: num('suspension', 1), boost: num('boost', 1) };
const base: WorldOptions = { map, seed: num('seed', 1), weather: (q.get('weather') ?? 'cloudy') as WeatherPreset, clock: { month: num('month', 5), minutes: 12 * 60, rate: 0 }, tuning: tune, cab: spot(q.get('at')), ...(q.get('traffic') === '1' ? { traffic: createTraffic } : {}) };
let world = createSimWorld(base), stepper = createStepper(world), rig = createCameraRig(map), driver = createDriver(world), botOn = q.get('bot') === '1';
rig.mode = (q.get('cam') ?? 'chase') as CameraMode;
let city: Object3D | undefined, cityX = 0, cityZ = 0;
/** Simple streets for 270 m around the cab, built again when it has gone far enough to see the edge. */
const settle = (force = false): void => { const c = world.cab; if (city && !force && Math.hypot(c.x - cityX, c.z - cityZ) < 150) return; if (city) { scene.remove(city); city.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); const m = o.material as MeshStandardMaterial; m.map?.dispose(); m.dispose(); } }); } cityX = q.get('map') === 'real' ? c.x : 0; cityZ = q.get('map') === 'real' ? c.z : 0; city = buildCity(map, cityX, cityZ); scene.add(city); };
settle();
const input = createInput({});

// Just enough of a city for the real cab model to live in.
const stage = { scene, camera, quality: 'high', add: (o: Object3D) => void scene.add(o), remove: (o: Object3D) => void scene.remove(o), adopt: (m: unknown) => m, setVehicleLights: () => {}, lightAt: (_x: number, _y: number, _z: number, o: { r: number; g: number; b: number; sun: number }) => { o.r = o.g = o.b = 0.8; o.sun = 0.6; } } as unknown as CityView;
const cabView = new CabView(stage), boxes = new Map<number, Mesh>(), boxGeo = new BoxGeometry(1, 1, 1);

// Rubber on the road.
const MARKS = 3000, markPos = new Float32Array(MARKS * 12), markGeo = new BufferGeometry(); markGeo.setAttribute('position', new BufferAttribute(markPos, 3).setUsage(DynamicDrawUsage)); { const ix: number[] = []; for (let i = 0; i < MARKS; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); markGeo.setIndex(ix); }
const markMesh = new Mesh(markGeo, new MeshBasicMaterial({ color: 0x0c0c0e, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); markMesh.frustumCulled = false; scene.add(markMesh);
let markAt = 0; const lastMark: (number[] | null)[] = [null, null, null, null];
const skids = (): void => { const c = world.cab, sh = Math.sin(c.heading), ch = Math.cos(c.heading); for (let i = 0; i < 4; i++) { const f = i < 2 ? CAB.front : CAB.rear, r = i % 2 ? CAB.track / 2 : -CAB.track / 2, x = c.x + sh * f + ch * r, z = c.z - ch * f + sh * r, on = !c.airborne && (c.slip > 0.22 || (c.handbrake && i > 1 && Math.abs(c.speed) > 1)); if (!on) { lastMark[i] = null; continue; } const p = lastMark[i], y = map.ground(x, z, c.y).y + 0.02; if (p) { const dx = x - p[0], dz = z - p[2], l = Math.hypot(dx, dz); if (l < 0.12) continue; const wx = (-dz / l) * 0.09, wz = (dx / l) * 0.09; markPos.set([p[0] - wx, p[1], p[2] - wz, p[0] + wx, p[1], p[2] + wz, x - wx, y, z - wz, x + wx, y, z + wz], (markAt++ % MARKS) * 12); markGeo.attributes.position.needsUpdate = true; } lastMark[i] = [x, y, z]; } };

let said = 0; const say = (s: string, seconds = 1.6): void => { $('says').textContent = s; said = seconds; };
const log: { t: number; what: string }[] = [], note = (what: string): void => { log.push({ t: +world.time.toFixed(2), what }); };
const listen = (): void => {
  world.on('collision', (e) => { rig.jolt(e.impulse); note(`hit ${e.with} ${Math.round(e.impulse)}`); if (e.impulse > 6000) input.rumble(Math.min(1, e.impulse / 40000), 0.25); });
  world.on('savoyTurn', (e) => { say(`Savoy turn, ${e.seconds.toFixed(1)} s`); note(`savoy ${e.seconds.toFixed(2)}`); }); world.on('rescued', () => { say('A couple of lads give you a push'); note('rescued'); });
  world.on('bump', (e) => note(`bump ${e.g.toFixed(2)}`)); world.on('redLight', () => { say('That was red'); note('red light'); }); world.on('street', (e) => { say(`${e.name}  ${e.postcode}`); note(`street ${e.name}`); }); world.on('airborne', (e) => { say(`Airborne, ${e.seconds.toFixed(1)} s`); note(`airborne ${e.seconds.toFixed(2)}`); });
}; listen();
const restart = (o: Partial<WorldOptions> = {}): void => { const mode = rig.mode; world = createSimWorld({ ...base, ...o }); stepper = createStepper(world); rig = createCameraRig(map, rig.options); rig.mode = mode; driver = createDriver(world); lastMark.fill(null); markPos.fill(0); markGeo.attributes.position.needsUpdate = true; log.length = 0; (cabView as unknown as { pose: { tick: number } }).pose.tick = -1; listen(); };

if (film) $('keys').remove();
let clock = 0; const f: FrameInput = { dt: 0, time: 0, clock: world.clock, weather: world.weather, focus: world.cab };
const pickRoute = (): void => { for (let i = 0; i < 8 && driver.status !== 'driving'; i++) { const p = map.places[Math.floor(world.tick / 7 + i * 5) % map.places.length]; if (driver.goTo(p)) say(`Off to ${p.name}`); } };
/** One frame: input, ticks, camera, picture. */
const frame = (dt: number, scripted?: (t: number) => Partial<CabInput>, draw = true): void => {
  clock += dt; const seen = input.poll(dt, world.cab);
  for (const a of seen.pressed) if (a === 'camera') { rig.mode = ({ chase: 'bonnet', bonnet: 'driver', driver: 'cinematic', cinematic: 'chase' } as const)[rig.mode]; say(rig.mode); }
  if (botOn && (driver.status === 'idle' || driver.status === 'arrived')) pickRoute();
  stepper.advance(dt, () => { const own = input.read(); return scripted ? { ...own, ...scripted(world.time) } : botOn ? driver.drive() : own; }); skids();
  if (q.get('map') === 'real') settle();
  const pose = rig.update(stepper.cab, dt, seen.look, camera.aspect); applyCamera(pose, camera); if (!draw) return;
  f.dt = dt; f.time = clock; f.clock = world.clock; f.weather = world.weather; f.focus = world.cab; cabView.update(world, stepper.alpha, f); cabView.root.visible = rig.mode !== 'bonnet';
  const c = stepper.cab; sun.target.position.set(c.x, c.y, c.z); sun.position.set(c.x + 50, c.y + 95, c.z + 38);
  for (const v of world.vehicles) { let m = boxes.get(v.id); if (!m) { m = new Mesh(boxGeo, new MeshStandardMaterial({ color: ({ bus: 0xa81e1e, cab: 0x141618, van: 0xe8e8e4, police: 0xf0e040 } as Record<string, number>)[v.kind] ?? [0x8d949a, 0x3b4a5e, 0x6e2a2a, 0xc9ccce, 0x2c3a30][v.id % 5], roughness: 0.5 })); m.castShadow = true; scene.add(m); boxes.set(v.id, m); } m.scale.set(v.width, v.kind === 'bus' ? 4.3 : /van|luton|lorry|ambulance|fire/.test(v.kind) ? 2.5 : 1.55, v.length); m.position.set(v.x, v.y + m.scale.y / 2 + 0.15, v.z); m.rotation.set(0, -v.heading, 0); }
  for (const [id, m] of boxes) if (!world.vehicles.some((v) => v.id === id)) { scene.remove(m); boxes.delete(id); }
  said -= dt; if (said < 0) $('says').textContent = '';
  if (q.get('hud') !== '0') $('read').innerHTML = `<b>${Math.round(Math.abs(c.speed) * 2.23694)}</b> mph ${c.gear}\nalong ${c.gLong.toFixed(2)} g  across ${c.gLat.toFixed(2)} g\nslip ${c.slip.toFixed(2)}  comfort ${Math.round(c.comfort * 100)}%  ${world.weather.preset} wet ${world.weather.wet.toFixed(2)}${botOn ? `\nautopilot: ${driver.status} ${driver.why}` : ''}${c.boost ? `\nbutton ${Math.round(c.boost * 100)}%` : ''}`;
  renderer.render(scene, camera);
};
const fit = (): void => { renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; addEventListener('resize', fit); fit();
const kinds: WeatherPreset[] = ['cloudy', 'rain', 'snow', 'storm', 'clear'], steps = [{ power: 1, grip: 1, brakes: 1, suspension: 1, boost: 1 }, { power: 1.5, grip: 1.15, brakes: 1.3, suspension: 1.2, boost: 1.6 }, { power: 2.6, grip: 1.5, brakes: 1.8, suspension: 1.6, boost: 2.8 }];
let kind = 0, level = 0;
addEventListener('keydown', (e) => { if (e.repeat || e.metaKey || e.ctrlKey) return; if (e.code === 'KeyR') restart(); if (e.code === 'KeyO') { botOn = !botOn; driver.cancel(); say(botOn ? 'Autopilot on' : 'Your cab'); } if (e.code === 'KeyT') { world.setWeather(kinds[(kind = (kind + 1) % kinds.length)], 4); say(kinds[kind]); } if (e.code === 'KeyG') { Object.assign(world.tuning, steps[(level = (level + 1) % steps.length)]); say(['Stock', 'A bit quicker', 'Silly'][level]); } if (e.code === 'KeyF') { const on = world.assists.stability > 0; Object.assign(world.assists, on ? { steering: 0, stability: 0 } : { steering: 0.7, stability: 0.7 }); say(on ? 'Help off' : 'Help on'); } });

await cabView.load().catch((e) => console.log('cab model', String(e)));
frame(1 / 60, () => NO_INPUT);
const shots: HTMLCanvasElement[] = [];
/** For scripts: `play` moves time by hand at 60 frames a second, so a film of a manoeuvre is the same every time. */
const api = {
  ready: true, get world() { return world; }, get rig() { return rig; }, get driver() { return driver; }, log, map, restart, fit,
  bot(on: boolean, to?: string, hurry?: number) { botOn = on; if (hurry !== undefined) driver = createDriver(world, { hurry }); if (to) driver.goTo(map.place(to)); },
  /** Start again somewhere, with every key up. */ go(at: string, cam?: CameraMode, weather?: WeatherPreset, more: Partial<WorldOptions> = {}) { dispatchEvent(new Event('blur')); if (cam) rig.mode = cam; restart({ cab: spot(at), ...(weather ? { weather } : {}), ...more }); frame(1 / 60, () => NO_INPUT, false); log.length = 0; },
  /** `keys` is [seconds, code, down] in order, through the real keyboard handling; `script` sets inputs directly. */
  play(seconds: number, o: { keys?: [number, string, boolean][]; script?: (t: number) => Partial<CabInput>; each?: () => void } = {}) { const n = Math.round(seconds * 60), keys = [...(o.keys ?? [])]; for (let i = 0; i < n; i++) { while (keys.length && keys[0][0] <= i / 60 + 1e-6) { const [, code, down] = keys.shift()!; dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true })); } frame(1 / 60, o.script, i === n - 1); o.each?.(); } },
  /** Film mode: `shot` adds the current picture to a sheet with a caption, `sheet` hands the sheet over as a JPEG and starts a new one. */
  shot(caption: string, w = 480) { const h = Math.round((w * canvas.height) / canvas.width), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; g.drawImage(canvas, 0, 0, w, h); g.font = `600 ${Math.round(w / 30)}px system-ui`; g.fillStyle = '#fff'; g.shadowColor = '#000'; g.shadowBlur = 4; g.fillText(caption, 8, h - 9); shots.push(c); },
  sheet(cols = 4) { const w = shots[0].width, h = shots[0].height, c = document.createElement('canvas'); c.width = cols * (w + 4) + 4; c.height = Math.ceil(shots.length / cols) * (h + 4) + 4; const g = c.getContext('2d')!; g.fillStyle = '#16181b'; g.fillRect(0, 0, c.width, c.height); shots.splice(0).forEach((s, i) => g.drawImage(s, 4 + (i % cols) * (w + 4), 4 + Math.floor(i / cols) * (h + 4))); return c.toDataURL('image/jpeg', 0.86); },
  look: { forwardX, forwardZ }, state: () => { const c = world.cab; return { t: +world.time.toFixed(2), x: +c.x.toFixed(2), z: +c.z.toFixed(2), heading: +((c.heading * 180) / Math.PI).toFixed(1), mph: +(c.speed * 2.23694).toFixed(1), slip: +c.slip.toFixed(2), gLat: +c.gLat.toFixed(2), gLong: +c.gLong.toFixed(2), comfort: +c.comfort.toFixed(2), savoy: c.savoy }; },
};
(window as unknown as { __drive: typeof api; __bl: { ready: boolean } }).__drive = api; (window as unknown as { __bl: { ready: boolean } }).__bl = { ready: true };
if (!film) { let last = performance.now(); renderer.setAnimationLoop((now) => { const dt = Math.min(0.1, (now - last) / 1000); last = now; frame(dt); }); }
