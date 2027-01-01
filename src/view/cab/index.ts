import { Contacts } from '../cab/contact';
import { CanvasTexture, Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Texture, TextureLoader, Vector3 } from 'three';
import { readCabKit, type CabState, type SimWorld } from '../../contracts';
import { addressOf } from '../../contracts/sites';
import type { CityView, FrameInput, SimView } from '../contracts';
import { later } from '../core/forge';
import { Batches } from './batch';
import { Surface } from './finish';
import { equipment, fit, type Wear } from './equipment';
import { PLATE } from '../../contracts/name';
import { Plates } from './plates';
import { Street } from './street';
import { Passengers, SeatAtlas } from './passengers';
import { blink, detail, disposeModel, Pose, readModel, sendLights } from './vehicles';

const corners = ['FL', 'FR', 'RL', 'RR'] as const;
const wheelAxis = new Vector3(0, Math.sin(.431), Math.cos(.431));
const wiperAxis = new Vector3(0, -.45, .89).normalize();
/** The baked shadow under the cab covers this much road, in metres (half width and half length). */
const print = [1.75, 3.3] as const;

class Rig extends Batches {
  constructor(readonly model: Group, city: CityView, private surface: Surface, screens: Texture) {
    super(model, city, surface, screens);
  }
  animate(s: CabState, time: number, wipe: number, spin: number[], travel: number[], steer: number) {
    const at = (name: string) => this.nodes.get(name)!;
    const indicator = s.hazards ? 2 : s.indicator;
    for (let i=0; i<4; i++) {
      const wheel = at('Wheel' + corners[i]);
      // Ackermann steering, including the exaggerated inner-wheel angle at Savoy lock.
      const yaw = i < 2 ? Math.atan2(2.99 * Math.sin(steer),
        2.99 * Math.cos(steer) - wheel.position.x * Math.sin(steer)) : 0;
      wheel.rotation.set(-spin[i], -yaw, 0, 'YXZ');
      wheel.position.y = .351 + travel[i];
      // Brake calipers steer with the front wheels but do not spin.
      const hub = this.nodes.get('Hub' + corners[i]);
      if (hub) { hub.rotation.y = -yaw; hub.position.y = wheel.position.y; }
    }
    at('DoorRL').rotation.y = MathUtils.clamp(s.doorsOpen, 0, 1) * 1.29;
    if (this.nodes.has('SteeringWheel')) {
      // Tilt round the ball on the stalk, 30 mm up and 31 mm behind
      // the socket that locates the live picture.
      const mirror = at('RearViewMirror'), tilt = readCabKit(s)?.mirrorUp ? -1.22 : 0;
      mirror.rotation.x = tilt;
      mirror.position.y = 1.625 - .030*Math.cos(tilt) - .031*Math.sin(tilt);
      mirror.position.z = -.742 - .030*Math.sin(tilt) + .031*Math.cos(tilt);
      at('SteeringWheel').quaternion.setFromAxisAngle(wheelAxis, -steer * 9.15);
      at('GearCursor').position.y = .999 - .014 * 'PRND'.indexOf(s.gear);
      at('IndicatorStalk').rotation.z = -s.indicator * .17;
      at('SpeedNeedle').rotation.z = -Math.min(4.56, Math.abs(s.speed) * .112);
      at('PowerNeedle').rotation.z = -1.21 - s.throttle * 3.13 + s.brake;
      for (const side of ['L','R']) at('Wiper'+side).quaternion.setFromAxisAngle(wiperAxis, -wipe * 1.49);
    }
    this.surface.switches(s.headlights, s.brake > .025 || s.handbrake, s.gear === 'R',
      blink(indicator, time, -1), blink(indicator, time, 1));
    this.sync(s.forHire, s.headlights);
  }
}

export { standIns } from './batch';

/** Pictures go past `fetch`, so they have to be asked for where they really stand. */
const maps = () => ({ loadAsync: (path: string) => new TextureLoader().loadAsync(addressOf(new URL(import.meta.env.BASE_URL, document.baseURI).href, path)) });
const readCab = () => Promise.all([
  Promise.all([0,1,2].map(i => readModel('cab', i))), maps().loadAsync('textures/first/surface.webp'), maps().loadAsync('models/vehicles/tyre.webp'), maps().loadAsync('models/vehicles/screens.webp'), maps().loadAsync('models/vehicles/cab-shadow.png'),
]);

export class CabView implements SimView {
  readonly root = new Group();
  private levels: Rig[] = [];
  private pose = new Pose();
  private surface?: Surface;
  private street?: Street;
  private seen = false;
  private screens?: Texture;
  private wear: Wear = {};
  private heating = false;
  private displayedHeat = false;
  private wiped = 0;
  private contacts?: Contacts;
  private disposed = false;
  private plates?: Plates;
  private mirror?: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private meter?: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private fare?: number | 'free';
  private riders: readonly string[] = [];
  private driverView = false;
  private passengers?: Passengers;
  private loading?: Promise<void>;
  private previous = Array(9).fill(0);
  private current = Array(9).fill(0);
  private spins = [0,0,0,0];
  private travel = [0,0,0,0];
  constructor(private city: CityView) { this.root.name = 'PlayerCab'; }

  /** Set a particular combination for a scene, or reset to the year in progress. */
  setWear(wear: Wear = {}) { this.wear = wear; }

  /** Anchors are on the hero rig, in cab space. They remain available at lower detail. */
  node(name: string) { return this.levels[0]?.nodes.get(name); }

  /** Pass CabinView.texture after load. Its lifetime belongs to CabinView. */
  setMirror(texture?: Texture) {
    const anchor = this.node('RearViewMirror');
    if (!anchor) return;
    if (!this.mirror && texture) {
      this.mirror = new Mesh(new PlaneGeometry(.293,.086), new MeshBasicMaterial({ map:texture, toneMapped:false }));
      this.mirror.position.z = .006;
      anchor.add(this.mirror);
    }
    if (this.mirror) {
      this.mirror.visible = !!texture;
      if (texture) this.mirror.material.map = texture;
    }
  }

  /** The meter can stand still while a passenger gets in or out. */
  setFare(pence: number | 'free', riders: readonly string[] = [], driverView = false) {
    this.riders = riders;
    this.driverView = driverView;
    const anchor = this.node('MeterScreen');
    if (!anchor || (pence === this.fare && this.displayedHeat === this.heating)) return;
    this.fare = pence; this.displayedHeat = this.heating;
    if (!this.meter) {
      const canvas = document.createElement('canvas');
      canvas.width = 512; canvas.height = 168;
      const map = new CanvasTexture(canvas);
      map.colorSpace = SRGBColorSpace;
      this.meter = new Mesh(new PlaneGeometry(.265,.093), new MeshBasicMaterial({ map, toneMapped:false }));
      this.meter.position.z = .004;
      anchor.add(this.meter);
    }
    const map = this.meter.material.map!;
    const c = (map.image as HTMLCanvasElement).getContext('2d')!;
    c.fillStyle = '#11191c'; c.fillRect(0,0,512,168);
    c.fillStyle = '#b7d4d2'; c.font = 'bold 35px sans-serif'; c.textAlign = 'left';
    c.fillText('FARE',18,94);
    c.fillStyle = '#ffad42'; c.font = 'bold 101px monospace'; c.textAlign = 'right';
    c.fillText(pence === 'free' ? 'FREE' : '£' + (pence / 100).toFixed(2),494,119,352);
    c.fillStyle = this.heating ? '#ff6938' : '#687577';
    c.font = 'bold 29px sans-serif'; c.textAlign = 'left';
    c.fillText('HEAT',18,142);
    c.beginPath(); c.arc(121,132,7,0,Math.PI*2); c.fill();
    map.needsUpdate = true;
  }

  load() { return this.loading ??= this.prepare(); }
  private async prepare() {
    const [models, mask, tyre, screens, shade] = await readCab();
    if (this.disposed) { models.forEach(disposeModel); [mask, tyre, screens, shade].forEach(t => t.dispose()); return; }
    this.contacts = new Contacts(this.city, shade, [2 * print[0], 2 * print[1]]);
    this.street = new Street(this.city);
    this.surface = new Surface(mask, tyre, this.street);
    this.screens = screens;
    screens.flipY = false; screens.colorSpace = SRGBColorSpace; screens.anisotropy = 8;
    fit(models[0]);
    this.levels = models.map((model,i) => {
      model.visible = !i;
      this.root.add(model);
      return new Rig(model, this.city, this.surface!, screens);
    });
    this.plates = new Plates(this.city, PLATE, name => this.node(name)); this.levels[0].model.add(this.plates.root);
    this.city.add(this.root);
    void this.seat();
  }
  /** The front page is up: the grain of the paint takes the place of its small copy. */
  async rest() {
    await this.loading; const { surface } = this; if (!surface) return;
    try { const grain = await maps().loadAsync('models/vehicles/surface.webp'); if (this.surface === surface && !this.disposed) { await grain.image.decode?.(); surface.regrain(grain.image); } grain.dispose(); } catch (e) { console.warn('The paint keeps its coarse grain', String(e)); }
  }
  /** Whoever sits in the cab: 3 MB that the front page does not wait for. They are the first to come once it is open, long before anybody gets in. */
  private async seat() {
    for (let atlas; !this.disposed;) {
      try { atlas = await SeatAtlas.load(); } catch { await new Promise(go => setTimeout(go, 8000)); continue; }
      if (this.disposed) return atlas.dispose();
      const { root } = this.passengers = new Passengers(this.city, atlas, name => this.node(name)!);
      // Not to be seen until their shaders are there: they come just when somebody presses the button, and drawn at once they held the picture up for a third of a second.
      root.visible = false; this.root.add(later(root)); await new Promise(go => setTimeout(go, 50)); await this.city.prepare?.(root); root.visible = true; return;
    }
  }
  update(sim: SimWorld, alpha: number, f: FrameInput) {
    if (!this.surface) return;
    const s = sim.cab;
    const last = this.pose.tick;
    if (sim.tick !== last) {
      const tmp = this.previous; this.previous = this.current; this.current = tmp;
      for (let i=0; i<4; i++) {
        this.current[i] = s.wheelSpin[i]; this.current[i+4] = s.susp[i];
      }
      this.current[8] = s.steerAngle;
      if (last < 0 || sim.tick < last || sim.tick-last > 6) this.previous = this.current.slice();
    }
    const t = this.pose.follow(this.root, s, sim.tick, alpha);
    const mix = (i: number) => MathUtils.lerp(this.previous[i], this.current[i], t);
    for (let i=0; i<4; i++) { this.spins[i] = mix(i); this.travel[i] = mix(i+4); }
    const { rain, wet, snow, snowCover } = f.weather;
    this.surface.state.set(Math.max(wet,rain), s.dirt, snowCover);
    const precipitation = Math.max(rain, snow * .64);
    if (precipitation > .01 || this.wiped) {
      this.wiped += f.dt * (.46 + 1.1 * precipitation);
      if (this.wiped >= 1) this.wiped = precipitation > .01 ? this.wiped % 1 : 0;
    }
    this.surface.swipe.value = this.wiped;
    this.surface.lights.value = +s.headlights; this.plates?.light(s.headlights);
    this.surface.rain.value = rain;
    const month = f.clock.month, kit = readCabKit(s);
    this.surface.wear.set(+(this.wear.dent ?? (month >= 10 || s.damage > .24)),
      +(this.wear.roof ?? month >= 7), +(this.wear.stickers ?? month >= 4));
    equipment(this.levels[0].nodes, s, f.time);
    this.heating = !!kit?.heat;
    this.surface.time.value = f.time % 1024;
    this.passengers?.update(this.riders, this.driverView, s, f);
    const wipe = .5 - .5 * Math.cos(Math.PI*2*this.wiped);
    const level = detail(this.city.camera.position.distanceTo(this.root.position), this.city.quality, true);
    for (let i=0; i<3; i++) this.levels[i].model.visible = i === level;
    this.levels[level].animate(s, f.time, wipe, this.spins, this.travel, mix(8));
    if (!s.airborne) {
      // Fit the footprint to the tyre patches. Body dive and roll are not road gradients.
      const [fl,fr,rl,rr] = this.travel;
      this.contacts?.add(this.root.position, this.pose.heading, this.root.rotation.x + (fl+fr-rl-rr)/5.98,
        1, 1, (fl+fr+rl+rr)*.25, this.root.rotation.z + (fr+rr-fl-rl)/3.212);
    }
    this.contacts?.finish();
    // A cube is looked at while it is half to one and a half rounds old: see the street from where the cab will be by then.
    const {x,y,z} = this.root.position, ahead = s.speed * .25;
    if (!level && f.dt > 0 && this.seen) this.street?.update(this.root, this.pose.heading, { x: Math.sin(this.pose.heading) * ahead, y: 0, z: -Math.cos(this.pose.heading) * ahead });
    if (f.dt > 0) this.seen = true;
    const heading = this.pose.heading, brake = s.brake > .025 || s.handbrake;
    // The dipped beams sit further inboard than the brake lamps. Give
    // each pair its own spacing and let the centres follow dive and roll.
    const pitch = 2.22 * Math.sin(this.root.rotation.x);
    const bank = -Math.sin(this.root.rotation.z), dx = Math.cos(heading)*bank, dz = Math.sin(heading)*bank;
    this.surface.brake.set(x + .9*dx - Math.sin(heading)*2.4, y+.85-pitch, z + .9*dz + Math.cos(heading)*2.4);
    sendLights(this.city, 'cab', [
      { x:x+.735*dx, y:y+.015+pitch, z:z+.735*dz, heading, width:1.74, length:4.36, head:s.headlights, brake:false, main:true },
      { x:x+.900*dx, y:y+.020-pitch, z:z+.900*dz, heading, width:1.89, length:4.38, head:false, brake, main:true },
    ]);
  }
  dispose() {
    this.disposed = true;
    this.passengers?.dispose();
    this.plates?.dispose();
    this.contacts?.dispose();
    this.street?.dispose();
    this.city.remove(this.root);
    this.meter?.material.map?.dispose();
    for (const plane of [this.meter,this.mirror]) {
      plane?.geometry.dispose(); plane?.material.dispose();
    }
    this.levels.forEach(rig => disposeModel(rig.model));
    this.levels.length = 0;
    this.surface?.dispose();
    this.screens?.dispose();
    this.surface = undefined;
    sendLights(this.city, 'cab', []);
  }
}
