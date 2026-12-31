import { Frustum, Matrix4, PerspectiveCamera } from 'three';
import { expect, test, vi } from 'vitest';
import type { SimMap } from '../../contracts';
import { parkedFleet } from '../../contracts/parking';
import type { CityView } from '../contracts';
import type { Batch } from './batch';
import type { Contacts } from '../cab/contact';
import { Parked } from './parked';

test('a parking space keeps the tile height and facing, is counted once and belongs to one view', () => {
  const camera = new PerspectiveCamera(60,1,.1,200);
  camera.position.set(0,1.32,0);
  camera.updateMatrixWorld();
  const renderer = {}, view = new Parked({renderer,camera,quality:'high'} as unknown as CityView);
  const receive = parkedFleet.get(renderer)!;
  const p = {x:1,y:.04,z:-7,heading:Math.PI/2,variant:0};
  expect(parkedFleet.get({})).toBeUndefined();
  expect(receive({...p,kind:'lamp'})).toBe(false);
  for (let i=0;i<2;i++) expect(receive({...p,kind:'parked-car'})).toBe(true);
  receive({...p,kind:'parked-van',z:7});
  const map = {ground:()=>({nx:0,ny:1,nz:0})} as unknown as SimMap;
  const park = vi.fn((m:Matrix4)=>m.clone());
  const batch = {park} as unknown as Batch, add = vi.fn();
  const frustum = new Frustum().setFromProjectionMatrix(
    new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  view.draw(map,frustum,120,new Map([['hatch0',batch],['van0',batch]]),{add} as unknown as Contacts);
  expect(park).toHaveBeenCalledTimes(1);
  expect(add).toHaveBeenCalledTimes(1);
  const m = park.mock.results[0].value as Matrix4;
  expect(m.elements.slice(12,15)).toEqual([1,.04,-7]);
  expect(m.elements[8]).toBeCloseTo(-1);
  view.draw(map,frustum,120,new Map([['hatch0',batch]]),{add} as unknown as Contacts,
    [{...p,id:'reserved',kind:'standing',edge:0,width:2,depth:5,offset:0,label:''}]);
  expect(park).toHaveBeenCalledTimes(1);
  view.draw(map,frustum,120,new Map([['hatch0',batch]]),{add} as unknown as Contacts,
    [{...p,x:5,id:'wide',kind:'bay',edge:0,width:2,depth:5,radius:6,offset:0,label:''}]);
  expect(park).toHaveBeenCalledTimes(1);
  view.dispose();
  expect(parkedFleet.has(renderer)).toBe(false);
});

test('a parked car that is driven into rocks on its springs and comes to rest, and the one next to it does not', () => {
  const camera = new PerspectiveCamera(60,1,.1,200), renderer = {}, view = new Parked({renderer,camera,quality:'high'} as unknown as CityView);
  camera.updateMatrixWorld();
  const receive = parkedFleet.get(renderer)!;
  for (const x of [0,3]) receive({x,y:0,z:-9,heading:0,variant:0,kind:'parked-car'});
  const map = {ground:()=>({nx:0,ny:1,nz:0})} as unknown as SimMap, frustum = new Frustum().setFromProjectionMatrix(camera.projectionMatrix);
  const draw = () => {
    const lean: number[] = [], batch = {park:(m:Matrix4)=>{ lean[m.elements[12]] = Math.abs(m.elements[1])+Math.abs(m.elements[9]); }} as unknown as Batch;
    view.draw(map,frustum,120,new Map([['hatch0',batch]]),{add(){}} as unknown as Contacts,undefined,undefined,1/60);
    return lean;
  };
  view.hit(-.9,-9,-3,-9,25000);
  let most = 0; for (let i=0;i<30;i++) { const l = draw(); most = Math.max(most,l[0]); expect(l[3]).toBe(0); }
  expect(most).toBeGreaterThan(.03); expect(most).toBeLessThan(.2);
  for (let i=0;i<180;i++) draw(); expect(draw()[0]).toBe(0);
  view.dispose();
});
