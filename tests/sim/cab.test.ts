import { describe, expect, it } from 'vitest';
import { NO_INPUT, wrapAngle, type SimEvents, type WeatherPreset } from '../../src/contracts';
import { createRng } from '../../src/sim/rng';
import { createSimWorld } from '../../src/sim/world';
import { airfield } from '../fixtures/airfield';
import { gridMap } from '../fixtures/gridMap';
import { DEG, MPH, outerFront, testDrive, turnCounter } from '../fixtures/proving';

const between = (v: number, lo: number, hi: number): void => { expect(v).toBeGreaterThan(lo); expect(v).toBeLessThan(hi); };
const stop = (weather: WeatherPreset, mph: number, tuning = {}): number => { const d = testDrive({ weather, tuning }); d.reach(mph * MPH); const z = d.s.z; d.until(() => d.s.speed < 0.05, { brake: 1 }); return z - d.s.z; };
const circle = (weather: WeatherPreset, savoy: boolean, dir: 1 | -1): { circle: number; half: number } => {
  const d = testDrive({ weather, assists: { steering: savoy ? 0 : 0.7 } }), turned = turnCounter(d.s), pts: [number, number][] = []; let half = 0;
  d.run(savoy ? 9 : 15, savoy ? { savoy: true, steer: dir } : (_t, s) => ({ steer: dir, throttle: s.speed < 2.5 ? 0.25 : 0 }), (t) => { const a = turned() * dir; if (!half && a > Math.PI) half = t; if (a > Math.PI) pts.push(outerFront(d.s, dir)); });
  let wide = 0; for (const p of pts) for (let k = 0; k < pts.length; k += 4) wide = Math.max(wide, Math.hypot(p[0] - pts[k][0], p[1] - pts[k][1]));
  return { circle: wide, half };
};

describe('the cab in a straight line', () => {
  it('pulls hard from rest and runs out of puff in the eighties', () => { const d = testDrive(); between(d.reach(30 * MPH), 2.3, 2.9); between(d.reach(60 * MPH) + 2.6, 7.6, 9.4); d.run(30, { throttle: 1 }); between(d.s.speed / MPH, 80, 90); });
  it('stops like a heavy cab with good brakes, and the weather decides how good', () => { between(stop('cloudy', 30), 9.5, 12); between(stop('cloudy', 60), 37, 46); between(stop('rain', 30), 12.5, 15.5); between(stop('snow', 30), 17, 24); });
  it('backs up, slowly, and only after it has stopped', () => { const d = testDrive(); d.reach(6); d.run(0.3, { reverse: true, throttle: 1 }); expect(d.s.speed).toBeLessThan(5); expect(d.s.speed).toBeGreaterThan(0); d.run(8, { reverse: true, throttle: 1 }); between(-d.s.speed, 7, 10); });
  it('shows its weight: squats, dives, and leans out of bends', () => { const d = testDrive(); d.run(0.8, { throttle: 1 }); expect(d.s.pitch * DEG).toBeGreaterThan(1.2); d.reach(15); d.run(0.5, { brake: 1 }); expect(d.s.pitch * DEG).toBeLessThan(-2); const e = testDrive(); e.reach(12); e.run(1, { steer: 1, throttle: 0.3 }); between(e.s.roll * DEG, -7, -3); });
  it('holds still on a hill with nobody touching anything, and climbs it', () => { const d = testDrive({ map: airfield({ height: (_x, z) => -z * 0.12 }) }); d.run(3); expect(Math.hypot(d.s.x, d.s.z)).toBeLessThan(0.05); expect(d.s.pitch * DEG).toBeGreaterThan(5); d.run(4, { throttle: 1 }); expect(d.s.speed).toBeGreaterThan(12); });
});

describe('the cab in bends', () => {
  it('turns in 10.8 m kerb to kerb', () => { between(circle('cloudy', false, 1).circle, 10.4, 11.2); between(circle('rain', false, -1).circle, 10.4, 11.4); });
  it('does the Savoy turn in 7.6 m in any weather', () => { for (const [w, dir, most] of [['cloudy', 1, 2.1], ['cloudy', -1, 2.1], ['rain', 1, 2.5], ['snow', -1, 3]] as const) { const r = circle(w, true, dir); between(r.circle, 7.3, 7.7); expect(r.half).toBeLessThan(most); } });
  it('swings round between walls 9 m apart on one button and ends up facing back', () => {
    for (const speed of [0, 5, 9]) {
      const d = testDrive({ map: airfield({ road: 7.5, solids: [['wall', [-4.6, 200, -4.5, 200, -4.5, -200, -4.6, -200]], ['wall', [4.5, 200, 4.6, 200, 4.6, -200, 4.5, -200]]] }), cab: { x: -2.4, z: 0, heading: 0 } }), done: SimEvents['savoyTurn'][] = [], bangs: SimEvents['collision'][] = [];
      d.world.on('savoyTurn', (e) => done.push(e)); d.world.on('collision', (e) => bangs.push(e)); d.reach(speed); d.run(4, { savoy: true });
      expect(bangs, `from ${speed} m/s`).toEqual([]); expect(done.length).toBe(1); expect(done[0].seconds).toBeLessThan(3); expect(Math.abs(wrapAngle(d.s.heading - Math.PI)) * DEG).toBeLessThan(5);
    }
  });
  it('shuffles itself round where the street is too narrow for one go, without hitting anything hard', () => {
    const d = testDrive({ map: airfield({ solids: [['wall', [-3.35, 200, -3.25, 200, -3.25, -200, -3.35, -200]], ['wall', [3.25, 200, 3.35, 200, 3.35, -200, 3.25, -200]]] }), cab: { x: -1.6, z: 0, heading: 0 } }); let worst = 0, took = 0; d.world.on('collision', (e) => { worst = Math.max(worst, e.impulse); }); d.world.on('savoyTurn', (e) => { took = e.seconds; });
    d.reach(6); d.run(9, { savoy: true }); between(took, 2, 7); expect(worst).toBeLessThan(4000); expect(Math.abs(wrapAngle(d.s.heading - Math.PI)) * DEG).toBeLessThan(5);
  });
  it('holds a bend at nearly 0.9 g in the dry, less in the wet, and does not spin', () => { for (const [w, lo, hi] of [['cloudy', 0.82, 0.98], ['rain', 0.6, 0.75], ['snow', 0.33, 0.5]] as const) { const d = testDrive({ weather: w }); d.reach(30 * MPH); let g = 0, n = 0; d.run(5, (_t, s) => ({ steer: 1, throttle: s.speed < 30 * MPH ? 0.6 : 0 }), (t) => { if (t > 2) { g += (d.s.yawRate * d.s.speed) / 9.81; n++; } }); between(g / n, lo, hi); } });
  it('answers the wheel quickly', () => { const d = testDrive(); d.reach(30 * MPH); const yaw: number[] = []; d.run(1.2, { steer: 0.6, throttle: 0.15 }, () => yaw.push(d.s.yawRate)); const end = yaw[60]; expect(yaw.findIndex((y) => y > end * 0.9) / 60).toBeLessThan(0.33); expect(Math.max(...yaw) / end).toBeLessThan(1.2); });
  it('swings its tail on the handbrake and can be caught by letting go', () => {
    for (const w of ['cloudy', 'rain'] as const) for (const v of [9, 12, 16]) { const d = testDrive({ weather: w }), turned = turnCounter(d.s); d.reach(v); d.run(0.7, { steer: 1, handbrake: true }, turned); d.run(2, { throttle: 0.6 }, turned); between(turned() * DEG, 45, 110); expect(Math.abs(d.s.yawRate)).toBeLessThan(0.08); expect(d.s.slip).toBeLessThan(0.15); expect(d.s.speed).toBeGreaterThan(5); }
  });
  it('goes the same to the left as to the right', () => { const a = testDrive(), b = testDrive(); a.reach(12); b.reach(12); a.run(3, { steer: 0.8, throttle: 0.5, handbrake: false }); b.run(3, { steer: -0.8, throttle: 0.5 }); expect(Math.abs(a.s.x + b.s.x)).toBeLessThan(0.1); expect(Math.abs(a.s.z - b.s.z)).toBeLessThan(0.1); });
});

describe('the road under the cab', () => {
  it('feels kerbs without being thrown by them', () => { const d = testDrive({ map: airfield({ road: 8 }), cab: { x: 2, z: 0, heading: 0.35 } }), bumps: number[] = []; d.world.on('bump', (e) => bumps.push(e.g)); d.reach(9); let top = 0; d.run(2.5, { throttle: 0.3 }, () => { top = Math.max(top, d.s.y); }); expect(d.s.x).toBeGreaterThan(6); expect(d.s.surface).toBe(5); expect(bumps.length).toBeGreaterThan(0); expect(top).toBeLessThan(0.3); expect(d.s.speed).toBeGreaterThan(7); });
  it('bounces over a hump taken too fast and glides over one taken properly', () => { const ride = (v: number): number => { const d = testDrive({ map: airfield({ road: 8, humps: [{ t: 5060, kind: 'hump' }] }), cab: { x: -2, z: 0, heading: 0 } }); let jolt = 0, was = 0; d.run(20, (_t, s) => ({ throttle: s.speed < v ? 0.7 : 0 }), () => { if (d.s.z < -40 && d.s.z > -75) jolt = Math.max(jolt, Math.abs(d.s.vy - was) * 6.1); was = d.s.vy; }); return jolt; }; const slow = ride(5), fast = ride(15); expect(slow).toBeLessThan(1); expect(fast).toBeGreaterThan(slow * 1.5); });
  it('shakes on cobbles', () => { const ride = (surface: number): number => { const d = testDrive({ map: airfield({ surface }) }); d.reach(9); let sum = 0, was = 0; d.run(2, { throttle: 0.2 }, () => { sum += Math.abs(d.s.vy - was); was = d.s.vy; }); return sum; }; expect(ride(10)).toBeGreaterThan(ride(1) * 4); });
  it('drives over the viaduct and under it', () => { const map = gridMap(), go = (x: number, z: number, h: number, sec: number): number[] => { const w = createSimWorld({ map, cab: { x, z, heading: h } }), ys: number[] = []; for (let i = 0; i < sec * 60; i++) { w.step({ ...NO_INPUT, throttle: w.cab.speed < 9 ? 0.6 : 0 }); ys.push(w.cab.y - map.terrain(w.cab.x, w.cab.z)); } return ys; }; expect(Math.max(...go(52.8, -40, Math.PI, 16))).toBeGreaterThan(5.4); expect(Math.max(...go(-20, 38, Math.PI / 2, 14))).toBeLessThan(0.2); });
  it('takes off over a crest at silly speed and lands the right way up', () => { const d = testDrive({ map: airfield({ height: (_x, z) => (z > -300 ? 0 : z > -330 ? (-300 - z) * 0.12 : 3.6) }), tuning: { power: 2 } }), hops: number[] = []; d.world.on('airborne', (e) => hops.push(e.seconds)); d.run(16, { throttle: 1 }); expect(hops.length).toBeGreaterThan(0); expect(Math.abs(d.s.pitch)).toBeLessThan(0.1); expect(d.s.speed).toBeGreaterThan(25); });
});

describe('upgrades, help and manners', () => {
  it('gets sillier with money', () => {
    const quick = testDrive({ tuning: { power: 2.5, grip: 1.6 } }), stock = testDrive(); expect(quick.reach(60 * MPH)).toBeLessThan(stock.reach(60 * MPH) * 0.55); expect(stop('cloudy', 60, { brakes: 1.6, grip: 1.4 })).toBeLessThan(stop('cloudy', 60) * 0.75);
    const button = testDrive({ tuning: { boost: 2.5 } }), none = testDrive(); button.reach(15); none.reach(15); button.run(1.5, { throttle: 1, boost: true }); none.run(1.5, { throttle: 1, boost: true }); expect(button.s.speed).toBeGreaterThan(none.s.speed + 6); expect(button.s.boost).toBeLessThan(0.7); expect(none.s.boost).toBe(0);
  });
  it('spins its wheels in the wet when the help is off', () => { const free = testDrive({ weather: 'rain', assists: { stability: 0 }, tuning: { power: 1.6 } }), helped = testDrive({ weather: 'rain', assists: { stability: 1 }, tuning: { power: 1.6 } }); free.run(0.8, { throttle: 1 }); helped.run(0.8, { throttle: 1 }); expect(free.s.slip).toBeGreaterThan(0.4); expect(helped.s.slip).toBeLessThan(0.1); expect(helped.s.speed).toBeGreaterThan(free.s.speed); });
  it('asks the passenger what they thought', () => {
    const ride = (drive: (t: number, speed: number) => object): number => { const d = testDrive(); let sum = 0, n = 0; d.run(90, (t, s) => drive(t % 15, s.speed), () => { sum += d.s.comfort; n++; }); return sum / n; };
    const gentle = ride((t, v) => (t < 7 ? { throttle: v < 9 ? 0.3 : 0 } : t < 9 ? { steer: 0.25, throttle: 0.1 } : { brake: 0.16 })), brisk = ride((t, v) => (t < 6 ? { throttle: v < 13 ? 0.7 : 0 } : t < 8 ? { steer: 0.45, throttle: 0.2 } : { brake: 0.42 })), rough = ride((t) => (t < 5 ? { throttle: 1 } : t < 7 ? { steer: t < 6 ? 1 : -1, throttle: 1 } : { brake: 1 }));
    expect(gentle).toBeGreaterThan(0.93); between(brisk, 0.5, 0.85); expect(rough).toBeLessThan(0.45);
  });
  it('can brake for you and keep you in your lane, if you ask', () => {
    const map = gridMap(), go = (help: number, brakes: number): { hits: number; off: number; far: number } => { const w = createSimWorld({ map, cab: { x: -225, z: -54.8, heading: Math.PI / 2 + 0.03 }, assists: { lane: help, braking: brakes } }); let hits = 0, off = 0; w.on('collision', () => hits++); w.spawnVehicle({ kind: 'bus', x: 120, z: -54.8, heading: Math.PI / 2 }); for (let i = 0; i < 60 * 45; i++) { w.step({ ...NO_INPUT, throttle: w.cab.speed < 11 ? 0.5 : 0 }); off = Math.max(off, Math.abs(w.cab.z + 54.8)); } return { hits, off, far: w.cab.x }; };
    const alone = go(0, 0), helped = go(1, 1); expect(alone.hits).toBeGreaterThan(0); expect(helped.hits).toBe(0); expect(helped.off).toBeLessThan(1.5); expect(helped.far).toBeGreaterThan(105); expect(helped.far).toBeLessThan(115);
  });
  it('drives exactly the same way twice', () => {
    const go = (): number[] => { const r = createRng(9), w = createSimWorld({ map: gridMap(), seed: 5, weather: 'storm' }), out: number[] = []; let i = { ...NO_INPUT }; for (let t = 0; t < 7200; t++) { if (t % 40 === 0) i = { ...NO_INPUT, throttle: r(), steer: r.range(-1, 1), handbrake: r.chance(0.1), savoy: r.chance(0.1), reverse: r.chance(0.2) }; w.step(i); if (t % 600 === 0) out.push(w.cab.x, w.cab.z, w.cab.heading, w.cab.comfort, w.weather.windDir); } return out; };
    expect(go()).toEqual(go());
  });
});
