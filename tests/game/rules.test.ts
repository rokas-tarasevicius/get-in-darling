import { describe, expect, it } from 'vitest';
import type { Clock } from '../../src/contracts';
import { chapter, clockAt, clockText, shiftMinutes, toMinutes } from '../../src/game/calendar';
import { COURSE, FINE, POINTS_LIMIT, RENT, SLATE, UPGRADES, billsFor, newLife, offend, payRent, post, rentMan, settle, tuningOf, upgradeState, whipRound } from '../../src/game/life';
import { shareText, tonightsRun } from '../../src/game/run';
import { SLUG } from '../../src/contracts/name';
import { SaveBox, exportText, importText, newSave, open } from '../../src/game/save';
import { createStore } from '../../src/game/store';
import { Streets } from '../../src/game/streets';
import { festive, newMeter, owed, pounds, runMeter, tariffAt, usualFare } from '../../src/game/tariff';
import { suits } from '../../src/game/hails';
import { compare, satnavSeconds } from '../../src/game/satnav';
import { inside, kerbSide } from '../../src/game/trip';
import { gridMap } from '../fixtures/gridMap';

const at = (month: number, day: number, weekday: number, time: string): Clock => ({ month, day, weekday, minutes: toMinutes(time), rate: 4 }), map = gridMap();
class Memory { m = new Map<string, string>(); full = false; get(k: string): string | null { return this.m.get(k) ?? null; } set(k: string, v: string): void { if (this.full) throw new Error('quota'); this.m.set(k, v); } remove(k: string): void { this.m.delete(k); } }

describe('the meter', () => {
  it('follows the London tariffs', () => {
    expect(tariffAt(at(1, 12, 2, '14:00'))).toBe(1); expect(tariffAt(at(1, 12, 2, '20:30'))).toBe(2); expect(tariffAt(at(1, 16, 6, '14:00'))).toBe(2);
    expect(tariffAt(at(1, 12, 2, '22:00'))).toBe(3); expect(tariffAt(at(1, 12, 2, '04:59'))).toBe(3); expect(tariffAt(at(12, 25, 6, '14:00'))).toBe(3);
  });
  it('starts at £4.40, then counts metres on an open road and seconds in a jam', () => {
    const c = at(1, 12, 2, '14:00'), far = newMeter(c), slow = newMeter(c); expect(owed(far)).toBe(440);
    for (let i = 0; i < 100; i++) { runMeter(far, c, 20, 1); runMeter(slow, c, 0, 4); } // 2 km flat out; 400 seconds standing
    expect(far.pence).toBe(440 + 20 * (Math.floor(2000 / 77.9) - 1)); expect(slow.pence).toBe(440 + 20 * (Math.floor(400 / 16.8) - 1));
  });
  it('charges what London charges: a mile is £8 to £12, two miles £12 to £19', () => { const trip = (km: number, minutes: number, time: string): number => { const c = at(1, 12, 2, time), m = newMeter(c), n = minutes * 60; for (let i = 0; i < n; i++) runMeter(m, c, i % 3 ? (km * 1500) / n : 0, 1); return owed(m) / 100; }; for (const t of ['14:00', '23:00']) { expect(trip(1.6, 9, t)).toBeGreaterThan(7.4); expect(trip(1.6, 9, t)).toBeLessThan(12.5); expect(trip(3.2, 15, t)).toBeGreaterThan(11.5); expect(trip(3.2, 15, t)).toBeLessThan(20); } });
  it('pays more for driving than for standing about, and nobody tips for dawdling', () => {
    const c = at(1, 12, 2, '14:00'), drive = newMeter(c), park = newMeter(c); for (let i = 0; i < 240 * 60; i++) { runMeter(drive, c, 8.94 / 60, 1 / 60); runMeter(park, c, 0, 1 / 60); } expect(owed(drive) - 440).toBeGreaterThan((owed(park) - 440) * 1.6);
    const usual = usualFare(c, 2000, 300), good = newMeter(c); for (let i = 0; i < 300 * 60; i++) runMeter(good, c, i % 180 < 60 ? 0 : 10 / 60, 1 / 60); expect(usual).toBeGreaterThan(owed(good) * 0.8); expect(usual).toBeLessThan(owed(good) * 1.25);
  });
  it('costs more at night and at New Year', () => { const run = (c: Clock) => { const m = newMeter(c); for (let i = 0; i < 200; i++) runMeter(m, c, 12, 2); return owed(m); }; expect(run(at(1, 12, 2, '23:00'))).toBeGreaterThan(run(at(1, 12, 2, '14:00'))); expect(festive(at(12, 31, 5, '21:00'))).toBe(true); expect(newMeter(at(12, 31, 5, '21:00')).extras).toBe(400); expect(festive(at(12, 31, 5, '19:00'))).toBe(false); });
  it('writes money the way people say it', () => { expect([pounds(1200), pounds(1250), pounds(-60), pounds(5)]).toEqual(['£12', '£12.50', '-£0.60', '£0.05']); });
});

describe('the year', () => {
  it('has a day and a night for every month', () => { for (let m = 1; m <= 12; m++) for (const h of ['day', 'night'] as const) { const c = chapter(m, h); expect(c.about.length).toBeGreaterThan(20); expect(c.start / 60).toBeGreaterThan(h === 'day' ? 6 : 17); } });
  it('knows that after midnight is later the same night', () => { expect(shiftMinutes(toMinutes('00:40'), 'night')).toBeGreaterThan(shiftMinutes(toMinutes('23:10'), 'night')); expect(clockAt(chapter(12, 'night'), 24 * 60 + 5)).toMatchObject({ month: 1, day: 1, minutes: 5, weekday: 6 }); expect(clockText(1445)).toBe('00:05'); });
});

describe('life', () => {
  it('pays its bills at the hut and starts clean', () => { const l = newLife(); l.battery = 0.5; l.dirt = 1.5; l.damage = 0.3; const before = l.money, bills = billsFor(l); expect(bills.map((b) => b.kind)).toEqual(['charge', 'clean', 'repair']); settle(l, { month: 1, half: 'night', minutes: 0 }); expect(l.money).toBe(before + bills.reduce((n, b) => n + b.pence, 0)); expect([l.battery, l.dirt, l.damage]).toEqual([1, 0, 0]); expect(l.rent).toEqual({ due: RENT, shifts: 1 }); l.money = RENT - 1; expect(payRent(l, { month: 1, half: 'night', minutes: 0 })).toBe(false); l.money = RENT; expect(payRent(l, { month: 1, half: 'night', minutes: 0 })).toBe(true); expect([l.money, l.rent.due]).toEqual([0, 0]); });
  it('never ends because of points: twelve costs a day and goes back to six', () => { const l = newLife(), when = { month: 1, half: 'night' as const, minutes: 0 }; for (let i = 0; i < 3; i++) offend(l, '41 in a 20', when); expect(l.points).toBe(9); expect(offend(l, '41 in a 20', when)!.text).toMatch(/twelve points/); expect(l.points).toBeLessThan(POINTS_LIMIT); });
  it('sends you on a course first, then fines you, then runs out of envelopes', () => { const l = newLife(), when = { month: 1, half: 'night' as const, minutes: 0 }; expect([0, 1, 2, 3, 4].map((n) => offend(l, 'x', when, n)?.pence ?? null)).toEqual([-COURSE, -FINE, null, null, null]); expect(l.points).toBe(3); });
  it('sends the rent man round after three shifts', () => { const l = newLife(), when = { month: 1, half: 'night' as const, minutes: 0 }; settle(l, when); settle(l, when); expect(rentMan(l, when)).toBe(0); settle(l, when); const m = l.money; expect(rentMan(l, when)).toBe(RENT * 3); expect([l.money, l.rent.due]).toEqual([m - RENT * 3, 0]); });
  it('lets nobody sink for good', () => { const l = newLife(), when = { month: 1, half: 'night' as const, minutes: 0 }; l.money = -99999; expect(whipRound(l, when)).toBe(99999 + SLATE); expect(l.money).toBe(SLATE); expect(whipRound(l, when)).toBe(0); });
  it('sells upgrades in order, for money', () => { const l = newLife(), discs = UPGRADES.find((u) => u.id === 'discs')!; expect(upgradeState(l, discs)).toBe('later'); l.chapters = Array(5).fill({}) as never; expect(upgradeState(l, discs)).toBe('first'); l.upgrades = ['pads']; expect(upgradeState(l, discs)).toBe('dear'); l.money = 1e6; expect(upgradeState(l, discs)).toBe('ready'); expect(tuningOf(l).brakes).toBe(1.2); l.upgrades.push('discs'); expect(tuningOf(l).brakes).toBe(1.42); });
  it('keeps a short ledger', () => { const l = newLife(); for (let i = 0; i < 500; i++) post(l, { month: 1, half: 'day', minutes: 0, kind: 'tip', text: 't', pence: 1 }); expect(l.ledger.length).toBeLessThan(300); expect(l.money).toBe(4500); });
});

describe('streets', () => {
  it('are learned once, survive a save, and outlive a new map by name', () => {
    const s = new Streets(map), names: string[] = []; for (const e of map.graph.edges.slice(0, 20)) { const n = s.learn(e.id); if (n) names.push(n); } expect(new Set(names).size).toBe(names.length); expect(s.learn(0)).toBeNull(); expect(s.share).toBeGreaterThan(0.1);
    const again = new Streets(map, s.save()); expect(again.count).toBe(s.count); expect(again.share).toBeCloseTo(s.share, 6); for (let i = 0; i < map.graph.edges.length; i++) expect(again.has(i)).toBe(s.has(i));
    const other = new Streets(map, { ...s.save(), map: 'last year' }); expect(other.share).toBe(0); expect(other.knows(names[0])).toBe(true);
  });
});

describe('saves', () => {
  const full = () => { const d = newSave(7); d.life.money = 12345; d.life.flags = { crystal_goodnight: 'told', "it's": 'naïve £5 — “ok” 🚕' }; d.at = 'hut'; d.month = 4; return d; };
  it('come back as they went in', () => { const box = new SaveBox(new Memory()); expect(box.load().state).toBe('new'); const d = full(); box.save(d); expect(box.load()).toEqual({ data: d, state: 'ok' }); });
  it('fall back to the copy before when the last one is damaged', () => { const m = new Memory(), box = new SaveBox(m), d = full(); box.save(d); d.life.money = 99; box.save(d); const [k] = [...m.m].find(([, v]) => v.includes('"money":99'))!; for (const broken of [m.get(k)!.slice(0, 300), '', '{}', m.get(k)!.replace('"money":99', '"money":99999')]) { m.set(k, broken); const r = new SaveBox(m).load(); expect(r.data!.life.money).toBe(12345); expect(r.state).toBe(broken ? 'older' : 'ok'); } });
  it('say so when nothing can be read, and keep the remains', () => { const m = new Memory(); m.set(`${SLUG}-auto-a`, 'garbage garbage garbage garbage'); expect(new SaveBox(m).load().state).toBe('lost'); expect(m.get(`${SLUG}-broken`)).toContain('garbage'); });
  it('carry on when there is no room', () => { const m = new Memory(); m.full = true; expect(new SaveBox(m).save(full())).toBe(false); });
  it('fill in anything missing or of the wrong kind', () => { const m = new Memory(), box = new SaveBox(m), d = full() as unknown as Record<string, unknown>; delete (d.life as Record<string, unknown>).upgrades; (d.life as Record<string, unknown>).points = 'lots'; d.shift = { month: 'x' }; box.save(d as never); const r = box.load().data!; expect(r.life.upgrades).toEqual([]); expect(r.life.points).toBe(0); expect(r.shift).toBeNull(); expect(r.life.money).toBe(12345); });
  it('travel as text, spaces, line breaks and all', () => { const d = full(), text = exportText(d); expect(text).toMatch(/^[A-Z]+1:[\w-]+$/); expect(importText(` ${text.replace(/(.{60})/g, '$1\n')} `)).toEqual(d); for (const bad of ['', 'hello', text.slice(0, -9), text.replace(/.(.{5})$/, '!$1'), `${text.slice(0, 40)}A${text.slice(41)}`]) expect(importText(bad)).toBeNull(); });
  it('from before the sat-nav had the last word still open, in the middle of a fare too', () => {
    const d = JSON.parse(JSON.stringify(full())) as Record<string, any>, was = 'other'; d.version = 1; d.shift = { mode: 'story', month: 4, half: 'night', slot: 1, stage: 'fare', takings: 900, tips: 100, fares: 1, [`${was}Beaten`]: 1, cab: { x: 1, z: 2, heading: 0 }, clock: { month: 4, day: 3, weekday: 5, minutes: 1300 }, weather: 'rain', seconds: 60, learned: 0, letters: 0, receipts: 1,
      fare: { other: { seconds: 200, metres: 1500 }, aims: [{ kind: `beat-${was}`, text: 'Beat it' }, { kind: 'follow', vehicle: was, text: 'Follow that' }, { kind: 'follow', vehicle: 'van', text: 'Follow that van' }], plan: { kind: 'story', stolen: false } } };
    d.life[was] = [1, 2, 3]; d.life.rides = { t: { month: 3, half: 'day', outcome: 'paid', fare: 900, tip: 100, seconds: 190, [`${was}Seconds`]: 200, goals: [] } }; d.life.runs = [{ date: '2026-12-27', seconds: 300, [`${was}Seconds`]: 310, tries: 2 }]; d.life.chapters = [{ month: 3, half: 'day', takings: 1, kept: 0, fares: 1, [`${was}Beaten`]: 1 }]; delete d.life.stats.satnavBeaten; d.life.stats[`${was}Beaten`] = 4;
    const m = new Memory(); new SaveBox(m).save(d as never); const { data: r, state } = new SaveBox(m).load(); expect(state).toBe('ok'); expect(r!.version).toBe(2); expect(r!.life.money).toBe(12345); expect(r!.life.stats.satnavBeaten).toBe(4); expect(r!.life.rides.t.satnavSeconds).toBe(200); expect(r!.life.runs[0]).toEqual({ date: '2026-12-27', seconds: 300, satnavSeconds: 310, tries: 2 }); expect(r!.life.chapters[0].satnavBeaten).toBe(1); expect(r!.shift!.satnavBeaten).toBe(1);
    expect(r!.shift!.fare!.said).toEqual({ seconds: 200, metres: 1500 }); expect(r!.shift!.fare!.aims.map((g) => ('vehicle' in g ? g.vehicle : g.kind))).toEqual(['beat-satnav', 'cab', 'van']); expect(Object.keys(r!.life)).not.toContain(was); expect(r!.life).toMatchObject({ rides: { t: { seconds: 190 } } });
  });
  it('from a newer game are left alone', () => { const m = new Memory(), box = new SaveBox(m), d = full(); d.version = 99; box.save(d); expect(open(m.get(`${SLUG}-auto-a`))).toBeNull(); });
});

describe("tonight's run", () => {
  it('is the same for everybody, and different tomorrow', () => { const a = tonightsRun(map, '2026-12-27'), b = tonightsRun({ ...map, places: [...map.places].reverse() }, '2026-12-27'); expect([a.from.id, a.to.id, a.weather, a.start, a.satnav]).toEqual([b.from.id, b.to.id, b.weather, b.start, b.satnav]); expect(new Set(Array.from({ length: 20 }, (_, i) => { const r = tonightsRun(map, `2027-03-${String(i + 1).padStart(2, '0')}`); expect(r.from).not.toBe(r.to); return `${r.from.id} ${r.to.id} ${r.weather} ${r.start}`; })).size).toBeGreaterThan(14); });
  it('makes a short text to share', () => { const r = tonightsRun(map, '2026-12-27'), t = shareText(r, { seconds: r.satnav - 30, metres: 900, wrongTurns: 1, savoys: 2, knocks: 0, cameras: 0, tries: 1, streak: 3 }, 'https://example.org'); expect(t).toContain('Run 3'); expect(t).toContain('Beat the sat-nav by 0:30'); expect(t).toContain('2 Savoy turns'); expect(t.split('\n').length).toBeLessThanOrEqual(7); });
});

it('compares with what the sat-nav said', () => {
  const a = map.place('station').stop, b = map.place('hospital').stop, legs = [{ edge: a.edge, t: a.t }, { edge: b.edge, t: b.t }], day = satnavSeconds(map, legs, { minutes: 510, weekday: 2 }, 'clear'), night = satnavSeconds(map, legs, { minutes: 120, weekday: 2 }, 'clear');
  expect(day.seconds!).toBeGreaterThan(night.seconds!); expect(satnavSeconds(map, legs, { minutes: 120, weekday: 2 }, 'snow').seconds!).toBeGreaterThan(night.seconds! * 1.2); expect(compare(night, night.seconds! - 20).won).toBe(true); expect(compare(night, night.seconds! + 20).won).toBe(false); expect(compare({ seconds: null, metres: 0 }, 500)).toMatchObject({ won: true });
});
it('picks street fares for the moment', () => { const w = { shift: ['night' as const], weather: ['rain' as const, 'storm' as const], months: [], hours: [], weekend: false }, m = { month: 1, half: 'night' as const, minutes: 1300, weekday: 2, weather: 'rain', flags: {} }; expect(suits(w, m)).toBe(true); expect(suits(w, { ...m, weather: 'clear' })).toBe(false); expect(suits(w, { ...m, half: 'day' })).toBe(false); expect(suits({ ...w, months: [6] }, m)).toBe(false); expect(suits({ ...w, weekend: true }, m)).toBe(false); expect(suits({ ...w, weekend: true }, { ...m, weekday: 5 })).toBe(true); });
it('knows how well the cab is parked', () => { const p = map.place('hospital').stop, k = kerbSide(map, { x: p.x, y: p.y, z: p.z, heading: p.heading })!; expect(k.withTraffic).toBe(true); expect(k.gap).toBeLessThan(2.3); expect(kerbSide(map, { x: p.x, y: p.y, z: p.z, heading: p.heading + Math.PI })!.withTraffic).toBe(false); expect(kerbSide(map, { x: 5000, y: 0, z: 0, heading: 0 })).toBeNull(); });
it('knows where the map runs out', () => { const sq = { playable: [{ x: 0, z: 0 }, { x: 500, z: 0 }, { x: 500, z: 500 }, { x: 0, z: 500 }] }; expect(inside(sq, 250, 250)).toBe(true); expect(inside(sq, 20, 250)).toBe(false); expect(inside(sq, 600, 250)).toBe(false); });
it('tells listeners only about real changes', () => { const s = createStore({ a: 1, b: 2 }), seen: number[] = [], off = s.subscribe((n) => seen.push(n.a)); s.set({ a: 1 }); s.set({ a: 3 }); off(); s.set({ a: 4 }); expect(seen).toEqual([3]); });
