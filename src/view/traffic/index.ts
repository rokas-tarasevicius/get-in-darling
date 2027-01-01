import { Contacts } from '../cab/contact';
import { Frustum, Matrix4, Object3D, Sphere, Vector3 } from 'three';
import type { SimWorld, Vehicle, VehicleKind } from '../../contracts';
import type { CityView, FrameInput, Quality, SimView } from '../contracts';
import { detail, disposeModel, type Light, Pose, readModel, sendLights } from '../cab/vehicles';
import { Batch, trafficMaterials } from './batch';
import { Parked } from './parked';
import { Blind } from './blind';

/** Shapes of each kind, picked by `variant`. The cars follow the order of CARS in the traffic sim. */
export const fleet = {
  car:['hatch','saloon','estate','compact','crossover','ev'], cab:['taxi','taxi-old'], suv:['suv','offroad'],
  van:['van'], luton:['luton'], lorry:['lorry'], bus:['bus'], 'bin-lorry':['bin-lorry'],
  cycle:['cycle'], ebike:['ebike'], moped:['moped'], police:['police'], ambulance:['ambulance'], fire:['fire'],
} satisfies Record<VehicleKind,string[]>;

export function modelName(v: Pick<Vehicle,'kind'|'variant'>) {
  const choices = fleet[v.kind];
  return choices[Math.abs(v.variant | 0) % choices.length];
}

class Track extends Pose {
  distance = 0;
  last = new Vector3();
  touched = 0;
  rider?: Matrix4;
}

export { standIns } from './batch';

interface Shape { name: string; level: number }
const all = (): Shape[] => [2,1].flatMap(level => Object.values(fleet).flat().map(name => ({name,level})));
/** Which model a vehicle has. The sim has four footprints: the short one varies by number, and whatever was chosen by name stays. */
const nameOf = (v: Pick<Vehicle,'id'|'kind'|'variant'>): string => v.kind === 'car' && v.variant === 0 && fleet.car.length >= 6 ? ['hatch','hatch','crossover','ev'][Math.abs(v.id) % 4] : modelName(v);
/** The shapes in which the vehicles about here are seen first, with a few metres to spare. The very closest one is sent for by itself (`TrafficView.close`). */
export function shapesFor(vehicles: readonly Pick<Vehicle,'id'|'kind'|'variant'|'x'|'z'|'length'>[], at: { x: number; z: number }, quality: Quality): Shape[] {
  const found = new Map<string,Shape>();
  for (const v of vehicles) {
    const d = Math.hypot(v.x-at.x,v.z-at.z); if (d > 250) continue;
    const name = nameOf(v), level = Math.max(1,detail(Math.max(0,d-18)/Math.max(1,v.length/5.4),quality)); found.set(name+level,{name,level});
  }
  return [...found.values()].sort((a,b) => a.level-b.level);
}
/** Where a shape lies in the published folder. */
export const shapeFile = ({name,level}: Shape): string => `models/vehicles/${name}-${level}.glb`;

export class TrafficView implements SimView {
  private materials;
  private batches = new Map<string,Batch>();
  private tracks = new Map<number,Track>();
  private target = new Object3D();
  private frustum = new Frustum();
  private sphere = new Sphere();
  private projection = new Matrix4();
  private blinds: Blind[] = [];
  private frame = 0;
  private contacts: Contacts;
  private parked: Parked;
  /** Whose crashes shake the parked cars. */
  private heard?: SimWorld;
  private off?: () => void;
  private disposed = false;
  private loading?: Promise<void>;
  /** Kinds whose closest shape has been sent for. */
  private asked = new Set<string>();

  constructor(private city: CityView) {
    this.contacts = new Contacts(city);
    this.parked = new Parked(city);
    this.materials = trafficMaterials(city);
  }

  /** World transform for the people renderer. Returns undefined when culled. */
  riderMatrix(id: number) { return this.tracks.get(id)?.rider; }

  /** `first`: the shapes that the first picture shows (`shapesFor`). They are all that is waited for, and `rest` brings the others. Without it: every kind, as it looks from some way off. */
  load(first?: readonly Shape[]) { return this.loading ??= this.fetch(first ?? all()); }
  /** The kinds the front page did not wait for. Those far away first: each stands in for its closer shape until that is here. */
  async rest() { await this.loading; await this.fetch(all().filter(({name,level}) => !this.sent.has(name+level))); }
  private sent = new Set<string>();
  private async fetch(shapes: readonly Shape[]) {
    const jobs = [...shapes]; for (const {name,level} of jobs) this.sent.add(name+level);
    // Bound parallel decode work, making distant traffic available first.
    const worker = async () => {
      while (jobs.length && !this.disposed) {
        const {name,level} = jobs.shift()!;
        // One file that gets lost must not take the rest of the queue with it.
        const model = await readModel(name,level).catch(() => null);
        if (!model) { setTimeout(() => { if (!this.disposed) void this.again(name,level); },20000); continue; }
        if (this.disposed) { disposeModel(model); break; }
        this.batches.set(name+level,new Batch(model,this.city,this.materials,level));
      }
    };
    await Promise.all(Array.from({length:4},worker));
  }
  private async again(name: string, level: number): Promise<void> {
    try { const model = await readModel(name,level); if (this.disposed) disposeModel(model); else this.batches.set(name+level,new Batch(model,this.city,this.materials,level)); }
    catch (e) { console.warn('A vehicle is missing for now: ' + name,String(e)); setTimeout(() => { if (!this.disposed) void this.again(name,level); },20000); }
  }
  /** The closest shapes are half of all the bytes of the traffic, and a visit meets few fire engines. Each is sent for when the first of its kind is twice as far away as it is drawn. */
  private close = (name: string, distance: number): void => {
    if (this.asked.has(name) || detail(distance/2,this.city.quality) > 0) return;
    this.asked.add(name);
    readModel(name,0).then(model => { if (this.disposed) disposeModel(model); else this.batches.set(name+0,new Batch(model,this.city,this.materials,0)); },
      e => { console.warn('A vehicle stays simple for now: ' + name,String(e)); setTimeout(() => this.asked.delete(name),20000); });
  };

  update(sim: SimWorld, alpha: number, f: FrameInput) {
    if (this.disposed) return;
    if (this.heard !== sim) { this.off?.(); this.heard = sim; this.off = sim.on?.('collision', e => { if (e.with === 'solid') this.parked.hit(e.x,e.z,sim.cab.x,sim.cab.z,e.impulse); }); }
    const {camera,quality} = this.city;
    camera.updateWorldMatrix(true,false);
    this.frustum.setFromProjectionMatrix(this.projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const lights: Light[] = [];
    const night = f.clock.minutes < 415 || f.clock.minutes >= 1065 || f.weather.rain > .18 || f.weather.fog > .19;
    const daylight = Math.min(f.clock.minutes - 365, 1115 - f.clock.minutes);
    this.materials.darkness.value = 1 - Math.max(0, Math.min(1,daylight/90));
    const limit = quality === 'low' ? 98 : quality === 'medium' ? 156 : 236;
    let busCount = 0;
    this.frame++;
    for (const v of sim.vehicles) {
      if (camera.position.distanceToSquared(v) > limit*limit) continue;
      let track = this.tracks.get(v.id);
      if (!track) this.tracks.set(v.id,track = new Track());
      track.last.copy(track.position);
      track.follow(this.target,v,sim.tick,alpha);
      const pos = track.position;
      if (track.touched) {
        // Integrate actual rendered displacement, so repeated fractional ticks or pauses
        // don't spin the tyres while a vehicle is stationary.
        const dz = pos.z-track.last.z, dx = pos.x-track.last.x;
        if (Math.abs(dz)+Math.abs(dx)<5) track.distance += dx*Math.sin(track.heading)-dz*Math.cos(track.heading);
      }
      track.touched = this.frame;
      const d = camera.position.distanceTo(pos);
      const head = night || v.siren;
      const apart = d / Math.max(1, v.length / 5.4), level = detail(apart,quality);
      const name = nameOf(v);
      const batch = this.batches.get(name+level) ?? this.batches.get(name+1) ?? this.batches.get(name+2);
      // Lamps come with the vehicle: while its shape is still on the way, two bright dots would hang over the road.
      if (batch && (head || v.braking) && d < 68) {
        lights.push({x:pos.x,y:pos.y,z:pos.z,heading:track.heading,head,brake:v.braking,width:v.width,length:v.length});
      }
      this.sphere.center.copy(pos); this.sphere.center.y += 1;
      this.sphere.radius = Math.max(2,v.length*.65);
      if (!this.frustum.intersectsSphere(this.sphere)) { track.rider = undefined; continue; }
      this.close(name,apart);
      if (!batch) { track.rider = undefined; continue; }
      this.contacts.add(pos,track.heading,this.target.rotation.x,v.width,v.length);
      const bob = Math.sin(track.distance*1.41+v.id) * Math.min(.013,Math.abs(v.speed)*.0014);
      this.target.position.y += bob;
      this.target.rotation.x -= v.braking ? Math.min(.013,Math.abs(v.speed)*.003) : 0;
      this.target.rotation.z -= Math.min(.058, Math.max(-.058,v.steer*Math.abs(v.speed)*.008));
      this.target.updateMatrix();
      batch.add(v,this.target.matrix,track.distance,bob,head,f.time); this.city.carries?.(v.id,this.target.matrix,v.width,v.length);
      if (batch.rider) {
        track.rider ??= new Matrix4();
        track.rider.copy(this.target.matrix).setPosition(this.sphere.center.copy(batch.rider).applyMatrix4(this.target.matrix));
      } else track.rider = undefined;
      if (v.kind === 'bus' && level < 2) {
        let blind = this.blinds[busCount++];
        if (!blind) {
          this.blinds.push(blind = new Blind());
          blind.matrixAutoUpdate = false;
          this.city.add(blind);
        }
        blind.visible = true;
        blind.write(v.label.trim() || '15  Tower Hill');
        blind.matrix.copy(this.target.matrix);
        blind.matrixWorldNeedsUpdate = true;
      }
    }
    this.parked.draw(sim.map,this.frustum,limit,this.batches,this.contacts,sim.streets?.active,this.close,f.dt);
    this.contacts.finish();
    for (let i=busCount; i<this.blinds.length; i++) this.blinds[i].visible = false;
    for (const [id,track] of this.tracks) if (track.touched !== this.frame) this.tracks.delete(id);
    for (const batch of this.batches.values()) batch.finish();
    sendLights(this.city,'traffic',lights);
  }

  dispose() {
    this.disposed = true;
    this.off?.();
    this.parked.dispose();
    this.contacts.dispose();
    for (const batch of this.batches.values()) batch.dispose();
    for (const blind of this.blinds) { this.city.remove(blind); blind.dispose(); }
    this.materials.body.dispose(); this.materials.glass.dispose(); this.materials.depth.dispose();
    this.batches.clear(); this.blinds.length = 0; this.tracks.clear();
    sendLights(this.city,'traffic',[]);
  }
}
