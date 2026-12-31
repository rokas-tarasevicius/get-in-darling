import { readFileSync, readdirSync, statSync } from 'node:fs';
import { Group, Matrix4, Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { expect, test } from 'vitest';
import { blink, detail, disposeModel, meshes, Pose } from '../cab/vehicles';
import { Batch, bake, trafficMaterials } from './batch';
import type { CityView } from '../contracts';
import type { Vehicle } from '../../contracts';
import { fleet, modelName } from './index';

const dir = 'public/models/vehicles/';
async function asset(file: string): Promise<Group> {
  const bytes = Uint8Array.from(readFileSync(dir+file));
  return (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer,'')).scene;
}

test('the player cab has the working pivots and passenger sockets, within budget', async () => {
  const cab = await asset('cab-0.glb');
  for (const name of ['WheelFL','WheelFR','WheelRL','WheelRR','DoorFL','DoorFR','DoorRL','DoorRR',
    'SteeringWheel','WiperL','WiperR','IndicatorStalk','PlateRear','MeterScreen','RearViewMirror',
    'DriverEye','SeatL','SeatC','SeatR','TipUpL','TipUpR','HeadL','BrakeR','ReverseL','TailR','RoofLight']) {
    expect(cab.getObjectByName(name), name).toBeDefined();
  }
  let triangles = 0;
  meshes(cab,m => { triangles += m.geometry.index!.count/3; });
  expect(triangles).toBeLessThan(150000);
  expect(cab.getObjectByName('DoorRL')!.position.z).toBeGreaterThan(1);
  expect(cab.getObjectByName('DriverEye')!.position.x).toBeGreaterThan(0);
  disposeModel(cab);
});

test('fleet decodes with the shipping decoder, all three LODs have steerable wheels', async () => {
  const files = readdirSync(dir).filter(file => file.endsWith('.glb') && !file.startsWith('cab-'));
  expect(files.reduce((n,file) => n+statSync(dir+file).size,0)).toBeLessThan(12_000_000);
  const shapes = new Set(Object.values(fleet).flat());
  expect(fleet.car.length).toBeGreaterThanOrEqual(6);
  expect(files.length).toBe(shapes.size * 3);
  for (const [kind,variants] of Object.entries(fleet)) {
    variants.forEach((name,variant) => expect(modelName({kind:kind as keyof typeof fleet,variant})).toBe(name));
  }
  for (const name of shapes) {
    let last = Infinity;
    for (let level=0; level<3; level++) {
      const file = name+'-'+level+'.glb';
      const model = await asset(file);
      if (['moped','cycle','ebike'].includes(name)) expect(model.getObjectByName('Rider')).toBeDefined();
      if (name === 'cycle' || name === 'ebike') {
        for (const part of ['Crank','FootL','FootR','ShinL','ShinR','ThighL','ThighR'])
          expect(model.getObjectByName(part), file+' '+part).toBeDefined();
      }
      if (level === 0 && !['moped','cycle','ebike','bus'].includes(name))
        expect(model.getObjectByName('Driver'),file).toBeDefined();
      const g = bake(model);
      expect(g.groups.length).toBeLessThanOrEqual(2);
      if (level === 0 && !['moped','cycle','ebike'].includes(name)) expect(g.groups.length,file).toBe(2);
      expect(g.index!.count, file).toBeLessThan(last);
      expect(g.index!.count/3,file).toBeLessThan([40000,8000,2000][level]);
      last = g.index!.count;
      const axle = g.attributes.axle;
      expect(Array.from(axle.array).some((x,i)=>i%4===3 && x===2),file).toBe(true);
      expect(g.attributes.position.count).toBe(axle.count);
      // Nothing but the wheel turns with a wheel: the van's steering wheel once flew round it.
      const p = g.attributes.position;
      for (let i=0; i<axle.count; i++) if (axle.getW(i) === 1 || axle.getW(i) === 2) expect(Math.hypot(p.getY(i)-axle.getY(i),p.getZ(i)-axle.getZ(i)),file).toBeLessThan(1.6*axle.getY(i));
      // The ribs in its roof can lie flat far off, and then face up.
      if (file === 'van-0.glb') { let n = 0; for (let i=0; i<axle.count; i++) if (axle.getW(i) > 0 && axle.getW(i) < .5) { n++; expect(axle.getY(i)).toBeGreaterThan(.95); } expect(n).toBeGreaterThan(400); }
      g.dispose(); disposeModel(model);
    }
  }
});

test('interpolation takes the short turn across north and snaps across teleports', () => {
  const pose = new Pose(), root = new Object3D();
  const s = {x:0,y:0,z:0,pitch:0,heading:Math.PI-.01};
  pose.follow(root,s,1,1);
  s.x=1; s.heading=-Math.PI+.01;
  pose.follow(root,s,2,.5);
  expect(root.position.x).toBeCloseTo(.5);
  expect(root.rotation.y).toBeCloseTo(-Math.PI);
  pose.follow(root,s,2,.75);
  expect(root.position.x).toBeCloseTo(.75);
  s.z=500;
  pose.follow(root,s,3,0);
  expect(root.position.z).toBe(500);
  expect(blink(2,.19,-1) && blink(2,.19,1)).toBe(true);
  expect(blink(-1,.19,1) || blink(-1,.61,-1)).toBe(false);
  expect(detail(20,'high',true)).toBe(0);
  expect(detail(20,'high')).toBe(1);
  expect(detail(80,'low')).toBe(2);
});

test('parked and moving vehicles share one batch without sharing lamp or motion switches', async () => {
  const city = {
    quality:'high', add:()=>{}, remove:()=>{}, adopt:()=>{},
  } as unknown as CityView;
  const materials = trafficMaterials(city);
  const batch = new Batch(await asset('hatch-0.glb'),city,materials,0);
  const v = {kind:'car', id:17, steer:.16, colour:1, braking:true, indicator:-1} as Vehicle;
  const matrix = new Matrix4();
  batch.park(matrix,0);
  // Force a second allocation and check it keeps the first, parked instance.
  for (let i=0;i<9;i++) batch.add(v,matrix,1.8,.005,true,.21);
  batch.finish();
  const {motion,switches} = batch.geometry.attributes;
  expect(batch.mesh?.count).toBe(10);
  expect(motion.getW(0)).toBe(-1);
  expect(motion.getX(0)).toBe(0);
  expect(motion.getX(1)).not.toBe(0);
  expect(motion.getY(1)).toBeCloseTo(-.16);
  expect(Array.from(switches.array.slice(0,8))).toEqual([0,0,0,0, 1,1,1,0]);
  batch.add({...v,kind:'cycle'},matrix,1,0,false,.61);
  batch.add({...v,kind:'cab',occupied:true},matrix,0,0,false,.61);
  batch.finish();
  expect(motion.getW(0)).toBeCloseTo(-1.28);
  expect(motion.getW(1)).toBe(0); // the light on the roof is off
  expect(switches.getZ(0)).toBe(0);
  batch.finish();
  expect(batch.mesh?.visible).toBe(false);
  batch.dispose();
  materials.depth.dispose(); materials.body.dispose(); materials.glass.dispose();
});
