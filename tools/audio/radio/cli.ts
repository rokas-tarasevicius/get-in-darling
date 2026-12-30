/**
 * The radio's words, from the command line.
 *
 *   node tools/run.mjs tools/audio/radio/cli.ts check                      mistakes in content/radio, with row numbers
 *   node tools/run.mjs tools/audio/radio/cli.ts lines                      writes content/radio/lines.json for whoever records them
 *   node tools/run.mjs tools/audio/radio/cli.ts listen flat94 --month 4 --hour 22 --weather rain --minutes 10
 *                                                                          reads out what a player would hear
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import type { WeatherPreset } from '../../../src/contracts';
import { guessSeconds, linesOf, STATIONS, type StationId } from '../../../src/audio/radio/format';
import { Programme, type Heard, type Track } from '../../../src/audio/radio/programme';
import { STATION } from '../../../src/audio/radio/stations';
import { weekdayOf } from '../../../src/sim/clock';
import { DIR, readRadio, voiceList } from './voices';

const argv = process.argv.slice(2), opt = (k: string, or: string): string => { const i = argv.indexOf(`--${k}`); return i < 0 ? or : argv[i + 1]; };
const radio = readRadio(), { scripts, requests, cast } = radio, who = new Map(cast.map((c) => [c.id, c])), clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function check(): void {
  let bad = 0; for (const s of [...scripts, { file: `${DIR}/requests.txt`, problems: requests.problems }]) for (const p of s.problems) { bad++; console.log(`error ${s.file}:${p.row}  ${p.text}`); }
  for (const s of scripts) for (const l of linesOf(s.items)) if (!who.has(l.speaker)) { bad++; console.log(`error ${s.file}  ${l.speaker} is not in cast.json`); }
  for (const s of scripts) { const all = linesOf(s.items), sec = all.reduce((n, l) => n + guessSeconds(l), 0); console.log(`${STATION[s.station].name.padEnd(16)} ${String(s.items.length).padStart(3)} items  ${String(all.length).padStart(3)} lines  about ${clock(sec)} of talk`); }
  console.log(`${'Passengers'.padEnd(16)} ${requests.ask.length + requests.thanks.length + requests.sulk.length} remarks`); process.exitCode = bad ? 1 : 0;
}
function listen(id: StationId): void {
  const month = Number(opt('month', '4')), hour = Number(opt('hour', '21')), weather = opt('weather', 'cloudy') as WeatherPreset, seconds = Number(opt('minutes', '8')) * 60, list = 'public/audio/radio/manifest.json';
  const tracks = existsSync(list) ? (JSON.parse(readFileSync(list, 'utf8')) as { tracks: Track[] }).tracks : [0, 1, 2, 3, 4].map((i) => ({ id: `${id}-${i}`, station: id, title: `Record ${i + 1}`, by: 'nobody yet', file: '', seconds: 80 + 6 * i, intro: 7, outro: 72 + 6 * i, bpm: 130, beat: 0 }));
  const heard: Heard = Object.fromEntries(scripts.flatMap((s) => s.items.filter((x) => x.once && x.when.months?.every((m) => m < month)).map((x) => [`${s.station}.${x.id}`, 1])));
  const p = new Programme({ station: STATION[id], items: scripts.find((s) => s.station === id)!.items, tracks: tracks.filter((t) => t.station === id), seed: Number(opt('seed', '1')), heard, seconds: (s) => guessSeconds(s.line) }), out = new Set<number>(), done = new Set<number>();
  for (let t = 0; t < seconds; t += 0.25) {
    p.plan(t, { clock: { month, day: 12, weekday: weekdayOf(month, 12), minutes: (hour * 60 + t / 15) % 1440 }, weather, flags: {}, at: { x: 0, z: 0 }, busy: false });
    for (const s of p.segments) {
      if (s.kind === 'talk' && s.until <= t && !done.has(s.key)) { done.add(s.key); heard[`${id}.${s.item.id}`] = (heard[`${id}.${s.item.id}`] ?? 0) + 1; }
      if (s.at > t || out.has(s.key)) continue; out.add(s.key);
      if (s.kind === 'record') console.log(`\n${clock(s.at)}  ~~~ ${s.track.title}, ${s.track.by}${s.from ? ` (from ${clock(s.from)})` : ''} ~~~`);
      else { console.log(`\n${clock(s.at)}  [${s.item.id}]`); for (const q of s.cues) console.log(q.step.kind === 'line' ? `      ${(who.get(q.step.line.speaker)?.name ?? q.step.line.speaker).toUpperCase()}${q.step.line.emotion === 'neutral' ? '' : ` (${q.step.line.emotion})`}: ${q.step.line.text}` : `      * ${q.step.kind === 'sting' ? 'the station’s tune' : q.step.sound} *`); }
    }
  }
}
switch (argv[0]) {
  case 'lines': writeFileSync(`${DIR}/lines.json`, `${JSON.stringify(voiceList(radio), null, 1)}\n`); console.log(`${DIR}/lines.json: ${voiceList(radio).lines.length} lines`); break;
  case 'listen': listen((STATIONS as readonly string[]).includes(argv[1]) ? (argv[1] as StationId) : 'fullbeam'); break;
  default: check();
}
