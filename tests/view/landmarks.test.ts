import { readFileSync } from 'node:fs';
import { Group } from 'three';
import { expect, test, vi } from 'vitest';
import { loadTile } from '../../src/map';
import { fileSource } from '../../src/map/node';
import { Landmarks, landmarkFiles, sites } from '../../src/view/city/landmarks';
import { landmarkProps, landmarkTrees, landmarkWalls } from '../../src/view/city/walls/landmark';
import { findRuns } from '../../src/view/city/walls/runs';

test('each replacement belongs to its tile, and only one site removes it', async () => {
  const ids = new Set<number>(), files = fileSource();
  for (const site of sites) {
    const base = 'public/models/landmarks/' + site.id;
    expect(JSON.parse(readFileSync(base + '.json', 'utf8')).id).toBe(site.id);
    expect(readFileSync(base + '.glb', { encoding: 'latin1' }).slice(0, 4)).toBe('glTF');
    for (const [key, buildings] of Object.entries(site.tiles)) {
      const [i, j] = key.split('_').map(Number);
      const tile = await loadTile(files, i, j);
      for (const id of buildings) {
        expect(ids.has(id), site.id + ' duplicates ' + id).toBe(false);
        expect(tile.buildings.some(b => b.id === id), site.id + ' at ' + key + ', ' + id).toBe(true);
        ids.add(id);
      }
    }
  }
});

test('Palace Theatre replaces the block only after both files load, changes levels, and unloads', async () => {
  const parent = new Group(), street = new Landmarks(parent, '');
  const t = { i: -1, j: -4, state: 'loading', flat: false };
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.stubGlobal('fetch', async (url: string) => new Response(readFileSync('public/' + url)));
  try {
    expect(await street.prepare(t)).toContain(149173471);
    const theatre = parent.getObjectByName('palace-theatre')!;
    expect(theatre.visible).toBe(false);
    expect(street.active('palace-theatre')).toBe(false);
    t.state = 'ready';
    expect(street.active('palace-theatre')).toBe(true);
    t.flat = true;
    expect(street.active('palace-theatre')).toBe(false);
    t.flat = false;
    for (const [x, index] of [[-95, 0], [1, 1], [180, 2]]) {
      street.show('main', x, -1010, 12);
      expect(theatre.visible).toBe(true);
      expect(theatre.children.filter(l => l.visible).map(l => l.name)).toEqual(['lod' + index]);
    }
    street.drop(t);
    expect(street.active('palace-theatre')).toBe(false);
    expect(parent.children).toHaveLength(0);
    vi.stubGlobal('fetch', async () => new Response(null, { status: 404 }));
    expect(await street.prepare(t)).not.toContain(149173471);
    expect(street.active('palace-theatre')).toBe(false);
    expect(warn).toHaveBeenCalled();
    street.drop(t);
  } finally {
    warn.mockRestore();
    vi.unstubAllGlobals();
  }
});

test('the great clock belongs to no tile, comes by distance, shows its carving from the bridge and stops when the story says so', async () => {
  const parent = new Group(), street = new Landmarks(parent, '', { grand: 340, landmark: 340 }), shown = (o: { children: { visible: boolean; name: string }[] }): string[] => o.children.filter(l => l.visible).map(l => l.name);
  vi.stubGlobal('fetch', async (url: string) => new Response(readFileSync('public/' + url)));
  try {
    expect(landmarkFiles(new Set(['2_1']))).toContain('models/landmarks/elizabeth-tower.glb'); expect(landmarkFiles(new Set(['-9_-9'])).join()).not.toContain('elizabeth-tower');
    street.show('main', 1400, 343, 15); expect(parent.children).toHaveLength(0);
    expect(street.lacking(560, 343)).toBe(1); await vi.waitFor(() => expect(parent.children).toHaveLength(1)); expect(street.lacking(560, 343)).toBe(0);
    const tower = parent.getObjectByName('elizabeth-tower')!, hand = tower.getObjectByName('minute-e')!;
    street.show('main', 560, 343, 15); expect(shown(tower)).toEqual(['lod0']); street.show('sun2', 560, 343, 15); expect(shown(tower)).toEqual(['lod2']); street.show('main', 900, 343, 15); expect(shown(tower)).toEqual(['lod2']);
    const full = hand.quaternion.clone(); street.show('main', 560, 343, 15.5); expect(hand.quaternion.angleTo(full)).toBeCloseTo(Math.PI, 2); street.clock.stopped = 15 * 60; street.show('main', 560, 343, 15.5); expect(hand.quaternion.angleTo(full)).toBeCloseTo(0, 2);
    street.show('main', 1500, 343, 15); expect(tower.visible).toBe(false);
  } finally { vi.unstubAllGlobals(); }
});

test('what stands behind the first camera on the bridge is not waited for, and everything is from anywhere else', async () => {
  const street = new Landmarks(new Group(), '', { grand: 340, landmark: 340 }), t = { i: 2, j: 0, state: 'ready', flat: false }, at = { x: 572, z: 334.7 };
  vi.stubGlobal('fetch', async (url: string) => new Response(readFileSync('public/' + url)));
  try {
    await street.prepare(t); await Promise.resolve(); const near = (id: string): unknown => (street as unknown as { entries: Map<string, { model: { near: unknown } | null }> }).entries.get(id)?.model?.near, count = (o: { x: number; z: number; look: number } | null, id = 'county-hall'): boolean => { street.first = o; const m = (street as unknown as { entries: Map<string, { model: never }> }).entries.get(id)!.model; return (street as unknown as { behind(m: never, x: number, z: number): boolean }).behind(m, at.x, at.z); };
    expect(near('county-hall')).toBeDefined(); expect(count({ ...at, look: (271.3 * Math.PI) / 180 })).toBe(true); expect(count({ ...at, look: (91.3 * Math.PI) / 180 })).toBe(false); expect(count(null)).toBe(false); expect(count({ x: 300, z: 340, look: (271.3 * Math.PI) / 180 })).toBe(false);
  } finally { vi.unstubAllGlobals(); }
});

test('the Eye turns once per half hour at all levels and stays up across its tile boundary', async () => {
  const parent = new Group(), street = new Landmarks(parent, '');
  const north = { i: 2, j: -1, state: 'ready', flat: false }, south = { ...north, j: 0 };
  vi.stubGlobal('fetch', async (url: string) => new Response(readFileSync('public/' + url)));
  try {
    const [ids] = await Promise.all([street.prepare(north), street.prepare(south)]);
    const tile = await loadTile(fileSource(), north.i, north.j);
    const paved: number[] = [];
    landmarkWalls(findRuns(tile.ground), tile.buildings.filter(b => ids.includes(b.id)), b => paved.push(b.id));
    expect(paved).toEqual([151793298]);
    street.drop(south);
    const eye = parent.getObjectByName('london-eye')!;
    expect(street.active('london-eye')).toBe(true);
    for (const [i, d] of [35, 205, 350].entries()) {
      const wheel = eye.getObjectByName(i ? 'wheel-' + i : 'wheel')!;
      const rest = wheel.quaternion.clone();
      street.show('main', eye.position.x + d, eye.position.z, 12.125);
      expect(eye.getObjectByName('lod' + i)!.visible).toBe(true);
      expect(rest.angleTo(wheel.quaternion)).toBeCloseTo(Math.PI / 2);
      street.show('main', eye.position.x + d, eye.position.z, 12.5);
      expect(rest.angleTo(wheel.quaternion)).toBeCloseTo(0);
    }
    street.drop(north);
    expect(parent.children).toHaveLength(0);
  } finally {
    vi.unstubAllGlobals();
  }
});

test('Admiralty Arch takes over its curved walls and restores paving on the former works site', async () => {
  const tile = await loadTile(fileSource(), -1, -2);
  const ids = sites.find(s => s.id === 'admiralty-arch')!.tiles['-1_-2'];
  const walls = findRuns(tile.ground), all = walls.runs.slice(), paved: number[] = [];
  const corner = (x: number, z: number) => all.find(r => Math.hypot(r.x[0] - x, r.z[0] - z) < .2)!;
  const wing = corner(-58.1, -310.8), garden = corner(-59, -342.6);
  expect(wing).toBeDefined();
  landmarkWalls(walls, [], b => paved.push(b.id));
  expect(walls.runs).toHaveLength(all.length);
  expect(paved).toEqual([]);
  landmarkWalls(walls, tile.buildings.filter(b => ids.includes(b.id)), b => paved.push(b.id));
  expect(walls.runs).not.toContain(wing);
  expect(walls.runs).toContain(garden);
  expect(paved).toEqual([992157132]);
});

test('the Coliseum globe turns about its vertical spindle and the measured theatre remains', async () => {
  const parent = new Group(), street = new Landmarks(parent, '');
  const t = { i: 0, j: -3, state: 'ready', flat: false };
  const { U } = await import('../../src/view/core/shared');
  const time = U.uTime.value;
  vi.stubGlobal('fetch', async (url: string) => new Response(readFileSync('public/' + url)));
  try {
    const replaced = await street.prepare(t);
    expect(replaced).toContain(151297139);
    expect(replaced).not.toContain(375924830);
    const tower = parent.getObjectByName('london-coliseum')!;
    for (const [level, x] of [[0, 90], [1, 220], [2, 350]]) {
      U.uTime.value = 0;
      street.show('main', x, -650, 12);
      const tier = tower.getObjectByName('lod' + level)!;
      expect(tier.visible).toBe(true);
      const globe = tier.getObjectByName(level === 0 ? 'coliseum' : 'coliseum-' + level)!;
      const start = globe.matrixWorld.clone();
      U.uTime.value = 15;
      street.show('main', x, -650, 12);
      expect(globe.matrixWorld.elements.slice(12, 15)).toEqual(start.elements.slice(12, 15));
      expect(globe.matrixWorld.elements[5]).toBeCloseTo(1);
      expect(globe.matrixWorld.elements[0]).toBeCloseTo(start.elements[8]);
    }
  } finally {
    street.drop(t);
    U.uTime.value = time;
    vi.unstubAllGlobals();
  }
});

test('no plane trees grow on the steps of the Royal Exchange', async () => {
  const tile = await loadTile(fileSource(), 10, -5), exchange = sites.find(s => s.id === 'royal-exchange')!;
  const steps = (t: { x: number; z: number }) => Math.hypot(t.x - 2777, t.z + 1135) < 12;
  expect(landmarkTrees(tile.trees, exchange.tiles['10_-5']).some(steps)).toBe(false);
  expect(landmarkTrees(tile.trees, [])).toBe(tile.trees);
});

test('the Victoria Memorial takes over the four lion groups and both pool walls, leaving the roadside railings', async () => {
  const palace = sites.find(s => s.id === 'buckingham-palace')!;
  for (const j of [0, 1]) {
    const tile = await loadTile(fileSource(), -4, j);
    const displaced = tile.buildings.filter(b => palace.tiles['-4_' + j].includes(b.id));
    expect(landmarkProps(tile.props, [])).toBe(tile.props);
    const props = landmarkProps(tile.props, displaced);
    const removed = tile.props.filter(p => !props.includes(p));
    expect(removed.filter(p => p.kind === 'statue')).toHaveLength(2);
    expect(removed.filter(p => p.kind === 'railing')).toHaveLength(j === 0 ? 3 : 16);
    expect(removed.every(p => p.kind !== 'railing' || Math.hypot(p.x + 842.9, p.z - 260.8) > 55)).toBe(true);
    const walls = findRuns(tile.ground), before = walls.runs.slice();
    landmarkWalls(walls, displaced, () => {});
    const pools = before.filter(r => !walls.runs.includes(r));
    expect(pools.length).toBeGreaterThan(10);
    expect(pools.every(r => r.x.every((x, i) => Math.hypot(x + 842.9, r.z[i] - 260.8) < 27))).toBe(true);
  }
});

test('a street names the landmarks it cannot be built without', () => {
  expect(landmarkFiles(new Set(['7_-5']))).toEqual(expect.arrayContaining(['models/landmarks/st-pauls.json', 'models/landmarks/st-pauls.glb'])); expect(landmarkFiles(new Set(['99_99']))).toEqual([]);
});
