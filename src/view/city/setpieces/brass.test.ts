import { InstancedMesh, Scene, ShaderMaterial } from 'three';
import { expect, it } from 'vitest';
import { gridMap } from '../../../../tests/fixtures/gridMap';
import { cabKit, NO_INPUT } from '../../../contracts';
import { createSimWorld } from '../../../sim/world';
import type { CityView } from '../../contracts';
import { FRAG_CITY } from '../../core/glsl-city';
import type { CityTiles } from '../tiles';
import { Brass } from './brass';
import { RoadCut } from './cuts';

it('tosses just the nearby umbrella, then returns it and clears the flock, snow and glass ripple', () => {
  const scene = new Scene(), roadCut = new RoadCut();
  const city: Pick<CityView, 'add'|'adopt'> = { add: o => scene.add(o), adopt: m => m };
  const tiles: Pick<CityTiles, 'roadCut'|'nearbyTrees'> = {
    roadCut, nearbyTrees: () => [{x:3,y:9,z:-50,height:8}],
  };
  const glass = new ShaderMaterial({fragmentShader:FRAG_CITY});
  roadCut.glass(glass);
  expect(glass.fragmentShader).toContain('uBrass.w');
  const w = createSimWorld({map:gridMap(), weather:'snow', cab:{x:0,z:-50,heading:Math.PI/2}});
  for (const x of [4,45]) w.spawnPed({x,z:-56,heading:0,anim:'umbrella'});
  cabKit(w.cab).fittings = {brassHorn:true};
  w.step({...NO_INPUT,brassHorn:true});
  const brass = new Brass(city as CityView);
  const advance = (ticks:number) => {
    for (let i=0;i<ticks;i++) w.step(NO_INPUT);
    brass.update(w,tiles as CityTiles);
  };
  advance(36);
  const flock = scene.children[0], snow = flock.children.find(o=>o instanceof InstancedMesh)!;
  expect(snow.count).toBeGreaterThan(0);
  expect(flock.children[0].position.y).toBeGreaterThan(w.cab.y+1);
  expect(glass.uniforms.uBrass.value.w).toBeCloseTo(.6);
  expect(brass.people(w).peds.map(p=>p.anim)).toEqual(['hail','umbrella']);
  expect(w.peds[0].anim).toBe('umbrella');
  advance(84);
  expect(brass.people(w).peds).toEqual(w.peds);
  expect(scene.children).toHaveLength(1);
  expect(snow.count).toBe(0);
  expect(glass.uniforms.uBrass.value.w).toBeLessThan(0);
  advance(120);
  expect(scene.children).toHaveLength(0);
  glass.dispose();
  roadCut.tracks.dispose();
});
