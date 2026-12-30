/** node tools/run.mjs dev/drive/feel.ts
 * Seconds, metres, degrees. All timings count simulation ticks. */
import { cabKit } from '../../src/contracts';
import { createRng } from '../../src/sim/rng';
import { CAB } from '../../src/sim/vehicle/spec';
import { ACCELERATE, BRAKE, rampKey, turnWheel } from '../../src/ui/input/shaping';
import { airfield } from '../../tests/fixtures/airfield';
import { DEG, MPH, outerFront, testDrive, turnCounter } from '../../tests/fixtures/proving';

const surfaces = ['dry', 'wet', 'leaves', 'ice', 'snow'] as const;
type Road = typeof surfaces[number];
const rounded = (n: number) => Number(n.toFixed(2));
function run(road: Road, x = 0, z = 0, lane = 0, width?: number, heading = 0) {
  const d = testDrive({
    clock: { month: road === 'leaves' ? 11 : road === 'snow' ? 12 : 1, day: 31, minutes: 1439, rate: 0 },
    weather: road === 'snow' ? 'snow' : road === 'dry' ? 'clear' : 'rain',
    map: airfield({ road: width }), assists: { lane }, cab: { x, z, heading },
  });
  if (road === 'ice') d.world.weather.ice = 1;
  return d;
}
function stop(road: Road, mph: number, key = false) {
  let total = 0;
  for (let i = 0; i < 12; i++) {
    const d = run(road, i * 3, i * 19);
    d.reach(mph * MPH);
    const z = d.s.z;
    let b = 0;
    d.until(() => d.s.speed < 0.05, () => ({ brake: key ? b = rampKey(b, true, 1 / 60, BRAKE) : 1 }));
    total += z - d.s.z;
  }
  return rounded(total / 12);
}
function corner(road: Road) {
  const d = run(road), yaw: number[] = [];
  d.reach(30 * MPH);
  let roll = 0, settle = 0;
  d.run(1.2, { steer: 0.6, throttle: 0.15 }, () => {
    yaw.push(d.s.yawRate); roll = Math.max(roll, Math.abs(d.s.roll * DEG));
  });
  d.run(3, { throttle: 0.15 }, t => {
    if (Math.abs(d.s.yawRate) > 0.05 || Math.abs(d.s.roll) * DEG > 0.5) settle = t;
  });
  return { turnIn: rounded((1 + yaw.findIndex(y => y >= 0.9 * yaw[59])) / 60), roll: rounded(roll), settle: rounded(settle + 1 / 60) };
}
function circle(road: Road) {
  const d = run(road), angle = turnCounter(d.s), track: [number, number][] = [];
  d.world.assists.steering = 0; // keep turning past 180 degrees
  const body: [number, number][] = [];
  let wide = 0, half = 0, walls = 0;
  d.run(9, { savoy: true, steer: 1 }, t => {
    if (angle() < Math.PI) return;
    if (!half) half = t;
    const tyre = outerFront(d.s, 1);
    for (const p of track) wide = Math.max(wide, Math.hypot(p[0] - tyre[0], p[1] - tyre[1]));
    track.push(tyre);
    const c = d.s, sh = Math.sin(c.heading), ch = Math.cos(c.heading);
    const x = c.x + sh * CAB.length / 2 - ch * CAB.width / 2;
    const z = c.z - ch * CAB.length / 2 - sh * CAB.width / 2;
    for (const p of body) walls = Math.max(walls, Math.hypot(x - p[0], z - p[1]));
    body.push([x, z]);
  });
  return { circle: rounded(wide), walls: rounded(walls), half: rounded(half) };
}
// A repeatable keyboard proxy, with no access to the steering angle or the physics of the tyres.
// Check the lane every quarter second and tap for 67 to 150 ms. Count at most one clip per approach.
function keys(road: Road, lane: number) {
  const rand = createRng(2101), width = 6.4, centre = -width / 4;
  let clips = 0, metres = 0, close = 0;
  for (let i = 0; i < 100; i++) {
    const d = run(road, centre + rand.range(-0.4, 0.4), 0, lane, width, rand.range(-0.1, 0.1));
    let tap = 0, tick = 0, left = 0, wheel = 0, pedal = 0, clip = false;
    let nearest = Infinity;
    d.run(8, (_, s) => {
      if (tick++ % 15 === 0) {
        const ahead = s.x - centre + 6 * Math.sin(s.heading);
        tap = Math.abs(ahead) < 0.16 ? 0 : -Math.sign(ahead);
        left = rand.int(4, 9);
      }
      wheel = turnWheel(wheel, left-- > 0 ? tap : 0, s.speed, 1 / 60);
      pedal = rampKey(pedal, s.speed < 20 * MPH, 1 / 60, ACCELERATE);
      return { steer: wheel, throttle: pedal };
    }, () => {
      const s = d.s;
      const edge = Math.abs(s.x) + Math.abs(Math.sin(s.heading)) * Math.max(CAB.front, -CAB.rear)
        + Math.abs(Math.cos(s.heading)) * (CAB.track + CAB.tyreWidth) / 2;
      nearest = Math.min(nearest, width / 2 - edge);
      clip ||= edge >= width / 2;
    });
    if (clip) clips++;
    if (nearest < 0.25) close++;
    metres -= d.s.z;
  }
  return { clips, close, km: rounded(metres / 1000) };
}
console.table(surfaces.map(road => ({
  road, to20: rounded(run(road).reach(20 * MPH)), stop20: stop(road, 20), key20: stop(road, 20, true),
  stop30: stop(road, 30), ...corner(road), ...circle(road),
})));
const top = run('dry'), to60 = rounded(top.reach(60 * MPH));
top.run(35, { throttle: 1 });
console.log({ to60, topMph: rounded(top.s.speed / MPH) });
const d = run('dry');
d.reach(9);
cabKit(d.s).fittings = { jump: true };
let air = 0, height = 0, wheels = 0, pitch = 0;
d.world.on('airborne', e => air = e.seconds);
d.run(3, { jump: true }, () => {
  const c = d.s;
  height = Math.max(height, c.y); pitch = Math.max(pitch, c.pitch * DEG);
  wheels = Math.max(wheels, Math.min(...c.susp.map((s, i) => c.y + s + c.pitch * (i < 2 ? CAB.front : CAB.rear) - c.roll * (i % 2 ? 1 : -1) * CAB.track / 2)));
});
console.log({ air: rounded(air), height: rounded(height), wheels: rounded(wheels), pitch: rounded(pitch) });
for (const r of ['dry', 'snow'] as const) console.log(r, { keys: keys(r, 0), assisted: keys(r, 1) });
