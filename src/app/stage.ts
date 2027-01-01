/** Everything you can see that is not the interface: the city, the cab, the traffic, the people, the back seat and where the camera is. */
import type { CabState, MapManifest, P2, SimMap, SimWorld } from '../contracts';
import { cabKit } from '../contracts';
import type { MapSource } from '../map';
import { CabView } from '../view/cab';
import { StreetView } from '../view/city/setpieces';
import { applyCamera, createCameraRig, type CameraLook, type CameraMode, type CameraPose, type CameraRig } from '../view/camera';
import type { Direction } from '../view/cabin';
import type { CityView, FrameInput, Quality } from '../view/contracts';
import { LOOKS, createCityView } from '../view/core';
import { PeopleView } from '../view/people';
import { RiverView } from '../view/river';
import { TrafficView } from '../view/traffic';
import { BackSeat, type Glass } from './back-seat';
import { GpuTimer } from './quality';
import { chipOf } from './support';
import { streets, Unpacker } from './tiles';

/** Metres around the cab that are there before the player sees anything: houses with all their details, and streets at all. */
export const READY: Record<Quality, { houses: number; streets: number }> = { low: { houses: 24, streets: 120 }, medium: { houses: 40, streets: 190 }, high: { houses: 55, streets: 208 }, ultra: { houses: 70, streets: 226 } };

/** Our cab, the people and the traffic as they are drawn: all they need is the city, so they can be put together while the map is still on its way. */
export interface Crew { city: CityView; cab: CabView; people: PeopleView; traffic: TrafficView }
export const crewOf = (city: CityView): Crew => ({ city, cab: new CabView(city), traffic: new TrafficView(city), people: new PeopleView(city) });
export interface StageOptions { canvas: HTMLCanvasElement; map: SimMap; manifest: MapManifest; files: MapSource; quality: Quality; /** Those who have been made ready for this very city. */ crew?: Crew | null }
/** The world at the moment of one picture. */
export interface Moment {
  world: SimWorld; /** The cab smoothed between ticks. */ cab: CabState; /** How far this picture is from the last tick to the next. */ alpha: number; dt: number; look: CameraLook;
  /** Another camera than the player's own, for the front page. */ pose?: CameraPose | null; /** Something between the player's camera and another one, for the first seconds. */ over?: ((own: CameraPose, cab: CabState, dt: number) => CameraPose) | null;
}
/** What is in the picture besides the street. */
export interface Extras { /** Where the mirror hangs on the screen, or null while it is out of sight. */ glass: Glass | null; /** Who is in the back, and how they are feeling. */ people: readonly string[]; direction: Direction; /** On the meter, in pence. */ fare: number | 'free' }

export class Stage {
  private readonly furniture: StreetView;
  readonly city: CityView; readonly rig: CameraRig; readonly gpu: GpuTimer; /** What the graphics chip calls itself. */ readonly chip: string; private readonly cab: CabView; private readonly traffic: TrafficView; private readonly people: PeopleView; private readonly river: RiverView; private readonly back: BackSeat; private readonly unpacker = new Unpacker();
  private time = 0; private scale = 1; private readonly frame: FrameInput; private mirrored = false; private view = { width: 1, height: 1 };

  constructor(private readonly o: StageOptions) {
    this.city = createCityView(o.canvas, streets(o.map, o.manifest, o.files, this.unpacker), o.quality, false); const gl = this.city.renderer.getContext() as WebGL2RenderingContext;
    this.chip = chipOf(gl); this.gpu = new GpuTimer(gl);
    this.furniture = new StreetView(this.city);
    const { cab, traffic, people } = o.crew?.city === this.city ? o.crew : crewOf(this.city); this.cab = cab; this.traffic = traffic; this.people = people; this.river = new RiverView(this.city); this.back = new BackSeat(this.city, { low: 0, medium: 4, high: 2, ultra: 1 }[o.quality]); this.rig = createCameraRig(o.map);
    this.frame = { dt: 0, time: 0, clock: undefined as never, weather: undefined as never, focus: { x: 0, y: 0, z: 0 } }; this.fit();
  }
  get quality(): Quality { return this.city.quality; }
  get camera() { return this.city.camera; }

  /** What has to be there before driving, each with a promise. Everything else keeps arriving afterwards. */
  load(shapes?: Parameters<TrafficView['load']>[0]): { cab: Promise<void>; people: Promise<void>; traffic: Promise<void>; back: Promise<void> } { return { cab: this.cab.load(), people: this.people.load(), traffic: this.traffic.load(shapes), back: this.back.load() }; }
  /** Where the cab will be put next: the streets there are made ready while nobody is waiting for them. */
  expect(at: P2 | null): void { this.city.expect?.(at && { x: at.x, z: at.z, radius: READY[this.quality].houses }); }
  /** Resolves when the streets around a point are built. */
  arrive(at: P2): Promise<void> { return this.city.preload(at.x, at.z, READY[this.quality].houses); }
  /** Resolves when the first picture can be drawn: its shaders are there. Those it does not show are made behind the front page. */
  async warmUp(weather: SimWorld['weather']): Promise<void> { try { await this.city.open?.(weather); } catch { /* Then they are made as they are needed. */ } }

  /** What will be needed when the first fare gets in. Nobody has to wait for it. */
  async ahead(): Promise<void> { void this.city.rest?.(); void this.cab.rest(); void this.traffic.rest(); void this.people.rest(); void this.furniture.warm(); try { await this.back.warm(); } catch (e) { console.warn('The mirror is not warm yet', e); } }

  /** Size of the page, and how much of the sharpness we can afford. */
  fit(scale = this.scale): void { this.scale = scale; this.view = { width: Math.max(1, innerWidth), height: Math.max(1, innerHeight) }; this.city.resize(this.view.width, this.view.height, Math.min(devicePixelRatio || 1, LOOKS[this.quality].maxRatio) * scale); }
  setMode(mode: CameraMode): void { this.rig.mode = mode; }
  /** The cab was put somewhere else: no swinging across London. */
  cut(cab: CabState): void { this.rig.cut(cab); this.city.cut?.(); }

  /** Points the camera. After this the markers can be placed. */
  aim({ cab, dt, look, pose, over }: Moment): void { const own = this.rig.update(cab, dt, look, this.view.width / this.view.height); applyCamera(pose ?? over?.(own, cab, dt) ?? own, this.camera); this.city.lens = pose?.lens ?? null; this.city.way = !pose; this.camera.updateMatrixWorld(); }
  /** Everything that moves goes where it is now. */
  private place({ world, cab, alpha, dt, pose }: Moment): void {
    const { frame: f } = this; this.time += dt; Object.assign(f, { dt, time: this.time, clock: world.clock, weather: world.weather, cab, signal: world.signal }); f.focus.x = cab.x; f.focus.y = cab.y; f.focus.z = cab.z;
    this.furniture.update(world);
    // On the front page whoever walks past right in front of the lens is not drawn: they would be all of the picture.
    const eye = this.camera.position, about = pose?.lens ? (Object.create(world, { peds: { value: world.peds.filter((p) => Math.hypot(p.x - eye.x, p.z - eye.z) > 3) } }) as SimWorld) : world;
    this.people.posing = !!pose?.lens; this.people.update(this.furniture.brass.people(about), alpha, f); this.cab.update(world, alpha, f); this.traffic.update(world, alpha, f); this.river.update(world, alpha, f);
  }
  /** Has everybody dressed and in place once, unseen, while the street is still being built. The city then makes their shaders before anybody needs them. */
  rehearse(m: Moment): void { this.aim(m); this.place(m); }
  draw(m: Moment, { glass, people, direction, fare }: Extras): void {
    const { cab, look, pose } = m, { city, rig, frame: f } = this, hidden = cabKit(cab).hiddenPassenger, seated = hidden ? people.filter((p) => p !== hidden) : people; this.cab.setFare(fare, seated, !pose && rig.mode === 'driver'); this.place(m);
    // From the driving seat the mirror is a real one, on the windscreen. From everywhere else it hangs at the top of the screen.
    const obscured = cabKit(cab).mirrorUp || cabKit(cab).mirrorBlocked;
    if (obscured) glass = null;
    const inside = !obscured && !pose && rig.mode === 'driver'; this.cab.root.visible = !!pose || rig.mode !== 'bonnet' || look.back;
    if (inside !== this.mirrored) { this.mirrored = inside; this.cab.setMirror(inside ? this.back.texture : undefined); }
    city.update(f); this.back.seat(seated); this.gpu.begin();
    if (inside || glass) this.back.render(f, cab, direction, this.cab.root);
    city.render(); if (glass && !inside) this.back.show(glass, this.view, 1 - Math.min(1, daylight(this)));
    this.gpu.end();
  }
  /** The picture as it is now, without the interface. Ask straight after `draw`. */
  snap(): Promise<Blob | null> { return new Promise((done) => this.o.canvas.toBlob(done, 'image/jpeg', 0.92)); }
  dispose(): void { this.furniture.dispose(); this.back.dispose(); this.people.dispose(); this.river.dispose(); this.traffic.dispose(); this.cab.dispose(); this.unpacker.dispose(); this.city.dispose(); }
}
const light = { r: 0, g: 0, b: 0, sun: 0 };
/** 0 by night, 1 in ordinary daylight, at the cab. */
function daylight(s: Stage): number { const c = s.camera.position; s.city.lightAt(c.x, c.y + 40, c.z, light); return (light.r + light.g + light.b) / 1.9; }
