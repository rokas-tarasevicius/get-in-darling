import { readFileSync } from 'node:fs';
import { type BufferGeometry, Mesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { expect, test, vi } from 'vitest';
// @ts-expect-error plain JavaScript, as the release runs it
import { seatFiles } from '../../../tools/assets/people/seat-files.mjs';
import { cabKit, type CabState } from '../../contracts';
import type { CityView, FrameInput } from '../contracts';
import { cast, streetBodies } from '../people/cast';
import { seatedLook } from '../people/seated-look';
import { seatOrder, seatedPassengers } from '../people/seats';
import { Passengers, SeatAtlas } from './passengers';
import { disposeModel } from './vehicles';

test('street walkers and the two seat views swap ownership on the same tick', () => {
  const people = ['reet'];
  expect(seatedPassengers()).toEqual([]);
  expect(seatedPassengers({ phase: 'waiting', people, peds: [42] })).toEqual([]);
  expect(seatedPassengers({ phase: 'boarding', people, peds: [42] })).toEqual([]);
  expect(seatedPassengers({ phase: 'boarding', people, peds: [] })).toEqual(people);
  // A different pedestrian might already have got out at a stop.
  expect(seatedPassengers({ phase: 'riding', people, peds: [54] })).toEqual(people);
  expect(seatedPassengers({ phase: 'leaving', people, peds: [56] })).toEqual([]);
  expect(seatOrder(['glenda', 'beryl', 'barrie'])).toEqual(['beryl', 'barrie', 'glenda']);
  expect(seatOrder(['edie', 'paul', 'pat'])).toEqual(['edie', 'paul']);
  expect(() => seatOrder(Array(6).fill('reet'))).toThrow(RangeError);
});

test('every cast member, street body and seasonal change has a fitted pose', async () => {
  const bytes = readFileSync('public/models/people/seats.glb');
  const model = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(Uint8Array.from(bytes).buffer, '');
  const mesh = model.scene.children[0] as Mesh;
  const atlas = new SeatAtlas(model.scene), ranges = mesh.userData.ranges as Record<string, [number, number, number, number]>;
  const keys = new Set(['driver', ...streetBodies.map((b) => 'extra-' + b)]);
  for (const id of Object.keys(cast)) {
    for (const month of [1, 5, 11, 12]) keys.add(seatedLook(id, month, 720));
  }
  for (const scarf of ['grey', 'corgi', 'rainbow', 'heart', undefined]) {
    keys.add(seatedLook('laurie', 12, 30, scarf, []));
    keys.add(seatedLook('laurie', 12, 720, scarf, ['rabbit-ears']));
  }
  for (const prop of [
    'lamp',
    'door',
    'horse',
    'foil-blanket',
    'dinosaur',
    'corpse-flower',
    'covered-flower',
    'bearskin',
    'coffin',
    'snowman',
    'cardboard-cab',
    'grey-kilt',
    'budgie',
    'coat',
  ])
    keys.add('bag-' + prop);
  expect([...atlas.names].sort()).toEqual([...keys].sort());
  const index = mesh.geometry.index!;
  for (const [name, [start, count, first, length]] of Object.entries(ranges)) {
    const end = start + count;
    expect(length, name).toBeGreaterThan(0);
    expect(end, name).toBeLessThanOrEqual(mesh.geometry.attributes.position.count);
    expect(
      index.array.subarray(first, first + length).every((i) => i >= start && i < end),
      name
    ).toBe(true);
  }
  atlas.dispose();
});

test('changing cameras keeps seated geometry, the roof clears on drop and shoes stay inside', async () => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const load = async (file: string) =>
    (await loader.parseAsync(Uint8Array.from(readFileSync('public/models/' + file + '.glb')).buffer, '')).scene;
  const cab = await load('vehicles/cab-0');
  const people = await load('people/seats'), atlas = new SeatAtlas(people);
  const passengers = new Passengers(
    { adopt: (m: unknown) => m } as unknown as CityView,
    atlas,
    (name) => cab.getObjectByName(name)!
  );
  const seats = passengers.root.getObjectByName('Seats') as Mesh;
  const roof = passengers.root.getObjectByName('Roof mattress')!;
  const car = { gLat: 0, gLong: 0, brake: 0 } as CabState;
  const f = { clock: { month: 2, minutes: 720 }, time: 12, dt: 1 / 60 } as FrameInput;
  passengers.update([], false, car, f);
  const driver = seats.geometry.drawRange.count;
  expect(driver).toBe(people.children[0].userData.ranges.driver[3]);
  passengers.update([], true, car, f);
  expect(seats.visible).toBe(false);
  const ids = ['nicola', 'shaz', 'pat', 'bex', 'street-41'];
  cabKit(car).props = ['mattress', 'lamp'];
  passengers.update(ids, false, car, f);
  expect(roof.visible && seats.visible).toBe(true);
  expect(passengers.root.children).toHaveLength(2);
  const filled = seats.geometry;
  const count = filled.drawRange.count;
  expect(count).toBeGreaterThan(driver);
  filled.computeBoundingBox();
  expect(filled.boundingBox!.min.y).toBeGreaterThan(0.377);
  expect(filled.boundingBox!.max.y).toBeLessThan(1.742);
  expect(filled.boundingBox!.max.x).toBeLessThan(0.746);
  expect(filled.boundingBox!.min.x).toBeGreaterThan(-0.746);
  passengers.update([...ids], true, car, f);
  expect(seats.geometry).toBe(filled);
  expect(filled.drawRange).toEqual({ start: driver, count: count - driver });
  f.clock.month = 11;
  passengers.update(ids, false, car, f);
  expect(seats.geometry).not.toBe(filled);
  cabKit(car).props = [];
  passengers.update([], false, car, f);
  expect(roof.visible).toBe(false);
  expect(seats.geometry.drawRange).toEqual({ start: 0, count: driver });
  passengers.dispose();
  disposeModel(cab);
});

test('the files of single figures hold what the big one holds, and somebody late turns up when his has come', async () => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), open = async (b: Uint8Array) => (await loader.parseAsync(Uint8Array.from(b).buffer, '')).scene;
  const file = readFileSync('public/models/people/seats.glb'), files = (await seatFiles(file)) as Map<string, Uint8Array>, whole = (await open(file)).children[0] as Mesh, ranges = whole.userData.ranges as Record<string, [number, number, number, number]>, { position, color } = whole.geometry.attributes;
  expect([...files.keys()].sort()).toEqual(Object.keys(ranges).sort());
  // The corners of every triangle, whichever of the three comes first.
  const faces = (g: BufferGeometry, from: number, n: number, start: number) => { const p = g.index!.array, out: string[] = []; for (let i = from; i < from + n; i += 3) { const t = [p[i]! - start, p[i + 1]! - start, p[i + 2]! - start], k = t.indexOf(Math.min(...t)); out.push([t[k], t[(k + 1) % 3], t[(k + 2) % 3]].join()); } return out; };
  for (const name of ['driver', 'iggy', 'extra-f15', 'bag-lamp', 'baby', 'laurie-corgi']) {
    const [start, count, first, length] = ranges[name]!, { geometry: g } = (await open(files.get(name)!)).children[0] as Mesh; expect(g.attributes.position.count, name).toBe(count);
    expect([...g.attributes.position.array], name).toEqual([...position.array.subarray(start * 3, (start + count) * 3)]); expect([...g.attributes.color.array], name).toEqual([...color.array.subarray(start * 4, (start + count) * 4)]); expect(faces(g, 0, length, 0), name).toEqual(faces(whole.geometry, first, length, start));
  }
  const load = vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async (url) => ({ scene: await open(files.get(/seats\/(.+)\.glb$/.exec(url)![1]!)!) }) as never); vi.stubGlobal('document', { baseURI: 'http://localhost/' });
  const cab = await open(readFileSync('public/models/vehicles/cab-0.glb')), atlas = new SeatAtlas(await open(files.get('driver')!)), passengers = new Passengers({ adopt: (m: unknown) => m } as unknown as CityView, atlas, (name) => cab.getObjectByName(name)!), seats = passengers.root.getObjectByName('Seats') as Mesh;
  const car = { gLat: 0, gLong: 0, brake: 0 } as CabState, f = { clock: { month: 2, minutes: 720 }, time: 12, dt: 1 / 60 } as FrameInput, look = () => { passengers.update(['iggy'], false, car, f); return seats.geometry.drawRange.count; };
  const alone = look(); expect(alone).toBe(ranges.driver![3]); await vi.waitFor(() => expect(atlas.news).toBe(1)); expect(look()).toBe(alone + ranges.iggy![3]); look(); expect(load).toHaveBeenCalledTimes(1); passengers.dispose(); load.mockRestore(); vi.unstubAllGlobals();
});
