import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { WeatherPreset } from '../../contracts';
import { createRng } from '../../sim/rng';
import { weekdayOf } from '../../sim/clock';
import { CAST, ITEMS, REMARKS, SCRIPTS } from './content';
import { guessSeconds, linesOf, parseRadio, STATIONS, type StationId } from './format';
import { fits, Programme, type Heard, type RecordSegment, type Segment, type Track, type World } from './programme';
import { voiceBank } from './player';
import { FARES, PATIENCE, Requests } from './requests';
import { crackle, hiss, isMade, loopable, makeSound, river, sweep } from './sfx';
import { DIAL, metresToRiver, PLACES, reception, STATION } from './stations';
import { hoursSinceHigh, tideAt } from './tide';
import { readRadio, voiceList } from '../../../tools/audio/radio/voices';

const world = (o: Partial<World> & { month?: number; hour?: number } = {}): World => { const month = o.month ?? 3, day = 12; return { clock: { month, day, weekday: weekdayOf(month, day), minutes: (o.hour ?? 21) * 60 }, weather: 'cloudy', flags: {}, at: { x: 0, z: 0 }, busy: false, ...o }; };
/** Five made-up records a station, so the timing can be tested without the real ones. */
const fake = (id: StationId): Track[] => [0, 1, 2, 3, 4].map((i) => ({ id: `${id}-${i}`, station: id, title: `T${i}`, by: 'x', file: `${id}-${i}.m4a`, seconds: 80 + i * 7, intro: 6, outro: 70 + i * 7, bpm: 130 + i * 2, beat: 0.2, sung: i === 1 ? [[20, 40]] : [] }));
const station = (id: StationId, heard: Heard = {}, seed = 1, tracks = fake(id)): Programme => new Programme({ station: STATION[id], items: ITEMS.filter((x) => x.station === id), tracks, seed, heard, seconds: (s) => guessSeconds(s.line) });
/** Plays a station and gives back everything that went out, in order. Talk counts as heard when it ends, as in the player. */
function listen(p: Programme, seconds: number, w: (t: number) => World, heard: Heard = {}): Segment[] {
  const out = new Map<number, Segment>(), done = new Set<number>();
  for (let t = 0; t < seconds; t += 0.25) {
    p.plan(t, w(t));
    for (const s of p.segments) { if (s.at <= t + 0.25) out.set(s.key, s); if (s.kind === 'talk' && s.until <= t && !done.has(s.key)) { done.add(s.key); const id = `${s.item.station}.${s.item.id}`; heard[id] = (heard[id] ?? 0) + 1; } }
  }
  return [...out.values()].sort((a, b) => a.at - b.at);
}

describe('what is written', () => {
  it('reads without a single complaint', () => { for (const s of SCRIPTS) expect(s.problems, s.station).toEqual([]); expect(REMARKS.problems).toEqual([]); });
  it('is enough to fill a year', () => { expect(ITEMS.length).toBeGreaterThanOrEqual(150); for (const id of STATIONS) for (let m = 1; m <= 12; m++) expect(ITEMS.some((x) => x.station === id && x.once && x.when.months?.length === 1 && x.when.months[0] === m), `${id} month ${m}`).toBe(true); });
  it('has a person behind every voice, and a use for every person', () => { const used = new Set([...linesOf(ITEMS), ...[...REMARKS.ask, ...REMARKS.thanks, ...REMARKS.sulk].map((r) => r.line)].map((l) => l.speaker)); for (const id of used) expect(CAST[id], id).toBeDefined(); for (const id of Object.keys(CAST)) expect(used.has(id), id).toBe(true); });
  it('names every line once', () => { const by = new Map<string, string>(); for (const l of linesOf(ITEMS)) { const was = by.get(l.id); if (was) expect(was).toBe(l.text); by.set(l.id, l.text); } });
  it('has given the voice team the latest words (node tools/run.mjs tools/audio/radio/cli.ts lines)', () => expect(JSON.parse(readFileSync('content/radio/lines.json', 'utf8'))).toEqual(JSON.parse(JSON.stringify(voiceList(readRadio())))));
  it('only sends people to records and places that exist', () => { for (const x of ITEMS) { if (x.when.near) expect(PLACES[x.when.near.place], x.id).toBeDefined(); } });
  it('can all be heard by somebody', () => {
    const weathers: WeatherPreset[] = ['clear', 'cloudy', 'drizzle', 'rain', 'storm', 'fog', 'snow', 'heat', 'windy'];
    for (const x of ITEMS) {
      const all = Object.fromEntries(ITEMS.map((y) => [`${y.station}.${y.id}`, y.id === x.id ? 0 : 1])), flags = Object.fromEntries((x.when.needs ?? []).map((f) => [f.replace(/^!|=.*$/g, ''), !f.startsWith('!')])), at = x.when.near ? PLACES[x.when.near.place] : { x: 0, z: 0 }; let ok = false;
      for (let month = 1; month <= 12 && !ok; month++) for (let day = 1; day <= 31 && !ok; day += 3) for (let h = 0; h < 24 && !ok; h++) for (const weather of weathers) if (fits(x, { clock: { month, day, weekday: weekdayOf(month, day), minutes: h * 60 + 30 }, weather, flags, at, busy: false }, all)) { ok = true; break; }
      expect(ok, `${x.station}.${x.id}`).toBe(true);
    }
  });
  it('catches mistakes', () => { const bad = parseRadio('# station: fullbeam\n# cast: Bernie = bernie-coyle\n\n=== a ===\n# kind: shouting\n# hours: late\nRay: Hello.\nno name here\n~ sound("trombone")\n'); expect(bad.problems.map((p) => p.row)).toEqual([5, 6, 7, 8, 9]); });
});

describe('the running order', () => {
  for (const id of STATIONS) it(`${id} never stops, never talks over itself, and does not repeat itself for a while`, () => {
    const heard: Heard = {}, all = listen(station(id, heard), 3600, (t) => world({ hour: 20 + t / 900, weather: t > 1800 ? 'rain' : 'cloudy' }), heard); let busyUntil = 0, spoke = 0; const talks = all.filter((s) => s.kind === 'talk'), records = all.filter((s): s is RecordSegment => s.kind === 'record');
    for (const s of all) { expect(s.at - busyUntil, `gap before ${s.kind} at ${s.at.toFixed(1)}`).toBeLessThan(1.6); busyUntil = Math.max(busyUntil, s.until); }
    for (const t of talks) { expect(t.at, 'two people at once').toBeGreaterThanOrEqual(spoke); spoke = t.until; }
    for (let i = 1; i < records.length; i++) { expect(records[i].at, 'three records at once').toBeGreaterThanOrEqual(records[i - 2]?.until ?? 0); if (records[i].track.id === records[i - 1].track.id) expect(id).toBe('flat94'); }
    const last = new Map<string, number>(); for (const t of talks) { expect(t.at - (last.get(t.item.id) ?? -Infinity), t.item.id).toBeGreaterThan(240); last.set(t.item.id, t.at); }
    expect(talks.length).toBeGreaterThan(25);
  });
  it('says who it is first, and gets to this month’s story within a minute and a half', () => {
    for (const id of STATIONS) for (let seed = 1; seed <= 12; seed++) {
      const heard: Heard = {}, talks = listen(station(id, heard, seed), 95, () => world({ month: 6, hour: 21 }), heard).filter((s) => s.kind === 'talk');
      expect(talks[0].item.kind, id).toBe('jingle'); expect(talks[0].at).toBeLessThan(5); expect(talks.some((t) => t.item.once && t.item.when.months?.[0] === 6), `${id} seed ${seed}`).toBe(true);
    }
  });
  it('tells the year in order, each part once', () => {
    const heard: Heard = {}, told: string[] = [];
    for (let month = 1; month <= 12; month++) for (const s of listen(station('fullbeam', heard, month), 900, () => world({ month, hour: 20 }), heard)) if (s.kind === 'talk' && s.item.id.startsWith('hole-')) told.push(s.item.id);
    expect(told).toEqual(['hole-jan', 'hole-feb', 'hole-mar', 'hole-apr', 'hole-may', 'hole-jun', 'hole-jul', 'hole-aug', 'hole-sep', 'hole-oct', 'hole-nov', 'hole-dec', 'hole-dec-dennis']);
  });
  it('is still December at half past midnight on New Year’s Day', () => {
    const w: World = { ...world(), clock: { month: 1, day: 1, weekday: 6, minutes: 30 }, weather: 'snow' }, on = (station: string, id: string, heard: Heard = {}): boolean => fits(ITEMS.find((x) => x.station === station && x.id === id)!, w, heard);
    expect(on('smallhours', 'dec-egg', { 'smallhours.dec-happy': 1 })).toBe(true); expect(on('smallhours', 'jan-resolution')).toBe(false); expect(on('flat94', 'jan-aerial')).toBe(false);
  });
  it('keeps quiet while passengers are busy, and starts again after', () => {
    for (const id of STATIONS) { const talks = listen(station(id, { [`${id}.x`]: 1 }), 700, (t) => world({ busy: t > 60 && t < 400 })).filter((s) => s.kind === 'talk'); expect(talks.some((t) => t.at > 61 && t.at < 400), id).toBe(false); expect(talks.some((t) => t.at >= 400 && t.at < 470), id).toBe(true); }
  });
  it('finishes the introduction just as the record gets going', () => {
    const all = listen(station('smallhours', { 'smallhours.x': 1 }), 3600, () => world()); let hits = 0;
    for (const [i, s] of all.entries()) if (s.kind === 'record' && i && all[i - 1].kind === 'talk') { const t = all[i - 1]; expect(t.until - s.at).toBeLessThanOrEqual(s.track.intro + 0.01); if (t.until - s.at > 1) hits++; }
    expect(hits).toBeGreaterThan(5);
  });
  it('mixes on the beat, and never pitches a record further than a real one goes', () => {
    const r = listen(station('flat94', { 'flat94.x': 1 }), 2400, () => world()).filter((s): s is RecordSegment => s.kind === 'record');
    for (let i = 1; i < r.length; i++) {
      const [a, b] = [r[i - 1], r[i]]; expect(Math.abs(b.rate - 1)).toBeLessThanOrEqual(0.065); if (a.until - b.at < 5) continue;
      const beat = 60 / (a.track.bpm! * a.rate), down = b.at + b.track.beat! / b.rate, phase = ((down - a.at + (a.from - a.track.beat!) / a.rate) / beat) % 1; expect(60 / (b.track.bpm! * b.rate)).toBeCloseTo(beat, 6); void phase;
      expect(down).toBeCloseTo(a.over, 6);
    }
  });
  it('is the same every time for the same player', () => { const run = (seed: number): string => listen(station('foreshore', {}, seed), 600, () => world()).map((s) => (s.kind === 'talk' ? s.item.id : s.track.id)).join(); expect(run(4)).toBe(run(4)); expect(run(4)).not.toBe(run(5)); });
  it('waits for a late recording, and moves everything after it along', () => { const p = station('fullbeam'); p.plan(0, world()); const [a, b] = p.segments, was = [a.at, b.at]; p.slip(a.key, 0.5); expect([a.at, b.at]).toEqual(was.map((x) => x + 0.5)); if (a.kind === 'talk') expect(a.cues[0].at).toBeCloseTo(a.at, 6); });
  it('plays records and nothing else before anybody has recorded the words', () => { const p = new Programme({ station: STATION.fullbeam, items: ITEMS.filter((x) => x.station === 'fullbeam'), tracks: fake('fullbeam'), seed: 1, heard: {}, seconds: () => null }), all = listen(p, 900, () => world()); expect(all.every((s) => s.kind === 'record')).toBe(true); expect(all.length).toBeGreaterThan(8); });
});

describe('stings', () => {
  const sting = { id: 's', station: 'fullbeam', file: 's.m4a', seconds: 6, speak: 3.5 }, make = (seconds: (l: { line: { text: string } }) => number | null): Programme => new Programme({ station: STATION.fullbeam, items: ITEMS.filter((x) => x.station === 'fullbeam'), tracks: fake('fullbeam'), stings: [sting], seed: 1, heard: {}, seconds });
  it('come first, with the voice over the end', () => { const p = make(() => 2); p.plan(0, world()); const t = p.segments[0]; expect(t.kind).toBe('talk'); if (t.kind !== 'talk') return; expect(t.cues[0].step.kind).toBe('sting'); expect(t.cues[1].at - t.at).toBeCloseTo(3.5, 6); expect(t.until - t.at).toBeGreaterThanOrEqual(6); });
  it('do not come round every other minute while there is only the tune', () => { const at = listen(make(() => null), 1800, () => world()).filter((s) => s.kind === 'talk').map((s) => s.at); expect(at.length).toBeGreaterThan(2); for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1]).toBeGreaterThan(280); });
  it('say who the station is even before anybody has recorded a word', () => { const all = listen(make(() => null), 900, () => world()); const talks = all.filter((s) => s.kind === 'talk'); expect(talks.length).toBeGreaterThan(1); for (const t of talks) expect(t.cues.map((c) => c.step.kind)).toEqual(['sting']); });
});

describe('the voice team’s recordings', () => {
  it('are found by line id, and count as not recorded until they are there', () => { const b = voiceBank({ clips: { 'radio-flat94.dex.1': { s: 2.5, m: '' } } }, 'v/'); expect(b.seconds('radio-flat94.dex.1')).toBe(2.5); expect(b.seconds('radio-flat94.dex.2')).toBeNull(); expect(b.url('radio-flat94.dex.1')).toBe('v/radio-flat94.dex.1.webm'); expect(b.phoned).toBe(true); });
});

describe('the river and the dial', () => {
  it('has two tides a day, an hour or so later each day', () => {
    let highs = 0, was = tideAt({ month: 5, day: 10, minutes: 0 }); for (let m = 5; m < 1440 * 7; m += 5) { const t = tideAt({ month: 5, day: 10 + Math.floor(m / 1440), minutes: m % 1440 }); if (t === 'high' && was !== 'high') highs++; was = t; }
    expect(highs).toBeGreaterThanOrEqual(13); expect(highs).toBeLessThanOrEqual(14);
    // Springs: around new moon, high water at London Bridge is in the early afternoon. New moon is on 6 May 2027.
    const noonish = hoursSinceHigh({ month: 5, day: 7, minutes: 15 * 60 }); expect(Math.min(noonish, 12.42 - noonish)).toBeLessThan(1.5);
  });
  it('loses the pirates as you drive away, and the mudlarks as you leave the river', () => {
    expect(reception(STATION.flat94, PLACES.elephant)).toBe(1); expect(reception(STATION.flat94, { x: -2600, z: -1800 })).toBeLessThan(0.6); expect(reception(STATION.fullbeam, { x: -2600, z: -1800 })).toBe(1);
    expect(metresToRiver(PLACES['trig-lane'])).toBeLessThan(250); expect(reception(STATION.foreshore, { x: 480, z: 300 })).toBeGreaterThan(0.9); expect(reception(STATION.foreshore, { x: -1500, z: -1900 })).toBeLessThan(0.8);
  });
  it('is in order', () => expect(DIAL.map((s) => s.mhz)).toEqual([87.9, 90.7, 94.2, 97.7, 102.9]));
});

describe('passengers', () => {
  const start = { on: true, station: 'minuet' as StationId, volume: 0.6 };
  const ride = (seed: number, obey: boolean): string[] => { const r = new Requests(REMARKS, createRng(seed)), dial = { ...start }, out: string[] = []; r.board(FARES[seed % 4], 0); for (let t = 0; t < 120; t += 0.5) { const e = r.update(dial, true, t); if (!e) continue; out.push(e.kind); expect(e.kind !== 'ask' || e.line).toBeTruthy(); if (e.kind === 'ask' && obey) { if (e.want === 'off') dial.on = false; else if (e.want === 'louder') dial.volume = 0.9; else dial.station = e.want === 'change' ? 'foreshore' : (e.want as StationId); } } return out; };
  it('ask about half the time, and say thank you when they get it', () => { const all = Array.from({ length: 200 }, (_, i) => ride(i, true)); const asked = all.filter((r) => r.length); expect(asked.length).toBeGreaterThan(70); expect(asked.length).toBeLessThan(130); for (const r of asked) expect(r).toEqual(['ask', 'thanks']); });
  it('sulk when they do not', () => { for (const r of Array.from({ length: 60 }, (_, i) => ride(i, false))) if (r.length) expect(r).toEqual(['ask', 'sulk']); expect(PATIENCE).toBeGreaterThan(10); });
  it('hold their tongue while somebody is talking', () => { const r = new Requests(REMARKS, createRng(2)); r.asked('off', start, 0); expect(r.update({ ...start, on: false }, false, 5)).toBeNull(); expect(r.update({ ...start, on: false }, true, 6)?.kind).toBe('thanks'); });
});

describe('sounds made from nothing', () => {
  const sr = 32000, peak = (x: Float32Array): number => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  it('are clean: finite, not too loud, and start and end at rest', () => { for (const s of ['beep', 'line-drop', 'splash', 'door', 'knock', 'airhorn', 'shingle'] as const) { expect(isMade(s)).toBe(true); const x = makeSound(s, sr); expect(x.every(Number.isFinite), s).toBe(true); expect(peak(x)).toBeLessThanOrEqual(0.85); expect(peak(x)).toBeGreaterThan(0.1); expect(Math.abs(x.at(-1)!), s).toBeLessThan(0.02); } for (const x of [sweep(sr, 11), crackle(sr, 0.5, 5)]) { expect(x.every(Number.isFinite)).toBe(true); expect(peak(x)).toBeLessThan(0.9); } });
  it('loop without a join', () => { for (const x of [hiss(sr, 1), river(sr, 3)]) { let step = 0; for (let i = 1; i < x.length; i++) step = Math.max(step, Math.abs(x[i] - x[i - 1])); expect(Math.abs(x[0] - x.at(-1)!)).toBeLessThanOrEqual(step); } const flat = loopable(new Float32Array(1000).fill(0.5), 100, 2); expect(flat.length).toBe(800); });
});

describe('the files', () => {
  const dir = 'public/audio/radio', list = `${dir}/manifest.json`, tracks = existsSync(list) ? (JSON.parse(readFileSync(list, 'utf8')) as { tracks: Track[] }).tracks : [];
  it.runIf(tracks.length)('are all there, and small, with sensible marks', () => {
    let bytes = 0;
    for (const t of tracks) { const size = statSync(`${dir}/${t.file}`).size; bytes += size; expect(size, t.id).toBeLessThan(1.4e6); expect(t.intro, t.id).toBeLessThan(t.outro); expect(t.outro, t.id).toBeLessThan(t.seconds); expect(STATIONS, t.id).toContain(t.station); }
    expect(bytes).toBeLessThan(17e6); expect(new Set(tracks.map((t) => t.id)).size).toBe(tracks.length);
  });
  // Until the last of the records is in, a station may be short of them. After that, never again.
  it.runIf(tracks.length >= 20)('are enough for every station, and every record somebody introduces is there', () => {
    for (const id of STATIONS) { const min = tracks.filter((t) => t.station === id).reduce((s, t) => s + t.seconds, 0) / 60; expect(min, id).toBeGreaterThan(4.5); expect(min, id).toBeLessThan(9.5); }
    for (const x of ITEMS) if (x.track) expect(tracks.some((t) => t.id === x.track && t.station === x.station), `${x.station}.${x.id} introduces ${x.track}`).toBe(true);
  });
});
