// A bad driver in full traffic, in Node: node tools/run.mjs dev/crash/chaos.ts [--minutes 4] [--calm]   What looks wrong round the cab, and how often.
// `--calm` is a cautious one who hits nobody: then every bang is somebody else's doing.
import { NO_INPUT, wrapAngle } from '../../src/contracts';
import { loadSimMap } from '../../src/map';
import { fileSource } from '../../src/map/node';
import { Pilot, TEMPERS } from '../../src/game/pilot';
import { createPeople } from '../../src/sim/people';
import { createTraffic } from '../../src/sim/traffic';
import type { Car } from '../../src/sim/traffic/car';
import { boxGap } from '../../src/sim/traffic/geom';
import { createRng } from '../../src/sim/rng';
import { insideRing } from '../../src/sim/vehicle/collide';
import { createCameraRig } from '../../src/view/camera';
import { createSimWorld } from '../../src/sim/world';

const arg = (k: string, d: number): number => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : Number(process.argv[i + 1]); };
const minutes = arg('minutes', 4), calm = process.argv.includes('--calm'), map = await loadSimMap(fileSource('public/map')), places = ['big-ben', 'trafalgar-square', 'soho-square', 'ritz', 'kings-cross', 'bank'].map((id) => map.places.find((p) => p.id === id)).filter((p) => !!p).filter((p) => !process.argv.includes('--at') || p.id === process.argv[process.argv.indexOf('--at') + 1]);
const count: Record<string, number> = {}, worst: Record<string, [number, string]> = {}, say = (what: string, size: number, where: string): void => { count[what] = (count[what] ?? 0) + 1; if (!worst[what] || size > worst[what][0]) worst[what] = [size, where]; };
let bangs = 0, big = 0, ticks = 0;
for (const [n, p] of places.entries()) {
  const world = createSimWorld({ map, seed: arg('seed', 11) + n, weather: n % 3 === 2 ? 'rain' : 'clear', clock: { month: 6, minutes: 17 * 60 }, cab: p.stop, traffic: createTraffic, people: createPeople }), cab = world.cab, r = createRng(66 + arg('seed', 11) + n), pilot = new Pilot(world, TEMPERS.calm), was = new Map<number, { x: number; y: number; z: number; h: number; v: number; hit: number; still: number }>();
  world.on('collision', (e) => { bangs++; if (e.impulse > 2600) big++; say(`bang ${e.with}`, e.impulse / 2350, `${p.id} ${world.time.toFixed(1)}`); }); const rig = createCameraRig(map), look = { x: 0, y: 0, back: false }; let px = cab.x, pz = cab.z; world.on('collision', (e) => rig.jolt(e.impulse)); world.on('rescued', () => say('rescued, metres', Math.hypot(cab.x - px, cab.z - pz), `${p.id} ${world.time.toFixed(1)}`));
  let steer = 0, left = 0, back = 0, stuck = 0; const goal = (): void => { const to = r.pick(places); pilot.go({ edge: to.stop.edge, t: to.stop.t }, to.stop); }; if (calm) goal();
  for (let i = 0; i < minutes * 3600; i++) {
    ticks++; if (calm) { if (i % 7200 === 7199) goal(); world.step(pilot.drive(1 / 60)); } else {
      if (left-- <= 0) { left = r.int(20, 120); steer = r.chance(0.6) ? 0 : r.range(-0.6, 0.6); } stuck = Math.abs(cab.speed) < 0.5 ? stuck + 1 : 0; if (stuck > 90) { back = 70; stuck = 0; steer = r.range(-1, 1); } back--;
      world.step({ ...NO_INPUT, throttle: Math.abs(cab.speed) < 14 ? 0.9 : 0.2, reverse: back > 0, steer: back > 0 ? steer : steer * 0.5, cruise: false });
    }
    const at = rig.update(cab, 1 / 60, look, 16 / 9); if (map.solidsNear(at.x, at.z, 0.1).some((q) => (q.kind === 'building' || q.kind === 'wall') && q.minY < at.y && q.maxY > at.y && insideRing(q.ring, at.x, at.z))) { say('camera in a wall', 0, `${p.id} ${world.time.toFixed(1)}`); if (process.argv.includes('--trace') && i % 20 === 0) console.log('eye', p.id, world.time.toFixed(1), `cab ${cab.x.toFixed(1)},${cab.z.toFixed(1)} h ${cab.heading.toFixed(2)} v ${cab.speed.toFixed(1)} eye ${at.x.toFixed(1)},${at.z.toFixed(1)} y ${(at.y - cab.y).toFixed(1)}`, map.solidsNear(at.x, at.z, 0.1).map((q) => `${q.kind} ${q.id} ${(q.minY - cab.y).toFixed(1)}..${(q.maxY - cab.y).toFixed(1)} cab in it ${insideRing(q.ring, cab.x, cab.z)}`).join(' ')); }
    for (const q of world.peds) if (Math.abs(q.y - cab.y) < 1.5) { const dx = q.x - cab.x, dz = q.z - cab.z, a = Math.abs(dx * Math.sin(cab.heading) - dz * Math.cos(cab.heading)), b = Math.abs(dx * Math.cos(cab.heading) + dz * Math.sin(cab.heading)); if (a < 2.42 && b < 0.92) say('somebody in the cab', Math.min(2.44 - a, 0.945 - b), `${p.id} ${world.time.toFixed(1)} ${q.anim}`); }
    px = cab.x; pz = cab.z; const cars = world.vehicles as readonly Car[], here = `${p.id} ${world.time.toFixed(1)}`, seen = new Set<number>();
    for (const c of cars) {
      if (Math.hypot(c.x - cab.x, c.z - cab.z) > 50) continue; seen.add(c.id); const o = was.get(c.id), v = c.sliding ? Math.hypot(c.kx, c.kz) : Math.abs(c.speed), name = `${here} ${c.kind} ${c.id} ${c.why}`;
      const g = boxGap(cab.x, cab.z, cab.heading, 2.44, 0.945, c.x, c.z, c.heading, c.hl, c.hw); if (g < -0.15 && Math.abs(c.y - cab.y) < 2) { say('in the cab', -g, name); if (process.argv.includes('--trace') && i % 15 === 0) console.log(name, 'deep', (-g).toFixed(2), 'speeds', v.toFixed(1), cab.speed.toFixed(1), 'reverse', back > 0, 'near', cars.filter((q) => q !== c && Math.hypot(q.x - cab.x, q.z - cab.z) < 9).map((q) => `${q.kind} ${q.why}`).join(', ')); }
      const y = map.ground(c.x, c.z, c.y).y; if (Math.abs(c.y - y) > 0.3) { say('off the ground', Math.abs(c.y - y), name); if (process.argv.includes('--trace') && i % 6 === 0) console.log('ground', name, 'y', c.y.toFixed(2), 'ground', y.toFixed(2), 'lift', c.lift.toFixed(2), 'pitch', c.pitch.toFixed(2), 'lane', c.laneY().toFixed(2), 'terrain', map.terrain(c.x, c.z).toFixed(2), 'lat', c.lat.toFixed(1), 'at', c.x.toFixed(1), c.z.toFixed(1)); }
      if (o) {
        const jump = Math.hypot(c.x - o.x, c.z - o.z) - Math.max(v, o.v) / 60; if (jump > 0.12 && !c.hop) say(c.two ? 'jumps, on two wheels' : 'jumps', jump, name); if (Math.abs(c.y - o.y) > 0.08) { say('jumps up or down', Math.abs(c.y - o.y), name); console.log('updown', name, o.y.toFixed(2), c.y.toFixed(2), 'lift', c.lift.toFixed(2), 'lat', c.lat.toFixed(1), 'ground', y.toFixed(2)); }
        const turn = Math.abs(wrapAngle(c.heading - o.h)) * 60; if (turn > 4) say('snaps round', turn, name); if (o.v - v > 3 && c.why !== 'hit') say('stops dead', o.v - v, name);
        o.hit = c.why === 'hit' ? o.hit + 1 : 0; if (o.hit === 600) say('sits there for ten seconds', 0, name); o.still = v < 0.1 && c.why !== 'red' && c.why !== 'halt' ? o.still + 1 : 0; if (o.still === 3600) say('has not moved for a minute', 0, name);
        Object.assign(o, { x: c.x, y: c.y, z: c.z, h: c.heading, v });
      } else was.set(c.id, { x: c.x, y: c.y, z: c.z, h: c.heading, v, hit: 0, still: 0 });
      if (c.shock > 0 || c.sliding) for (const q of cars) if (q !== c && Math.abs(q.x - c.x) < 12 && Math.abs(q.z - c.z) < 12 && Math.abs(q.y - c.y) < 2) { const d = boxGap(c.x, c.z, c.heading, c.hl, c.hw, q.x, q.z, q.heading, q.hl, q.hw); if (d < -0.15) say(q.two || c.two ? 'rider in a car after a knock' : 'cars in each other after a knock', -d, `${name} + ${q.kind} ${q.id} ${q.why}`); }
    }
    for (const id of was.keys()) if (!seen.has(id)) { const o = was.get(id)!; if (Math.hypot(o.x - cab.x, o.z - cab.z) < 42 && !cars.some((c) => c.id === id)) say('vanishes within 42 m', 0, `${here} ${id} v ${o.v.toFixed(1)} still ${o.still} off ${Math.hypot(o.x - cab.x, o.z - cab.z).toFixed(0)}`); was.delete(id); }
  }
}
console.log(`${(ticks / 3600).toFixed(0)} minutes, ${bangs} bangs, ${big} of them crashes`); for (const k of Object.keys(count).sort()) console.log(k.padEnd(36), String(count[k]).padStart(7), ' worst', worst[k][0].toFixed(2), worst[k][1]);
