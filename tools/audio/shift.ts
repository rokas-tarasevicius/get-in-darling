/**
 * A whole shift, as a player would hear it: the real rules, the stories with their recorded voices, the street, the weather and the radio, with
 * somebody else at the wheel, played into one long recording faster than life. `tools/audio/shift.mjs` runs it in Chrome.
 */
import { Bot } from '../../src/app/bot';
import { Sound } from '../../src/app/sound';
import { openStorage } from '../../src/app/storage';
import type { GameAudio } from '../../src/audio';
import { LoopVoice } from '../../src/audio/rig';
import { GameController, type Half } from '../../src/game';
import { httpSource, loadSimMap } from '../../src/map';
import { createPeople } from '../../src/sim/people';
import { createTraffic } from '../../src/sim/traffic';
import { createSimWorld } from '../../src/sim/world';
import { loadLibrary } from '../../src/story';
import { DEFAULTS } from '../../src/ui/settings';
import { createCameraRig, type CameraMode } from '../../src/view/camera/rig';

export interface ShiftOptions {
  month: number; half: Half; /** Real seconds, across as many shifts as fit. */ seconds: number; seed?: number; hails?: number; /** Cruise from this minute of the day instead. */ cruise?: number; weather?: string;
  /** Seconds on each station, or 0 for no radio. */ radio?: number; /** Only this one. */ station?: string; camera?: CameraMode; /** Seconds at which the player opens a menu for four seconds. */ pauses?: number[]; quiet?: boolean; rate?: number; /** Begin after work: in the hut, or at the arch. */ start?: 'hut' | 'arch'; /** Where to begin, a place on the map. */ at?: string; /** Straight to one ride. */ ride?: string;
}
/** What is written down thirty times a second. dB are RMS over the last forty milliseconds: `all` of everything, the others of what ears make words out of, 250 Hz and up. */
export const COLUMNS = ['t', 'all', 'voices', 'radio', 'world', 'story', 'talking', 'line', 'dj', 'record', 'inside', 'roof', 'rain', 'speed', 'phase', 'ride', 'playing', 'paused'] as const;
const PHASES = ['title', 'driving', 'hut', 'cruise-end', 'run-end', 'year-end'], PICTURES = 30;
type Private = { desk: { fade: GainNode; radioGain: { p: AudioParam }; ride: number }; rig: { playing: number }; engine: GameAudio; radio: import('../../src/audio/radio').Radio | null };

let out: AudioBuffer | null = null;
/** Interleaved 16-bit samples from one second to another, as base64. */
export function take(from: number, to: number): string {
  const b = out!, i0 = Math.floor(from * b.sampleRate), n = Math.min(b.length, Math.floor(to * b.sampleRate)) - i0; if (n <= 0) return '';
  const l = b.getChannelData(0), r = b.getChannelData(1), s = new Int16Array(n * 2); for (let i = 0; i < n; i++) { s[2 * i] = Math.round(l[i0 + i] * 32767); s[2 * i + 1] = Math.round(r[i0 + i] * 32767); }
  const bytes = new Uint8Array(s.buffer); let t = ''; for (let i = 0; i < bytes.length; i += 32768) t += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(t);
}

export async function shift(o: ShiftOptions): Promise<{ rate: number; seconds: number; track: number[][]; events: [number, string, string, number?][]; notes: Record<string, unknown> }> {
  const rate = o.rate ?? 48000, seed = o.seed ?? 7, ctx = new OfflineAudioContext(2, Math.round(o.seconds * rate), rate); let r = seed * 7919; Math.random = () => (r = (Math.imul(r, 1103515245) + 12345) & 0x7fffffff) / 2147483648;
  // Everything is given the time to arrive, as if the line were fast: the clock here does not run while a file is on its way.
  let owed = 0; const real = window.fetch.bind(window); window.fetch = async (...a) => { owed++; try { const q = await real(...a), body = await q.arrayBuffer(); return new Response(body, { status: q.status, headers: q.headers }); } finally { owed--; } };
  const decode = BaseAudioContext.prototype.decodeAudioData; BaseAudioContext.prototype.decodeAudioData = function (...a: Parameters<typeof decode>) { owed++; const p = decode.apply(this, a) as Promise<AudioBuffer>; void p.then(() => owed--, () => owed--); return p; };
  const breathe = (): Promise<void> => new Promise((go) => setTimeout(go, 0)), settle = async (): Promise<void> => { await breathe(); for (let i = 0; owed > 0 && i < 2000; i++) await breathe(); };

  const base = new URL('../map/', location.href).href, [map, library] = await Promise.all([loadSimMap(httpSource(base)), loadLibrary()]), world = createSimWorld({ map, seed, traffic: createTraffic, people: createPeople, density: { traffic: 1, people: 1 } });
  const storage = openStorage(() => null), sound = new Sound({ storage, ctx }), inner = sound as unknown as Private; await sound.load(); sound.apply({ ...DEFAULTS, quiet: !!o.quiet });
  const game = new GameController({ world, library, storage, seed, url: '', today: () => '2027-01-01', duration: (l) => sound.seconds(l.id) }); sound.attach(game); await sound.loadRest(seed); sound.attach(game);
  const engine = inner.engine, radio = inner.radio, desk = engine.desk as unknown as Private['desk'], rig = createCameraRig(map), bot = new Bot(game, { seed, hails: o.hails ?? 3 }); bot.on = true;

  const now = (): number => +ctx.currentTime.toFixed(2), events: [number, string, string, number?][] = [], note = (kind: string, what: string, n?: number): void => void events.push(n === undefined ? [now(), kind, what] : [now(), kind, what, n]);
  for (const key of ['shot', 'hold'] as const) { const play = engine.rig[key].bind(engine.rig); engine.rig[key] = (name, q) => { const s = play(name, q); note(s ? 'shot' : 'not', s?.name ?? name, Math.round(q.level)); return s; }; }
  const set = LoopVoice.prototype.set, was = new WeakMap<LoopVoice, string>(), going = new Set<LoopVoice>(); LoopVoice.prototype.set = function (...a) { set.apply(this, a); if (this.on) going.add(this); else going.delete(this); const is = this.on ? this.name : '', before = was.get(this) ?? ''; if (before !== is) { if (before && is) note('loop off', before); was.set(this, is); note(is ? 'loop' : 'loop off', is || before, Math.round(this.asked)); } };
  game.on('sound', (e) => note('cue', `${e.name}${e.on === undefined ? '' : e.on ? ' on' : ' off'}`)); game.on('phase', (e) => note('phase', e.phase)); game.on('receipt', (q) => note('receipt', `${q.kind} ${q.outcome}`)); game.on('jump', (j) => note('jump', `${j.from} to ${j.to}`)); game.on('trouble', (q) => note('trouble', q.what));
  radio?.on('station', (d) => note('radio', `${d.on ? d.name : 'off'}: ${d.text}`)); radio?.on('caption', (c) => note('dj', `${c.name}: ${c.text}`, +c.seconds.toFixed(1))); radio?.on('remark', (q) => note('remark', `${q.kind} ${q.want}: ${q.line?.text ?? '-'}`));

  const ear = (n: AudioNode, words = true): (() => number) => { const a = ctx.createAnalyser(), w = new Float32Array(2048), f = ctx.createBiquadFilter(); a.fftSize = 2048; a.smoothingTimeConstant = 0; f.type = 'highpass'; f.frequency.value = 250; f.channelCount = 2; f.channelCountMode = 'explicit'; if (words) n.connect(f).connect(a); else n.connect(a); return () => { a.getFloatTimeDomainData(w); let e = 0; for (const x of w) e += x * x; return 10 * Math.log10(e / w.length + 1e-10); }; };
  const ears = { all: ear(engine.desk.end, false), voices: ear(engine.desk.voices), radio: ear(engine.desk.radio), world: ear(desk.fade), story: ear(engine.desk.story) }, track: number[][] = [], round = (v: number): number => Math.round(v * 10) / 10;
  if (o.cruise !== undefined) game.startCruise({ month: o.month, minutes: o.cruise, weather: o.weather as never }); else if (o.ride) game.startRide(o.ride); else game.startChapter(o.month, o.half);
  if (o.start) { const g = game as unknown as { data: { at: string; shift: unknown }; setPhase: unknown }; g.data.at = 'hut'; g.data.shift = null; game.resume(); if (o.start === 'arch') game.go('arch'); }
  if (o.at) { const p = map.place(o.at).stop; world.placeCab(p.x, p.z, p.heading); } rig.cut(world.cab); if (radio && o.radio !== 0) { if (o.station) radio.tune(o.station as never); radio.power(true); }
  const pauses = o.pauses ?? [], every = o.radio ?? 150; let line = '', on = 0, stopped = false, paused = false;
  const tick = async (k: number): Promise<void> => {
    const t = k / PICTURES, menu = pauses.some((p) => t >= p && t < p + 4); if (menu !== paused) { paused = menu; game.pause(menu); sound.pause(menu); note('menu', menu ? 'open' : 'closed'); }
    if (every && !o.station && radio && Math.floor(t / every) !== on) { on = Math.floor(t / every); sound.tune('next'); }
    if (!paused) { for (let i = 0; i < 60 / PICTURES; i++) game.tick(bot.drive()); bot.think(1 / PICTURES); }
    const v = game.view.state, l = v.story?.line ?? null; if ((l?.id ?? '') !== line) { line = l?.id ?? ''; if (l) note('line', `${l.speaker}${l.via ? ` (${l.via})` : ''}: ${l.text}${l.speaker !== 'you' && l.speaker !== 'narrator' && sound.seconds(l.id) === undefined ? ' [NOT RECORDED]' : ''}`); }
    rig.mode = o.camera ?? (Math.floor(t / 60) % 4 === 3 ? 'driver' : 'chase'); rig.update(world.cab, 1 / PICTURES, { x: 0, y: 0, back: false }, 1.6); sound.frame(1 / PICTURES, world, rig.mode, rig.pose, game); await settle();
    const s = radio?.player.showing, gain = 20 * Math.log10(desk.radioGain.p.value * desk.fade.gain.value + 1e-9), talking = engine.voices.talking;
    track.push([+t.toFixed(3), round(ears.all()), round(ears.voices()), round(ears.radio() + gain), round(ears.world()), round(ears.story()), +talking, l ? (l.speaker === 'you' ? 1 : 2) : 0, +!!s?.talk, +!!s?.track, round(engine.space?.view ? (engine as unknown as { inside: number }).inside : 0), round(engine.space?.view.roof ?? 0), round(world.weather.rain), round(world.cab.speed), PHASES.indexOf(v.phase), round(desk.ride), inner.engine.rig ? (engine.rig as unknown as { playing: number }).playing : 0, +paused]);
    if (k % (PICTURES * 2) === 0) note('loudest', [...going].sort((a, b) => b.asked - a.asked).slice(0, 5).map((q) => `${q.name} ${Math.round(q.asked)}`).join(', '));
    if (k % (PICTURES * 60) === 0) console.info(`${t / 60} min, ${v.phase}, ${v.clock.minutes ?? ''}, ${engine.stats().megabytes} MB, ${events.length} events`);
  };
  await tick(0); const n = Math.floor(o.seconds * PICTURES), go = async (): Promise<void> => { for (let k = 1; k < n && !stopped; k++) { const wait = ctx.suspend(k / PICTURES); if (k > 1) void ctx.resume(); await wait; await tick(k); } void ctx.resume(); };
  try { const [b] = await Promise.all([ctx.startRendering(), go().catch((e) => { stopped = true; note('trouble', String((e as Error).stack ?? e)); void ctx.resume(); })]); out = b; } finally { window.fetch = real; }
  const notes = { ...engine.stats(), unknown: [...engine.cues.unknown], lifted: bot.lifted, columns: COLUMNS }; return { rate, seconds: out!.duration, track, events, notes };
}

