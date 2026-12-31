import { describe, expect, it } from 'vitest';
import { FrameClock } from '../../src/app/clock';
import { beginAt, favourOf, firstLevel, Governor, grain, watchForFalls, type Cost } from '../../src/app/quality';
import { createStepper } from '../../src/sim/stepper';
import { createRng } from '../../src/sim/rng';
import { NO_INPUT, type SimWorld } from '../../src/contracts';

/** A screen: calls `draw` with the time and the step for every picture. `hz` refreshes, `every` of them drawn, `jitter` ms of noise on the reported time, some refreshes missed. */
function screen({ hz = 60, every = 1, seconds = 10, jitter = 0, round = false, miss = 0 }: { hz?: number; every?: number; seconds?: number; jitter?: number; round?: boolean; miss?: number }, draw: (dt: number, i: number) => void): FrameClock {
  const clock = new FrameClock(), rng = createRng(5); let n = 0;
  for (let i = 0; i < hz * seconds; i++) {
    if (rng() < miss) continue;
    let now = 1000 + (i * 1000) / hz + (rng() - 0.5) * jitter; if (round) now = Math.round(now);
    clock.beat(now); if (++n % every === 0) draw(clock.next(now).dt, i);
  }
  return clock;
}

describe('the clock', () => {
  it('finds the speed of the screen, however often we draw', () => {
    for (const hz of [60, 75, 120, 144]) for (const every of [1, 2, 3]) expect(1 / screen({ hz, every, seconds: 3 }, () => undefined).period, `${hz} Hz, every ${every}`).toBeCloseTo(hz, 0);
  });
  it('gives even steps where the browser rounds to whole milliseconds, and loses no time over it', () => {
    for (const hz of [60, 120]) { const steps: number[] = []; screen({ hz, round: true, seconds: 20 }, (dt) => steps.push(dt)); const late = steps.slice(60), mean = late.reduce((a, b) => a + b, 0) / late.length; expect(mean).toBeCloseTo(1 / hz, 4); for (const s of late) expect(Math.abs(s - 1 / hz)).toBeLessThan(0.0011); }
  });
  it('knows missed refreshes from a slower screen, but believes it when it goes on', () => {
    const c = new FrameClock(); let now = 0; const run = (ms: number, seconds: number): void => { for (const end = now + seconds * 1000; now < end; now += ms) { c.beat(now); c.next(now); } };
    run(1000 / 60, 2); run(1000 / 30, 5); expect(1 / c.period).toBeCloseTo(60, 0); run(1000 / 60, 1); expect(1 / c.period).toBeCloseTo(60, 0); run(1000 / 30, 11); expect(1 / c.period).toBeCloseTo(30, 0); run(1000 / 60, 2); expect(1 / c.period).toBeCloseTo(60, 0);
  });
  it('does not take our own slowness for a slow screen', () => {
    const c = new FrameClock(); let now = 0, drawn = 0, left = 0; const draw = (seconds: number): void => { for (const end = now + seconds * 1000; now < end;) { c.beat(now); const on = !c.quiet; if (on) { c.next(now); drawn++; } else left++; now += on ? 1000 / 30 : 1000 / 60; } };
    draw(120); expect(1 / c.period).toBeCloseTo(60, 0); expect(left).toBeGreaterThan(3); expect(left).toBeLessThan(16); expect(drawn).toBeGreaterThan(3500);
  });
  it('lets time that went by while we were away not have happened', () => {
    const c = new FrameClock(); for (let i = 0; i < 60; i++) { c.beat(i * 16.67); c.next(i * 16.67); }
    expect(c.next(60 * 16.67 + 9000)).toEqual({ dt: 1 / 60, stalled: true, gap: expect.any(Number) }); c.beat(10017); expect(c.next(60 * 16.67 + 9016.7).dt).toBeCloseTo(1 / 60, 3);
  });
  it('slows London down instead of jumping when a picture takes a fifth of a second', () => { const c = new FrameClock(); c.next(0); c.next(16.7); expect(c.next(216.7)).toEqual({ dt: 0.1, stalled: false, gap: expect.closeTo(0.2, 3) }); });
  it('takes one long gap for a page that was away, and several in a row for a slow machine', () => {
    const c = new FrameClock(); let now = 0; const next = (ms: number) => c.next((now += ms)); next(0); for (let i = 0; i < 5; i++) next(16.7);
    expect(next(600)).toMatchObject({ dt: 1 / 60, stalled: true }); for (let i = 0; i < 5; i++) expect(next(600)).toEqual({ dt: 0.1, stalled: false, gap: expect.closeTo(0.6, 3) });
    // Now a bit under half a second, now a bit over: that is one slow machine, too.
    for (const ms of [450, 620, 400, 900]) expect(next(ms)).toMatchObject({ dt: 0.1, stalled: false });
    // The lid was shut in the middle of it.
    expect(next(3600e3)).toMatchObject({ stalled: true }); c.reset(); next(700); expect(next(700).stalled).toBe(true);
  });
});

describe('the cab between two ticks', () => {
  /** A world that only rolls straight on, so that anything uneven comes from us. */
  const rolling = (): SimWorld => { const cab = { x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, vx: 12, vy: 0, vz: 0, speed: 12, yawRate: 0, steerAngle: 0, slip: 0, gLong: 0, gLat: 0, susp: [0, 0, 0, 0], wheelSpin: [0, 0, 0, 0] }; return { cab, step: () => { cab.x += 12 / 60; } } as unknown as SimWorld; };
  const travel = (o: Parameters<typeof screen>[0]): number[] => { const w = rolling(), s = createStepper(w), seen: number[] = []; screen(o, (dt) => { s.advance(dt, () => NO_INPUT); seen.push(s.cab.x); }); return seen.slice(80).map((x, i, all) => (i ? x - all[i - 1] : NaN)).slice(1); };
  it.each([[60, 1], [120, 1], [120, 2], [144, 1], [75, 1], [60, 2]])('moves the same distance in every picture at %i Hz, drawing every %i', (hz, every) => {
    const want = (12 * every) / hz; for (const d of travel({ hz, every })) expect(Math.abs(d - want)).toBeLessThan(want * 0.07);
  });
  it('stays even on a screen whose times wobble', () => { const want = 12 / 120; for (const d of travel({ hz: 120, jitter: 0.8 })) expect(Math.abs(d - want)).toBeLessThan(want * 0.2); });
});

/** A machine whose chip needs `full` ms for the whole picture, some of it whatever the size, and whose frames come late when it is too much. */
function machine(g: Governor, o: { full: number; hz?: number; cpu?: number; /** The chip has a clock, can be timed by hand when asked, or cannot be timed at all. */ timer?: boolean | 'asked'; busy?: () => number; /** Other programs hold up the picture, and it is not the chip. */ held?: () => number; /** It saves power: with time to spare it runs slower, until a picture takes this share of the time there is, but never more than 1.8 times as long as it could. Below sixty a second its clock says even more than that, though every picture comes in time. */ lazy?: number; pictures?: number; /** Go by the clock and not by the number of pictures. */ seconds?: number }): { late: number; changes: string[] } {
  const { hz = 60, cpu = 5, timer = true, busy = () => 0, held = () => 0, lazy = 0, pictures = 6000, seconds } = o, rng = createRng(3), changes: string[] = []; let late = 0, seen = 0, t = 0;
  const level = { low: 0.35, medium: 0.7, high: 1, ultra: 1.7 };
  for (let i = 0; seconds ? t < seconds * 1000 : i < pictures; i++) {
    const budget = (1000 / hz) * g.now.every, full = o.full * level[g.now.level] * (0.25 + 0.75 * g.now.scale ** 2), gpu = Math.max(full, Math.min(full * 1.8, lazy * budget)) * (0.96 + rng() * 0.08) + busy(), work = cpu * (0.4 + 0.6 * g.now.crowd), need = Math.max(gpu, work) + held(), gap = need <= budget ? budget : Math.ceil(need / (1000 / hz)) * (1000 / hz);
    t += gap; if (seconds ? t > seconds * 500 : i > pictures / 2) { seen++; if (gap > budget * 1.5) late++; }
    const said = lazy && budget > 17 ? gpu * 1.6 : gpu, c = g.add({ gap, cpu: work, gpu: timer === true || (timer === 'asked' && g.asking && i % 4 === 0) ? said : null } satisfies Cost); if (c) changes.push(JSON.stringify(c));
  }
  return { late: late / seen, changes };
}

describe('keeping it smooth', () => {
  const at = (hz: number, level: Governor['now']['level'] = 'high', fixed = false): Governor => new Governor(level, () => 1000 / hz, fixed);
  it('leaves a machine with plenty in hand alone', () => { const g = at(60), r = machine(g, { full: 8 }); expect(r.changes).toEqual([]); expect(g.now).toEqual({ scale: 1, every: 1, crowd: 1, level: 'high' }); });
  it('gives up sharpness, and only sharpness, when the picture is a bit too much', () => { const g = at(60), r = machine(g, { full: 19 }); expect(r.late).toBeLessThan(0.02); expect(g.now.level).toBe('high'); expect(g.now.every).toBe(1); expect(g.now.scale).toBeLessThan(0.95); expect(g.now.scale).toBeGreaterThan(0.75); });
  it('does the same where the chip has no clock', () => { const g = at(60), r = machine(g, { full: 19, timer: false }); expect(r.late).toBeLessThan(0.1); expect(g.now.level).toBe('high'); expect(g.now.scale).toBeLessThan(0.95); });
  it('times the chip by hand where it has no clock, and does not blame it for what others do', () => {
    const g = at(60), r = machine(g, { full: 19, timer: 'asked' }); expect(r.late).toBeLessThan(0.1); expect(g.now).toMatchObject({ level: 'high', every: 1 }); expect(g.now.scale).toBeLessThan(0.95);
    const rng = createRng(5), b = at(60); expect(machine(b, { full: 7, timer: 'asked', held: () => (rng() < 0.5 ? 14 : 0) }).changes).toEqual([]);
    // Safari in low power mode: thirty pictures a second, and for the first seconds nobody knows that this is the screen's own pace.
    const c = at(60); expect(machine(c, { full: 8, timer: 'asked', held: () => 20, pictures: 400 }).changes).toEqual([]);
  });
  it('draws every refresh again where the chip has no clock', () => { const g = at(60); machine(g, { full: 110, timer: 'asked', pictures: 4000 }); expect(g.now.every).toBe(2); machine(g, { full: 7, timer: 'asked', pictures: 9000 }); expect(g.now.every).toBe(1); });
  it('drops a level when small is not small enough, and the frame rate last of all', () => {
    const g = at(60); machine(g, { full: 34 }); expect(g.now.level).toBe('medium'); expect(g.now.every).toBe(1);
    const h = at(60); machine(h, { full: 110 }); expect(h.now.level).toBe('low'); expect(h.now.every).toBe(2);
  });
  it('goes straight to the lowest level when it crawls, within ten seconds and not after so many pictures', () => {
    for (const gap of [200, 500, 1500]) for (const level of ['medium', 'ultra'] as const) for (const work of [0.8, 0.02]) {
      const g = at(60, level); let t = 0; while (g.now.level !== 'low' && t < 60000) { g.add({ gap, cpu: gap * work, gpu: gap * 0.9 * (1 - work) }); t += gap; } expect(g.now, `${gap} ms from ${level}`).toMatchObject({ level: 'low', scale: work > 0.5 ? 1 : 0.62 }); expect(t).toBeLessThan(gap > 1000 ? 12000 : 10000);
      // It says how long that has been going on, for the line that tells the player, and forgets it when it runs again.
      while (g.crawling < 20 && t < 60000) { g.add({ gap, cpu: gap * work, gpu: gap * 0.9 * (1 - work) }); t += gap; } expect(t).toBeLessThan(gap > 1000 ? 40000 : 27000); for (let i = 0; i < 800; i++) g.add({ gap: 1000 / 60, cpu: 5, gpu: 8 }); expect(g.crawling).toBe(0);
    }
    const chosen = at(60, 'high', true); for (let i = 0; i < 60; i++) chosen.add({ gap: 500, cpu: 400, gpu: 20 }); expect(chosen.now.level).toBe('high'); expect(chosen.crawling).toBeGreaterThan(20);
    // Slower than ten a second is slow motion, and on the lowest level everything else goes at once.
    for (const [cpu, now] of [[95, { crowd: 0.45, scale: 1 }], [9, { crowd: 0.45, scale: 0.62 }]] as const) { const g = at(60, 'low'); let t = 0; while (t < 7000) { g.add({ gap: 115, cpu, gpu: 104 - cpu }); t += 115; } expect(g.now).toMatchObject(now); while (t < 27000) { g.add({ gap: 115, cpu, gpu: 104 - cpu }); t += 115; } expect(g.crawling).toBeGreaterThan(18); }
    // Waiting for every second refresh would make it slower still.
    const h = at(60, 'low'); for (let i = 0; i < 900; i++) h.add({ gap: 100, cpu: 85, gpu: 8 }); expect(h.now).toMatchObject({ every: 1, crowd: 0.45 });
    // Seventy milliseconds are too many for an ordinary machine. Where the chip has just been timed as a quick one it is still loading, and keeps its photographs: Safari and Firefox on the front page.
    for (const quick of [false, true]) { const g = new Governor('high', () => 1000 / 60, false, 'high', quick); for (let i = 0; i < 100; i++) g.add({ gap: 70, cpu: 14, gpu: null }); expect(g.now.level === 'low').toBe(!quick); for (let i = 0; i < 300; i++) g.add({ gap: 1000 / 60, cpu: 8, gpu: null }); expect(g.now.level).toBe(quick ? 'high' : 'low'); }
    // A hitch or two is not crawling.
    const g = at(60); for (let i = 0; i < 1200; i++) g.add({ gap: i % 200 ? 1000 / 60 : 900, cpu: 5, gpu: 8 }); expect(g.now.level).toBe('high');
  });
  it('is not fooled by another program that now and then takes the chip away', () => { const g = at(60), rng = createRng(8); machine(g, { full: 7, busy: () => (rng() < 0.3 ? 20 : 0) }); expect(g.now.level).toBe('high'); expect(g.now.every).toBe(1); expect(g.now.scale).toBeGreaterThan(0.9); });
  it('comes back up when a bad spell is over', () => {
    const g = at(60); machine(g, { full: 110, pictures: 4000 }); expect(g.now.every).toBe(2); machine(g, { full: 7, pictures: 9000 }); expect(g.now.every).toBe(1); expect(g.now.scale).toBeGreaterThan(0.9);
    let back = 0; for (let i = 0; i < 6; i++) { if (g.retry()) back++; machine(g, { full: 7, pictures: 4000 }); } expect(back).toBe(2); expect(g.now.level).toBe('high');
  });
  it('waits twice as long before it tries a level again that was too much after all', () => {
    const g = at(60, 'high'), tries: number[] = []; machine(g, { full: 38, pictures: 3000 }); expect(g.now.level).toBe('medium');
    for (let i = 0; i < 60; i++) { if (g.retry()) tries.push(i); machine(g, { full: g.now.level === 'high' ? 40 : 8, pictures: 1000 }); } expect(tries.length).toBeGreaterThan(2); expect(tries.length).toBeLessThan(8); expect(tries.at(-1)! - tries.at(-2)!).toBeGreaterThan(2 * (tries[1] - tries[0]) - 3);
  });
  it('gives a fast screen every refresh only if it can keep that up', () => {
    const a = at(120); machine(a, { full: 5, hz: 120, cpu: 3 }); expect(a.now).toMatchObject({ every: 1, scale: 1, level: 'high' });
    const b = at(120), r = machine(b, { full: 9, hz: 120, cpu: 4 }); expect(b.now).toMatchObject({ every: 2, scale: 1, level: 'high' }); expect(r.late).toBeLessThan(0.01); expect(r.changes.length).toBeLessThan(3);
  });
  it('finds its way back from forty pictures a second to sixty on a fast screen', () => {
    const g = at(120, 'low'); machine(g, { full: 90, hz: 120, pictures: 4000 }); expect(g.now.every).toBeGreaterThan(2); machine(g, { full: 28, hz: 120, pictures: 6000 }); expect(g.now.every).toBe(2);
  });
  it('does what the player asks for in the middle of a drive, and leaves it alone until it is ours again', () => {
    const g = new Governor('medium', () => 1000 / 60, false, 'high'); expect(g.choose('ultra', 'high')).toMatchObject({ level: 'ultra', scale: 1 }); machine(g, { full: 40, seconds: 20 }); expect(g.now.level).toBe('ultra'); expect(g.retry()).toBeNull();
    expect(g.choose('low', 'high')).toMatchObject({ level: 'low' }); expect(g.choose('low', 'high')).toBeNull(); expect(g.choose(null, 'high')).toMatchObject({ level: 'high' }); machine(g, { full: 60, seconds: 60 }); expect(g.now.level).not.toBe('high');
  });
  it('does not dwell on the best picture where it is far too much', () => { for (const hz of [60, 120]) { const g = new Governor('ultra', () => 1000 / hz, false, 'ultra'); machine(g, { full: 26, hz, seconds: 3.2 }); expect(g.now, `${hz} Hz`).toMatchObject({ level: 'high', every: hz / 60 }); } });
  it('gives up nothing while every picture is there in time, whatever the chip says it took', () => {
    // 26 December, a minute at the Ritz on a Mac that saves power: 14 ms, then 21.5 after a burst of other work, and sixty pictures a second all along.
    const g = at(60); for (const gpu of [14, 21.5]) for (let i = 0; i < 1500; i++) expect(g.add({ gap: 1000 / 60, cpu: 7, gpu })).toBeNull(); expect(g.now).toEqual({ scale: 1, every: 1, crowd: 1, level: 'high' });
    for (let i = 0; i < 150; i++) g.add({ gap: i % 8 ? 1000 / 60 : 2000 / 60, cpu: 7, gpu: 21.5 }); expect(g.now.scale).toBeLessThan(0.9); expect(g.now.level).toBe('high');
  });
  it('tries sixty pictures a second again on a chip that takes its time when it has some, and gives up more slowly each time it fails', () => {
    // Measured on an M3 Pro that saves power: it says 14 to 20 ms for a picture at sixty a second, 24 to 39 for the same one at thirty.
    const g = new Governor('high', () => 1000 / 60, false, 'ultra'), lazy = 0.73; machine(g, { full: 27, lazy, busy: () => 15, seconds: 25 }); expect(g.now.every).toBe(2); machine(g, { full: 27, lazy, seconds: 40 }); expect(g.now).toMatchObject({ every: 1, level: 'high' });
    // Where thirty is all it can do, it stays there nearly all the time.
    const h = new Governor('high', () => 1000 / 60, false, 'ultra'), r = machine(h, { full: 55, lazy, seconds: 900 }), tries = r.changes.filter((c) => c === '{"every":1}').length; expect(tries).toBeGreaterThan(1); expect(tries).toBeLessThan(9); expect(r.late).toBeLessThan(0.12); expect(h.now.level).toBe('high');
  });
  it('keeps the rhythm of a fast screen even where the player chose the level', () => { const g = at(120, 'high', true), r = machine(g, { full: 21.5, hz: 120 }); expect(g.now).toMatchObject({ level: 'high', scale: 1, every: 3 }); expect(r.late).toBeLessThan(0.01); });
  it('sends some of the crowd home when the processor is the slow one', () => { const g = at(60); machine(g, { full: 5, cpu: 17 }); expect(g.now.crowd).toBeLessThan(0.9); expect(g.now.scale).toBe(1); });
  it('drops a level when even quiet streets are too much for the processor', () => { const g = at(60), r = machine(g, { full: 5, cpu: 60, pictures: 3000 }); expect(r.changes[0]).toContain('crowd'); expect(g.now.level).toBe('low'); expect(g.now.every).toBe(2); });
  it('can climb to what the machine looked good for, whatever last night ended on', () => {
    const g = new Governor('low', () => 1000 / 60, false, 'high'); let back = 0; for (let i = 0; i < 4; i++) { machine(g, { full: 7, pictures: 4000 }); if (g.retry()) back++; } expect(back).toBe(2); expect(g.now.level).toBe('high');
    const same = new Governor('high', () => 1000 / 60, false, 'medium'); machine(same, { full: 7 }); expect(same.retry()).toBeNull();
  });
  it('lets a strong chip keep its fine textures when somebody else slows it down, unless it is hopeless', () => {
    const strong = (): Governor => new Governor('ultra', () => 1000 / 60, false, 'ultra'), g = strong(); machine(g, { full: 40 }); expect(g.now).toMatchObject({ level: 'high' }); expect(g.now.scale).toBeLessThan(0.7);
    const h = strong(); machine(h, { full: 140 }); expect(['medium', 'low']).toContain(h.now.level); const i = strong(); expect(machine(i, { full: 8 }).changes).toEqual([]);
  });
  it('gives up nothing for good on a strong chip that is held up for twenty seconds', () => {
    // An evening as it was, 26 December: an M3 Pro that saves power, a screen of 120 Hz, and after five good minutes something else on the chip. It ended on the lowest level, forty pictures a second, and stayed there.
    const g = new Governor('ultra', () => 1000 / 120, false, 'ultra'), eco = { full: 23, hz: 120, cpu: 9, lazy: 0.73 }, minutes = (n: number, more = {}): string[] => machine(g, { ...eco, ...more, seconds: n * 60 }).changes, stop = (): void => { const c = g.retry(); if (c) after.push(JSON.stringify(c)); }, after: string[] = [];
    minutes(5); expect(g.now).toMatchObject({ level: 'high', every: 2 }); const spell = minutes(1 / 3, { busy: () => 20 }); expect(spell.join()).not.toMatch(/low|medium/); expect(g.now.level).toBe('high');
    for (let i = 0; i < 4; i++) { stop(); after.push(...minutes(1)); } expect(after.join()).not.toMatch(/low|medium/); expect(g.now).toMatchObject({ level: 'high', every: 2 });
  });
  it('gives a strong chip its level back after a long spell that was hopeless', () => {
    const g = new Governor('high', () => 1000 / 120, false, 'ultra'), eco = { full: 23, hz: 120, cpu: 9, lazy: 0.73 }; machine(g, { ...eco, busy: () => 45, seconds: 90 }); expect(['medium', 'low']).toContain(g.now.level);
    let minutes = 0; while (g.now.level !== 'high' && minutes < 12) { machine(g, { ...eco, seconds: 60 }); minutes++; g.retry(); } expect(minutes).toBeLessThan(7); machine(g, { ...eco, seconds: 120 }); expect(g.now.level).toBe('high');
  });
  it('leaves a level the player chose alone', () => { const g = at(60, 'ultra', true); machine(g, { full: 40 }); expect(g.now).toMatchObject({ level: 'ultra', scale: 1, crowd: 1, every: 1 }); });
});

describe('keeping it sharp', () => {
  const strong = (hz = 60, level: Governor['now']['level'] = 'ultra'): Governor => new Governor(level, () => 1000 / hz, false, 'ultra', true, 'sharp');
  it('begins a little below everything and gets there where there is room', () => { const g = strong(); expect(g.now.scale).toBe(0.85); machine(g, { full: 6 }); expect(g.now).toEqual({ scale: 1, every: 1, crowd: 1, level: 'ultra' }); });
  it('goes no further down than the floor of the best picture where that keeps sixty', () => { for (const hz of [60, 120]) { const g = strong(hz), r = machine(g, { full: 13.5, hz, cpu: 7 }); expect(g.now, `${hz} Hz`).toMatchObject({ level: 'ultra', every: hz / 60 }); expect(g.now.scale).toBeGreaterThanOrEqual(0.64); expect(r.late).toBeLessThan(0.05); } });
  it('is there within three seconds when the chip is far too slow for all of it', () => { const g = strong(); g.now.scale = 1; machine(g, { full: 15, seconds: 3 }); expect(g.now).toMatchObject({ level: 'ultra', every: 1 }); expect(g.now.scale).toBeLessThan(0.76); });
  it('gives up frames before it is softer than the floor, and they come evenly', () => {
    for (const [hz, every] of [[60, [2]], [120, [3, 4]]] as const) { const g = strong(hz), r = machine(g, { full: 24, hz, cpu: 9, seconds: 240 }); expect(every, `${hz} Hz`).toContain(g.now.every); expect(g.now.level).toBe('high'); expect(g.now.scale).toBeGreaterThanOrEqual(0.85); expect(r.late, r.changes.join()).toBeLessThan(0.05); expect(r.changes.length).toBeLessThan(24); }
  });
  it('keeps sixty with a hole now and then rather than half of them', () => { const g = strong(), rng = createRng(4); g.now.scale = 0.64; for (let i = 0; i < 6000; i++) g.add({ gap: rng() < 0.08 ? 2000 / 60 : 1000 / 60, cpu: 8, gpu: 22 }); expect(g.now).toMatchObject({ level: 'ultra', every: 1, scale: 0.64 }); });
  it('gets softer than the floor only when even thirty a second is too much, and is sharp again when that is over', () => {
    const g = strong(); machine(g, { full: 48, seconds: 80 /* at sixty it is just trying sixty pictures a second for two */ }); expect(g.now).toMatchObject({ level: 'high', every: 2 }); expect(g.now.scale).toBeLessThan(0.85); expect(g.now.scale).toBeGreaterThanOrEqual(0.62);
    machine(g, { full: 7, seconds: 240 }); expect(g.now).toMatchObject({ level: 'high', every: 1, scale: 1 }); expect(g.retry()).toMatchObject({ level: 'ultra', scale: 0.64 }); machine(g, { full: 7, seconds: 60 }); expect(g.now).toMatchObject({ level: 'ultra', every: 1 }); expect(g.now.scale).toBeGreaterThan(0.95);
  });
  it('still helps a machine that cannot do it at all', () => { const g = strong(); machine(g, { full: 140, seconds: 200 }); expect(['medium', 'low']).toContain(g.now.level); });
  it('does not go up and down for ever', () => {
    // A quarter of an hour on a chip that saves power and can just not do sixty: a try now and then, and the picture never softer than the floor.
    const g = strong(), r = machine(g, { full: 21, lazy: 0.73, seconds: 900 }), tries = r.changes.filter((c) => /"every":1/.test(c)).length; expect(tries).toBeLessThan(9); expect(r.late).toBeLessThan(0.08); expect(r.changes.length).toBeLessThan(90); for (const c of r.changes) expect((JSON.parse(c) as { scale?: number }).scale ?? 1, c).toBeGreaterThanOrEqual(0.64);
  });
  it('finds out how sharp a chip that saves power can really draw, and stays there', () => {
    // It looks full at any size: 14 of 16.7 ms at the smallest and at the largest.
    const all = strong(); all.now.scale = 0.64; machine(all, { full: 8.6, lazy: 0.84, seconds: 150 }); expect(all.now).toMatchObject({ level: 'ultra', every: 1, scale: 1 });
    // This one can do about 0.85. A quarter of an hour: few tries, hardly a late picture, never at the floor for long.
    const g = strong(), r = machine(g, { full: 11.6, lazy: 0.84, seconds: 900 }); expect(g.now).toMatchObject({ level: 'ultra', every: 1 }); expect(g.now.scale).toBeGreaterThan(0.76); expect(r.late).toBeLessThan(0.02); expect(r.changes.length).toBeLessThan(40);
  });
  it('is a matter of taste: whoever wants it smooth has it as before, and the other way round at once', () => {
    const g = strong(); g.now.scale = 0.64; expect(g.prefer('sharp')).toBeNull(); expect(g.prefer('smooth')).toBeNull(); machine(g, { full: 24, seconds: 60 }); expect(g.now).toMatchObject({ level: 'high', every: 1 }); expect(g.now.scale).toBeLessThan(0.84); expect(g.prefer('sharp')).toEqual({ scale: 0.85 });
    const own = new Governor('high', () => 1000 / 60, true, 'ultra', true, 'sharp'); expect(own.now.scale).toBe(1); expect(own.prefer('smooth')).toBeNull();
  });
  it('is what strong chips begin with, and nobody else', () => {
    expect(favourOf('ultra', 11)).toBe('sharp'); expect(favourOf('high', 3), 'an M3 Pro in Safari, which does not say so').toBe('sharp'); expect(favourOf('high', 8), 'an M1').toBe('smooth'); expect(favourOf('high', null)).toBe('smooth'); expect(favourOf('medium', 3)).toBe('smooth'); expect(favourOf('low', 3)).toBe('smooth');
    expect(beginAt('ultra', 11, null, 'sharp')).toBe('ultra'); expect(beginAt('ultra', 20, null, 'sharp')).toBe('high'); expect(beginAt('high', 40, null, 'sharp')).toBe('medium');
  });
});

it('guesses a first level from the name of the chip', () => {
  const m = (gpu: string, more = {}): string => firstLevel({ gpu, touchOnly: false, cores: 8, ...more });
  expect(m('ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)')).toBe('high'); expect(m('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11)')).toBe('high'); expect(m('ANGLE (Intel, Intel(R) Iris(R) Xe Graphics)')).toBe('medium');
  expect(m('ANGLE (Intel, Intel(R) HD Graphics 520)')).toBe('low'); expect(m('Google SwiftShader')).toBe('low'); expect(m('Apple GPU', { touchOnly: true })).toBe('low'); expect(m('Mystery', { cores: 2 })).toBe('low');
  expect(m('ANGLE (Qualcomm, Qualcomm(R) Adreno(TM) X1-85 GPU Direct3D11 vs_5_0 ps_5_0, D3D11)')).toBe('medium'); expect(m('ANGLE (Qualcomm, Adreno (TM) 660, OpenGL ES 3.2)')).toBe('low');
  // Firefox, which has one name for many chips, and none at all when it hides who you are.
  expect(m('ANGLE (Apple, ANGLE Metal Renderer: Apple M1), or similar')).toBe('high'); expect(m('ANGLE (NVIDIA, NVIDIA GeForce GTX 980 Direct3D11 vs_5_0 ps_5_0), or similar')).toBe('high'); expect(m('GeForce GTX 480, or similar')).toBe('medium');
  expect(m('ANGLE (Intel, Intel(R) HD Graphics Direct3D11 vs_5_0 ps_5_0), or similar')).toBe('medium'); expect(m('ANGLE (Intel, Intel(R) HD Graphics 400 Direct3D11 vs_5_0 ps_5_0), or similar')).toBe('low'); expect(m('Mozilla')).toBe('medium');
});

it('gives a strong chip the best picture', () => {
  const m = (gpu: string, more = {}): string => firstLevel({ gpu, touchOnly: false, cores: 8, ...more });
  for (const gpu of ['ANGLE (Apple, ANGLE Metal Renderer: Apple M3 Pro, Unspecified Version)', 'ANGLE (Apple, ANGLE Metal Renderer: Apple M1 Max, Unspecified Version)', 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Laptop GPU (0x00002820) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'ANGLE (AMD, AMD Radeon RX 7800 XT Direct3D11)']) expect(m(gpu), gpu).toBe('ultra');
  for (const gpu of ['ANGLE (NVIDIA, NVIDIA GeForce RTX 4050 Laptop GPU Direct3D11)', 'ANGLE (AMD, AMD Radeon RX 6600 Direct3D11)']) expect(m(gpu), gpu).toBe('high');
  expect(m('ANGLE (Apple, ANGLE Metal Renderer: Apple M3 Pro)', { memory: 2 })).toBe('low');
});

it('starts a strong chip that is slow today one step down', () => { expect(beginAt('ultra', 3.4)).toBe('ultra'); expect(beginAt('ultra', 11)).toBe('high'); expect(beginAt('ultra', null)).toBe('ultra'); });
it('goes straight to the lowest level when the processor is hopelessly behind, and not for one bad moment', () => {
  const g = new Governor('high', () => 1000 / 60, false, 'ultra'), play = (n: number, cpu: number): void => { for (let i = 0; i < n; i++) g.add({ gap: Math.max(1000 / 60, cpu + 4), cpu, gpu: 5 }); };
  play(45, 70); play(200, 9); expect(g.now.level, 'a hiccup').toBe('high'); play(130, 60); expect(g.now.level).toBe('low'); expect(g.now.crowd).toBeLessThan(0.5);
  const held = new Governor('high', () => 1000 / 60, true); for (let i = 0; i < 900; i++) held.add({ gap: 80, cpu: 75, gpu: 5 }); expect(held.now.level, 'somebody chose this level').toBe('high');
});
it('comes back up soon when it was only somebody else at work, and waits longer each time that it was not', () => {
  const g = new Governor('high', () => 1000 / 60, false, 'high'); let n = 0; const until = (level: string, cpu: () => number, most = 20000): number => { const from = n; while (g.now.level !== level && n - from < most) { n++; const c = cpu(), gap = Math.max((1000 / 60) * g.now.every, c + 3); g.add({ gap, cpu: c, gpu: 4 }); if (n % 20 === 0) g.retry(); } return n - from; };
  expect(until('low', () => 70)).toBeLessThan(150); expect(until('high', () => 9), 'about a minute at sixty pictures a second').toBeLessThan(4200);
  const slow = (): number => (g.now.level === 'low' ? 14 : 55), waits: number[] = []; for (let i = 0; i < 3; i++) { until('low', slow); waits.push(until('medium', slow)); } expect(waits[1]!).toBeGreaterThan(waits[0]! * 1.5); expect(waits[2]!).toBeGreaterThan(waits[1]! * 1.5);
});
it('starts a weak chip where it will get to anyway, and never more than one step down', () => {
  expect(beginAt('high', 8), 'an M1').toBe('high'); expect(beginAt('high', 40)).toBe('medium'); expect(beginAt('medium', 11), 'Iris Xe').toBe('medium'); expect(beginAt('medium', 45), 'the graphics of a cheap processor').toBe('low'); expect(beginAt('low', 900)).toBe('low'); expect(beginAt('medium', null)).toBe('medium'); expect(beginAt('high', 40, 'high')).toBe('medium');
});

it('lets the last visit count for one step and no more: the lowest level has no photographs', () => {
  expect(beginAt('ultra', 2.3, 'low')).toBe('high'); expect(beginAt('ultra', 11, 'low')).toBe('high'); expect(beginAt('ultra', 11, 'ultra')).toBe('high'); expect(beginAt('ultra', 2.3, 'ultra')).toBe('ultra'); expect(beginAt('ultra', 2.3, 'high')).toBe('high');
  expect(beginAt('high', 5, 'low')).toBe('medium'); expect(beginAt('medium', 5, 'low')).toBe('low'); expect(beginAt('low', null, 'low')).toBe('low'); expect(beginAt('high', 5, null)).toBe('high');
});

it('finds out how finely the browser tells the time', () => {
  const clock = (step: number, cost = 0.07): (() => number) => { let t = 3.3; return () => Math.floor((t += cost) / step) * step; };
  expect(grain(clock(1000 / 60))).toBeCloseTo(1000 / 60, 3); expect(grain(clock(1))).toBeCloseTo(1, 3); expect(grain(clock(0.1))).toBeLessThan(0.2);
});

it('does not trust Safari, which has one name for every chip', () => {
  const m = (gpu: string, more = {}): string => firstLevel({ gpu, touchOnly: false, cores: 8, ...more });
  expect(m('Apple GPU')).toBe('high'); expect(m('Apple GPU', { pocket: true })).toBe('low'); expect(m('Not made by Apple, says Safari')).toBe('medium');
});

it('knows a visit that was cut short from one that was ended', () => {
  const m = new Map<string, string>(), box = () => ({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) });
  const visit = () => { const on = new Map<string, () => void>(), page = { hidden: false, addEventListener: (n: string, f: () => void) => void on.set(n, f) }; return { fell: watchForFalls(box, page as never, page as never), hide: (h: boolean) => { page.hidden = h; on.get('visibilitychange')!(); }, leave: () => on.get('pagehide')!() }; };
  const a = visit(); expect(a.fell).toBe(false); a.leave(); const b = visit(); expect(b.fell).toBe(false); b.hide(true); const c = visit(); expect(c.fell).toBe(false); c.hide(true); c.hide(false);
  expect(visit().fell).toBe(true); expect(watchForFalls(() => { throw new Error('private'); }, { hidden: false, addEventListener: () => {} } as never, { addEventListener: () => {} } as never)).toBe(false);
});

it('makes a picture smaller only when it is too long', async () => {
  const { slimmed } = await import('../../src/view/core/slim'); expect(slimmed(2048, 1024, 512)).toEqual([512, 256]); expect(slimmed(512, 512, 512)).toBeNull(); expect(slimmed(1024, 1, 512)).toEqual([512, 1]); expect(slimmed(4096, 4096, Infinity)).toBeNull();
});
