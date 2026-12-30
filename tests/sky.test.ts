import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Clock, WeatherPreset } from '../src/contracts/sim';
import { computeEnv, isBst, skyState } from '../src/view/sky/atmosphere';
import { newEnv, type LightEnv } from '../src/view/sky/env';
import { PRESETS } from '../src/view/sky/presets';
import { SkyDome } from '../src/view/sky/dome';
import { PerspectiveCamera } from 'three';

const clock = (month: number, day: number, minutes: number): Clock => ({ month, day, weekday: 0, minutes, rate: 4 });
const at = (month: number, day: number, minutes: number, w: WeatherPreset = 'clear', env: LightEnv = newEnv()): LightEnv => { computeEnv(clock(month, day, minutes), PRESETS[w], env); return env; };
const alt = (month: number, day: number, minutes: number): number => skyState(at(month, day, minutes)).sunAlt;
const hhmm = (m: number): string => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.round(m % 60)).padStart(2, '0')}`;
/** Minute at which the top edge of the sun goes, searching from noon. The altitude already has refraction in it. */
const sunset = (month: number, day: number): number => { for (let m = 780; m < 1440; m += .5) if (alt(month, day, m) < -.267) return m; return -1; };
const sunrise = (month: number, day: number): number => { for (let m = 780; m > 0; m -= .5) if (alt(month, day, m) < -.267) return m; return -1; };
const highest = (month: number, day: number): number => { let a = -90; for (let m = 660; m < 840; m++) a = Math.max(a, alt(month, day, m)); return a; };
const L = (c: { r: number; g: number; b: number }): number => .2126 * c.r + .7152 * c.g + .0722 * c.b;
const ALL = Object.keys(PRESETS) as WeatherPreset[];

describe('sun and moon over London', () => {
  it('stands at the right height at noon', () => {
    expect(highest(6, 21)).toBeCloseTo(61.9, 0); expect(highest(12, 21)).toBeCloseTo(15.1, 0); expect(highest(3, 20)).toBeCloseTo(38.4, 0);
  });
  it('rises and sets at the right time, on the right clock', () => {
    expect(Math.abs(sunset(6, 25) - (21 * 60 + 21))).toBeLessThan(4); expect(Math.abs(sunset(12, 14) - (15 * 60 + 52))).toBeLessThan(4);
    expect(Math.abs(sunrise(6, 21) - (4 * 60 + 43))).toBeLessThan(4); expect(Math.abs(sunrise(12, 21) - (8 * 60 + 4))).toBeLessThan(4);
    expect(Math.abs(sunset(10, 24) - sunset(10, 26) - 60)).toBeLessThan(6);
    expect(isBst(clock(3, 28, 720))).toBe(false); expect(isBst(clock(3, 29, 720))).toBe(true); expect(isBst(clock(10, 24, 720))).toBe(true); expect(isBst(clock(10, 25, 720))).toBe(false);
  });
  it('is in the east in the morning, the south at noon and the west in the evening', () => {
    const v = (m: number) => skyState(at(4, 10, m)).sun; expect(v(8 * 60).x).toBeGreaterThan(.7); expect(v(13 * 60).z).toBeGreaterThan(.5); expect(v(18 * 60).x).toBeLessThan(-.7);
    expect(v(600).length()).toBeCloseTo(1, 6);
  });
  it('has the moon of 2026: full on 24 December, new on 9 December', () => {
    expect(skyState(at(12, 24, 60)).moonLit).toBeGreaterThan(.98); expect(skyState(at(12, 9, 60)).moonLit).toBeLessThan(.02);
    // A winter full moon rides as high as the summer sun.
    expect(skyState(at(12, 24, 5)).moonAlt).toBeGreaterThan(55);
  });
});

describe('light and exposure', () => {
  it('changes smoothly through every day and weather', () => {
    const env = newEnv();
    for (const w of ALL) for (const month of [1, 3, 6, 9, 10, 12]) {
      let last = at(month, 15, 0, w, env).exposure, lamps = env.lamps, jump = 0, blink = 0, when = 0, sane = true;
      for (let m = 2; m < 1440; m += 2) {
        at(month, 15, m, w, env);
        for (const v of [env.exposure, env.fog, L(env.sun), L(env.skyUp), L(env.skySide), L(env.skySun), L(env.haze)]) sane &&= Number.isFinite(v) && v >= 0;
        const j = Math.abs(Math.log2(env.exposure / last)); if (j > jump) { jump = j; when = m; } blink = Math.max(blink, Math.abs(env.lamps - lamps)); last = env.exposure; lamps = env.lamps;
      }
      expect(sane, `${w} ${month}`).toBe(true); expect(jump, `${w} month ${month} at ${hhmm(when)}`).toBeLessThan(.4); expect(blink, `${w} ${month}`).toBeLessThan(.4);
    }
  });
  it('puts streets at the right brightness', () => {
    const night = at(11, 15, 23 * 60 + 40, 'rain'); for (const a of [.12, .2, .24]) expect(a * night.exposure).toBeGreaterThan(.09); expect(.2 * night.exposure).toBeLessThan(.2);
    const grey = at(3, 15, 11 * 60, 'cloudy'); expect(.25 * L(grey.skySide) * grey.exposure).toBeGreaterThan(.2); expect(.25 * L(grey.skySide) * grey.exposure).toBeLessThan(.36);
    expect(L(grey.skyUp)).toBeGreaterThan(250); expect(L(grey.skyUp)).toBeLessThan(700); expect(L(at(6, 21, 780).sun)).toBeGreaterThan(3300); expect(L(at(6, 21, 780).sun)).toBeLessThan(4800);
    expect(L(night.skyUp)).toBeGreaterThan(.012); expect(L(night.skyUp)).toBeLessThan(.06);
  });
  it('lights the lamps at dusk, and in very dark weather', () => {
    expect(at(6, 15, 780).lamps).toBe(0); expect(at(11, 15, 1420).lamps).toBe(1); expect(at(12, 15, 15 * 60 + 30, 'storm').lamps).toBeGreaterThan(at(12, 15, 15 * 60 + 30, 'clear').lamps);
    expect(at(10, 29, 17 * 60 + 10, 'drizzle').lamps).toBeGreaterThan(.6);
  });
  it('flashes without touching the exposure', () => {
    const a = at(7, 15, 1380, 'storm'), b = newEnv(); computeEnv(clock(7, 15, 1380), { ...PRESETS.storm, lightning: 1 }, b);
    expect(b.exposure).toBe(a.exposure); expect(L(b.skyUp) * b.exposure).toBeGreaterThan(.5);
  });
  it('lets the sun in and out as clouds pass, a few seconds at a time', () => {
    const dome = new SkyDome(), env = newEnv(), cam = new PerspectiveCamera(), day = (cloud: number, w: WeatherPreset): { most: number; least: number; fastest: number } => {
      const sky = { ...PRESETS[w], cloud }; let most = 0, least = 1e9, fastest = 0, last = -1;
      for (let t = 0; t < 600; t += .1) { computeEnv(clock(6, 16, 780), sky, env, dome.over); dome.update(env, sky, t, cam); const v = L(env.sun); most = Math.max(most, v); least = Math.min(least, v); if (last >= 0) fastest = Math.max(fastest, Math.abs(v - last)); last = v; }
      return { most, least, fastest };
    };
    const some = day(.55, 'windy'), grey = day(.8, 'cloudy'), rain = day(1, 'rain');
    expect(some.most).toBeGreaterThan(3000); expect(some.least).toBeLessThan(300); expect(some.fastest).toBeLessThan(some.most * .06);
    expect(grey.most).toBeGreaterThan(1500); expect(grey.least).toBeLessThan(200); expect(rain.most).toBeLessThan(5); dome.dispose();
  });
  // SKY_TABLE=10,29,drizzle,60 SKY_OUT=/tmp/sky.txt npx vitest run tests/sky.test.ts writes that day hour by hour.
  if (process.env.SKY_TABLE) it('prints a day', () => {
    const [mo, d, w = 'clear', stepMin = '60'] = process.env.SKY_TABLE!.split(','), f = (c: { r: number; g: number; b: number }) => [c.r, c.g, c.b].map((v) => v.toPrecision(3)).join(' ').padEnd(24), out: string[] = [];
    for (let m = 0; m < 1440; m += Number(stepMin)) { const e = at(Number(mo), Number(d), m, w as WeatherPreset), s = skyState(e); out.push(`${hhmm(m)} alt ${s.sunAlt.toFixed(1).padStart(5)} moon ${s.moonAlt.toFixed(0).padStart(3)} | sun ${f(e.sun)}| up ${f(e.skyUp)}| side ${f(e.skySide)}| +sun ${f(e.skySun)}| haze ${f(e.haze)}| fog ${e.fog.toFixed(5)} lamps ${e.lamps.toFixed(2)} night ${e.night.toFixed(2)} exp ${e.exposure.toPrecision(3)} | wall.25 ${(.25 * (L(e.skySide) + e.lamps * .6) * e.exposure).toFixed(3)} road.12 ${(.12 * (L(e.skyUp) + e.lamps) * e.exposure).toFixed(3)} zenith ${(L(s.zen) * e.exposure).toFixed(3)}`); }
    writeFileSync(process.env.SKY_OUT ?? '/tmp/sky.txt', out.join('\n') + '\n');
  });
});
