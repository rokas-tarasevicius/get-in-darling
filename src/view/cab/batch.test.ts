import { readFileSync, statSync } from 'node:fs';
import { DoubleSide, Mesh, Object3D, Raycaster, Texture, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { expect, test } from 'vitest';
import type { CityView } from '../contracts';
import { cabKit, type CabState } from '../../contracts';
import { equipment, fit, seatMirrors } from './equipment';
import { Batches } from './batch';
import { Surface } from './finish';
import { disposeModel, meshes, Pose } from './vehicles';

const dir = 'public/models/vehicles/';
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
test('the packed cab stays under budget, including the mirror, fare and contact print', async () => {
  const files = ['cab-0.glb','cab-1.glb','cab-2.glb','cab-shadow.png','screens.webp','surface.webp','tyre.webp'];
  expect(files.reduce((sum,n) => sum + statSync(dir+n).size,0)).toBeLessThan(5_000_000);
  const city = { quality:'high', adopt: (m: unknown) => m } as unknown as CityView;
  const surface = new Surface(new Texture(),new Texture());
  let limit = 120000;
  for (const name of files.slice(0,3)) {
    const data = Uint8Array.from(readFileSync(dir+name));
    const model = (await loader.parseAsync(data.buffer,'')).scene;
    expect(model.getObjectByName('Rider')).toBeUndefined();
    if (name === files[0]) fit(model);
    const rig = new Batches(model,city,surface,new Texture());
    let draws = 3, triangles = 6;
    const names = new Set<string>(), lamps = new Set<number>();
    meshes(model, m => {
      draws++; triangles += m.geometry.index!.count/3;
      names.add(m.material.name);
      if (m.material.name === 'Lamps') {
        const signals = m.geometry.attributes.color_1;
        for (let i=0; i<signals.count; i++) lamps.add(signals.getW(i));
      }
      expect(m.geometry.attributes.cabJoint.count).toBe(m.geometry.attributes.position.count);
      expect(Number.isFinite(m.geometry.boundingSphere!.radius)).toBe(true);
    });
    expect(lamps).toEqual(new Set(name === files[0] ? [0,1,2,3,4,5,6,7,8] : [1,2,3,4,5,6]));
    expect(draws).toBeLessThan(15);
    expect(names.size).toBe(draws - 3);
    expect(triangles).toBeLessThan(limit);
    limit = triangles;
    if (name === files[0]) {
      const cab = {speed:0} as CabState;
      const kit = cabKit(cab);
      const horn = rig.nodes.get('Horn')!, button = rig.nodes.get('Button')!;
      equipment(rig.nodes,cab,0); rig.sync(true,false);
      expect(horn.visible || button.visible || rig.nodes.get('ButtonBase')!.visible).toBe(false);
      expect(rig.joints.filter(m => m.determinant() === 0)).toHaveLength(3);
      const up = button.position.y;
      kit.fittings = {brassHorn:true,jump:true};
      kit.redButton = kit.brassHorn = true;
      equipment(rig.nodes,cab,.2);
      expect(horn.visible && button.visible && rig.nodes.get('ButtonBase')!.visible).toBe(true);
      expect(button.position.y).toBeLessThan(up);
      expect(horn.rotation.x).not.toBe(0);
      kit.redButton = kit.brassHorn = false;
      equipment(rig.nodes,cab,.4);
      expect(button.position.y).toBe(up);
      expect(horn.rotation.x).toBe(0);
    }
    const door = rig.nodes.get('DoorRL')!;
    rig.sync(true,false);
    expect(rig.joints.every(m => m.equals(rig.joints[0]))).toBe(true);
    door.rotation.y = 1;
    rig.sync(false,true);
    expect(rig.joints.filter(m => !m.equals(rig.joints[0]))).toHaveLength(1);
    disposeModel(model);
  }
  surface.dispose();
});

test('both mirror arms end inside the door', async () => {
  const read = async () => { const m = (await loader.parseAsync(Uint8Array.from(readFileSync(dir+'cab-0.glb')).buffer,'')).scene; m.updateWorldMatrix(true,true); return m; };
  const model = await read(), cast = await read();
  const door = (m: Object3D, side: number) => { const all: Mesh[] = []; m.getObjectByName(side < 0 ? 'DoorFL' : 'DoorFR')!.traverse(o => { if (o instanceof Mesh) all.push(o); }); return all; };
  expect(seatMirrors(model)).toBe(40);
  let ends = 0;
  for (const side of [-1,1]) {
    // The skin is looked for on the cab as it was cast, where everything this close in is door and nothing is arm.
    const skin = door(cast,side); for (const m of skin) for (const q of [m.material].flat()) q.side = DoubleSide;
    door(model,side).forEach((m,k) => {
      const p = m.geometry.attributes.position, was = skin[k].geometry.attributes.position;
      for (let i=0;i<p.count;i++) if (p.getX(i) !== was.getX(i)) {
        const e = new Vector3().fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld); ends++;
        const hit = new Raycaster(new Vector3(side*1.4,e.y,e.z),new Vector3(-side,0,0)).intersectObjects(skin,false).map(h => Math.abs(h.point.x)).filter(x => x < .86);
        expect(Math.max(...hit)).toBeGreaterThan(Math.abs(e.x));
      }
    });
  }
  expect(ends).toBe(40);
  expect(seatMirrors(model)).toBe(0);
  disposeModel(model); disposeModel(cast);
});

test('positive sim roll brings the right sill down', () => {
  const pose = new Pose(), body = new Object3D();
  pose.follow(body,{x:0,y:0,z:0,heading:0,pitch:0,roll:.065},1,1);
  expect(body.rotation.z).toBeCloseTo(-.065);
});
