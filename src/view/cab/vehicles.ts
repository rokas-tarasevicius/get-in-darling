import { type BufferGeometry, MathUtils, Mesh, MeshStandardMaterial, Object3D, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { slim } from '../core/slim';
import { wrapAngle, type CabState, type Vehicle } from '../../contracts';
import type { CityView, Quality } from '../contracts';

export const vehiclePath = import.meta.env.BASE_URL + 'models/vehicles/';
const loader = slim(new GLTFLoader().setMeshoptDecoder(MeshoptDecoder));
export async function readModel(name: string, level: number) {
  return (await loader.loadAsync(vehiclePath + name + '-' + level + '.glb')).scene;
}

export function meshes(root: Object3D, visit: (mesh: Mesh<BufferGeometry, MeshStandardMaterial>) => void) {
  root.traverse(o => {
    if (o instanceof Mesh && o.material instanceof MeshStandardMaterial) visit(o);
  });
}

export function disposeModel(root: Object3D) {
  const materials = new Set<MeshStandardMaterial>();
  meshes(root, m => { m.geometry.dispose(); materials.add(m.material); });
  materials.forEach(m => m.dispose());
}

export function detail(distance: number, q: Quality, hero = false) {
  const scale = { ultra: 1.4, high: 1, medium: .75, low: .46 }[q];
  return distance < scale * (hero ? 32 : 17) ? 0 : distance < scale * (hero ? 91 : 51) ? 1 : 2;
}

type Sample = Pick<Vehicle, 'x' | 'y' | 'z' | 'pitch' | 'heading'> & { roll?: number };
const origin = { x: 0, y: 0, z: 0, pitch: 0, heading: 0, roll: 0 };
/** Retain independent snapshots: sim records and their arrays are mutated in place. */
export class Pose {
  readonly position = new Vector3();
  heading = 0;
  tick = -1;
  private previous = { ...origin };
  private current = { ...origin };
  private stride = 1;

  follow(root: Object3D, s: Sample, tick: number, alpha: number) {
    const now = this.current, prev = this.previous;
    const jump = Math.abs(now.x - s.x) + Math.abs(now.z - s.z) > 4;
    if (tick !== this.tick || jump) {
      this.stride = Math.max(1, tick - this.tick);
      Object.assign(prev, now);
      now.x = s.x; now.y = s.y; now.z = s.z;
      now.pitch = s.pitch; now.heading = s.heading; now.roll = s.roll ?? 0;
      if (jump || this.tick < 0 || this.stride > 6 || tick < this.tick) Object.assign(prev, now);
      this.tick = tick;
    }
    const t = 1 - (1 - MathUtils.clamp(alpha, 0, 1)) / this.stride;
    this.position.lerpVectors(prev, now, t);
    this.heading = prev.heading + wrapAngle(now.heading - prev.heading) * t;
    root.position.copy(this.position);
    root.rotation.set(MathUtils.lerp(prev.pitch, now.pitch, t), -this.heading,
      -MathUtils.lerp(prev.roll, now.roll, t), 'YXZ');
    return t;
  }
}

export type Light = Parameters<CityView['setVehicleLights']>[0][number];
const lights = new WeakMap<CityView, { cab: Light[]; traffic: Light[] }>();
/** Both modules can stand alone. Whichever updates last submits the combined list. */
export function sendLights(city: CityView, source: 'cab' | 'traffic', list: Light[]) {
  let state = lights.get(city);
  if (!state) lights.set(city, state = { cab: [], traffic: [] });
  state[source] = list;
  city.setVehicleLights(state.cab.concat(state.traffic));
}

export function blink(indicator: CabState['indicator'] | Vehicle['indicator'], time: number, side: number) {
  return (indicator === 2 || indicator === side) && time % .8 < .4;
}
