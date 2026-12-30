/** The sound workshop: play any sound, any scene, turn any knob, and see it. Also what `tools/audio/render.mjs` drives. */
import { GameAudio, SFX, createAudio, cueFor, takesOf, type Camera, type VoiceBank } from '../src/audio';
import { decode, heal, turn } from '../src/audio/bank';
import { LoopVoice, lead } from '../src/audio/rig';
import type { SimMap, WeatherPreset } from '../src/contracts';
import { httpSource, loadSimMap } from '../src/map';
import { gridMap } from '../tests/fixtures/gridMap';
import { SCENES, createStage, mumble, wav, type Scene, type Stage } from '../tools/audio/scenes';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const make = (tag: string, cls = '', text = ''): HTMLElement => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const BASE = new URL('../audio/sfx/', location.href).href;
let london: Promise<SimMap> | null = null; const mapFor = (k: Scene['map']): Promise<SimMap> => (k === 'grid' ? Promise.resolve(gridMap()) : (london ??= loadSimMap(httpSource(new URL('../map/', location.href).href))));

/** Pretend people for testing the mix: five lines of mumbling, or the files a render hands over. */
const LINES: Record<string, number> = { 'test-1': 5.2, 'test-2': 7.5, 'test-3': 4.6, 'test-4': 6.4, 'test-5': 4.2 }; const blobs = new Map<string, string>();
function testVoices(given?: Record<string, string>): VoiceBank { for (const [id, s] of Object.entries(LINES)) if (!blobs.has(id)) blobs.set(id, given?.[id] ?? URL.createObjectURL(new Blob([wav([mumble(s, id.charCodeAt(5) * 7)], 24000)], { type: 'audio/wav' }))); return { seconds: (id) => LINES[id] ?? null, url: (id) => blobs.get(id) ?? id }; }
/** Stands in for the radio until it is plugged in: a tune through the radio's own socket. */
function pretendRadio(a: GameAudio): LoopVoice { const l = new LoopVoice(a.rig, 'club/afro', a.desk.radio, { filter: 'lowpass' }); l.set(-25, 1, 9000); return l; }

// ---------------------------------------------------------------- playing into a file

export interface Rendered { left: string; right: string; rate: number; notes: Record<string, unknown>; track: number[][] }
async function render(id: string, o: { seconds?: number; rate?: number; small?: boolean; voices?: Record<string, string>; levels?: Parameters<GameAudio['apply']>[0]; solo?: 'voices' | 'bed' } = {}): Promise<Rendered> {
  const scene = SCENES.find((s) => s.id === id)!, seconds = o.seconds ?? scene.seconds, rate = o.rate ?? 48000, ctx = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate); let s = 12345; const random = (): number => (s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff;
  const audio = new GameAudio({ ctx, base: BASE, listen: false, random, small: o.small }); audio.rig.bank.budget = 4e9; if (o.levels) audio.apply(o.levels); await Promise.all([audio.look(), audio.rig.bank.load(...Object.keys(SFX))]); audio.voices.bank = testVoices(o.voices); audio.voices.prepare(Object.keys(LINES)); if (o.solo === 'bed') audio.desk.voices.disconnect(); if (o.solo === 'voices') { audio.desk.out.cab.disconnect(); audio.desk.out.city.disconnect(); audio.desk.out.weather.disconnect(); audio.desk.in.cab.disconnect(); audio.desk.in.weather.disconnect(); audio.desk.radio.disconnect(); audio.desk.ui.disconnect(); }
  const map = await mapFor(scene.map), stage = createStage(scene, map, audio), radio = id === 'fare-talking' ? pretendRadio(audio) : null, track: number[][] = []; const seen = new Map<string, number>(); const heard: { t: number; shots: number }[] = [];
  const tick = (k: number): void => { const v = stage.step(), c = stage.sim.cab; audio.update(1 / 60, stage.sim, v); radio?.set(-25, 1, 9000); if (k % 6 === 0) { const p = audio.space!.view; track.push([k / 60, c.x, c.z, c.speed, c.throttle, c.slip, p.narrow, p.open, p.roof, p.left, p.right, Math.min(999, p.water), audio.voices.need, stage.sim.vehicles.length, stage.sim.peds.length, audio.rig.shots, p.green]); } void seen; void heard; };
  // The voices decode on their own time: give them a moment before the first line is due.
  tick(0); await new Promise((go) => setTimeout(go, 300)); const frames = Math.floor(seconds * 60); for (let k = 1; k < frames; k++) void ctx.suspend(k / 60).then(async () => { tick(k); if (k % 30 === 0) await new Promise((go) => setTimeout(go, 0)); void ctx.resume(); });
  const out = await ctx.startRendering(); audio.dispose();
  const pack = (c: number): string => { const b = new Uint8Array(out.getChannelData(c).buffer.slice(0)); let t = ''; for (let i = 0; i < b.length; i += 32768) t += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(t); };
  return { left: pack(0), right: pack(1), rate, notes: { ...audio.stats(), unknown: [...audio.cues.unknown] }, track };
}

// ---------------------------------------------------------------- does this browser hear every file the same way?

export interface Heard { name: string; error?: string; seconds?: number; /** Silence the decoder left in front, seconds. */ lead?: number; /** How different the two ends of a loop are where they meet, dB under the sound itself. */ seam?: number }
async function check(only?: string): Promise<{ agent: string; rate: number; heard: Heard[] }> {
  const ctx = new OfflineAudioContext(2, 128, 48000), heard: Heard[] = [];
  for (const [name, row] of Object.entries(SFX)) {
    if (only && !name.startsWith(only)) continue;
    try {
      const b = heal(await decode(ctx, await (await fetch(BASE + row.f)).arrayBuffer(), row.r), row), out: Heard = { name, seconds: b.duration, lead: lead(b) };
      // How far the last hundredth of a second before the end is from what comes before the start, once it has been healed.
      if (row.l) { const d = b.getChannelData(0), { from, to } = turn(b, row), sr = b.sampleRate, i = Math.round(from * sr), j = Math.round(to * sr); let e = 0, whole = 0; for (let k = 1; k <= 24; k++) { e += (d[i - k] - d[j - k]) ** 2; whole += d[i - k] ** 2; } out.seam = 10 * Math.log10((e + 1e-12) / (whole + 1e-9)); }
      heard.push(out);
    } catch (e) { heard.push({ name, error: String(e) }); }
  }
  return { agent: navigator.userAgent, rate: ctx.sampleRate, heard };
}

/** Plays the grid town for a few seconds through a real context and listens at the end of the desk, as a player would after one tap. */
async function live(seconds = 6): Promise<Record<string, number | string>> {
  const a = createAudio({ base: BASE }), ear = a.ctx.createAnalyser(), wave = new Float32Array(2048); ear.fftSize = 2048; a.desk.end.connect(ear); await a.start(); await a.preload();
  const scene: Scene = { ...SCENES.find((s) => s.id === 'bad-driving')!, weather: 'rain', acts: [[0, (s) => void Object.assign(s.press, { throttle: 0.7 })], [2, (s) => void (s.press.horn = true)], [2.5, (s) => void (s.press.horn = false)]] }, stage = createStage(scene, gridMap(), a); a.attach(stage.sim); let e = 0, n = 0, peak = 0, cost = 0, frames = 0; const end = performance.now() + seconds * 1000;
  while (performance.now() < end) { await new Promise((go) => setTimeout(go, 16)); const v = stage.step(), t = performance.now(); a.update(1 / 60, stage.sim, v); cost += performance.now() - t; frames++; ear.getFloatTimeDomainData(wave); for (const x of wave) { e += x * x; n++; peak = Math.max(peak, Math.abs(x)); } }
  const st = a.stats(), out = { state: a.ctx.state, lufs: 10 * Math.log10(e / n + 1e-12) + 1.5, peak: 20 * Math.log10(peak + 1e-9), ...st, running: String(st.running), updateMs: cost / frames }; a.dispose(); return out;
}

// ---------------------------------------------------------------- playing out loud

let audio: GameAudio, stage: Stage | null = null, radio: LoopVoice | null = null, last = 0, loops = new Map<string, LoopVoice>(), analyser: AnalyserNode, meterL: AnalyserNode, playing = true;
const knobs = { speed: 0, throttle: 0, rain: -1, wet: -1, snow: -1, wind: -1, inside: -1 };

async function show(id: string): Promise<void> {
  const scene = SCENES.find((s) => s.id === id)!; for (const b of document.querySelectorAll('[data-scene]')) b.classList.toggle('on', (b as HTMLElement).dataset.scene === id); $('about').textContent = 'Building the street…';
  const map = await mapFor(scene.map); await audio.start(); radio?.dispose(); radio = null; audio.voices.bank = testVoices(); stage = createStage(scene, map, audio); audio.attach(stage.sim); if (id === 'fare-talking') radio = pretendRadio(audio); $('about').textContent = scene.about; last = 0; carry = 0;
}
let carry = 0;
function frame(now: number): void {
  requestAnimationFrame(frame); const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60; last = now; draw(); if (!stage || !playing) return; carry += dt; let view = null; for (let n = 0; carry >= 1 / 60 && n < 6; n++) { force(stage); view = stage.step(); carry -= 1 / 60; } if (view) { const cam = $<HTMLSelectElement>('camera').value; if (cam) view.camera = cam as Camera; audio.update(dt, stage.sim, view); radio?.set(-25, 1, 9000); }
  const p = audio.space?.view, c = stage.sim.cab; if (p && Math.floor(now / 150) !== shown) { shown = Math.floor(now / 150); const st = audio.stats(), m = stage.sim.clock.minutes; $('facts').textContent = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}   ${(c.speed * 2.237).toFixed(0)} mph   walls ${p.left.toFixed(0)} / ${p.right.toFixed(0)} m   narrow ${p.narrow.toFixed(2)}   open ${p.open.toFixed(2)}   roof ${p.roof.toFixed(1)}   water ${p.water > 900 ? 'none' : `${p.water.toFixed(0)} m`}   ${stage.sim.vehicles.length} vehicles, ${stage.sim.peds.length} people   ${st.loaded} sounds, ${st.megabytes} MB, ${st.latencyMs} ms`; if (stage.time > stage.scene.seconds + 20) void show(stage.scene.id); }
}
let shown = 0;
/** Knobs that are not at "as it is" win over the sim. */
function force(s: Stage): void { const w = s.sim.weather as { -readonly [K in keyof typeof s.sim.weather]: (typeof s.sim.weather)[K] }; if (knobs.rain >= 0) { w.rain = knobs.rain; w.wet = Math.max(w.wet, knobs.rain); } if (knobs.snow >= 0) w.snowCover = knobs.snow; if (knobs.wind >= 0) w.wind = knobs.wind * 14; }

function toggle(name: string, el: HTMLElement): void {
  void audio.start(); const to = name.startsWith('ui/') ? audio.desk.ui : audio.desk.radio, row = SFX[name];
  if (row.l) { const on = loops.get(name); if (on) { on.set(-99); setTimeout(() => on.dispose(), 1500); loops.delete(name); el.classList.remove('on'); } else { const l = new LoopVoice(audio.rig, name, to, { filter: 'lowpass' }); loops.set(name, l); el.classList.add('on'); } return; }
  void audio.rig.bank.load(name).then(() => audio.rig.shot(name, { level: -20, to, rate: Number($<HTMLInputElement>('rate').value) }));
}
function draw(): void {
  for (const l of loops.values()) l.set(-22, Number($<HTMLInputElement>('rate').value), Number($<HTMLInputElement>('cut').value));
  const c = $<HTMLCanvasElement>('scope'), g = c.getContext('2d')!, w = c.width, h = c.height, f = new Float32Array(analyser.frequencyBinCount); analyser.getFloatFrequencyData(f); g.drawImage(c, -2, 0); const nyq = audio.ctx.sampleRate / 2;
  for (let y = 0; y < h; y++) { const hz = 25 * (18000 / 25) ** (1 - y / h), v = Math.max(0, Math.min(1, (f[Math.min(f.length - 1, Math.round((hz / nyq) * f.length))] + 105) / 75)); g.fillStyle = `hsl(${28 + 24 * v} ${70 + 20 * v}% ${4 + 72 * v ** 1.3}%)`; g.fillRect(w - 2, y, 2, 1); }
  const t = new Float32Array(meterL.fftSize); meterL.getFloatTimeDomainData(t); let p = 0, e = 0; for (const v of t) { p = Math.max(p, Math.abs(v)); e += v * v; } peak = Math.max(p, peak * 0.985); power += (e / t.length - power) * 0.05; $('level').textContent = `peak ${(20 * Math.log10(peak + 1e-6)).toFixed(1)} dBFS   about ${(10 * Math.log10(power + 1e-9) + 2.3).toFixed(1)} LUFS`; ($('bar').firstElementChild as HTMLElement).style.width = `${Math.max(0, Math.min(100, (20 * Math.log10(peak + 1e-6) + 60) * 1.67))}%`;
}
let peak = 0, power = 0;

function build(): void {
  audio = createAudio({ base: BASE }); analyser = audio.ctx.createAnalyser(); analyser.fftSize = 4096; analyser.smoothingTimeConstant = 0.5; meterL = audio.ctx.createAnalyser(); meterL.fftSize = 2048; audio.desk.end.connect(analyser); audio.desk.end.connect(meterL); void audio.preload();
  const scenes = $('scenes'); for (const s of SCENES) { const b = make('button', 'scene'); b.dataset.scene = s.id; b.append(make('b', '', s.title), make('small', '', s.about)); b.onclick = () => void show(s.id); scenes.append(b); }
  const list = $('sounds'), groups = new Map<string, string[]>(); for (const n of Object.keys(SFX)) groups.set(n.split('/')[0], [...(groups.get(n.split('/')[0]) ?? []), n]);
  for (const [g, names] of groups) { const d = make('section'); d.append(make('h3', '', g)); for (const n of names) { const b = make('button', SFX[n].l ? 'loop' : '', n.slice(g.length + 1) || n); b.title = `${n}, ${SFX[n].d} s, ${SFX[n].v} LUFS`; b.dataset.name = n; b.onclick = () => toggle(n, b); d.append(b); } list.append(d); }
  $<HTMLInputElement>('find').oninput = (e) => { const q = (e.target as HTMLInputElement).value.toLowerCase(); for (const b of list.querySelectorAll<HTMLElement>('button')) b.hidden = !b.dataset.name!.includes(q); for (const s of list.querySelectorAll<HTMLElement>('section')) s.hidden = ![...s.querySelectorAll<HTMLElement>('button')].some((b) => !b.hidden); };
  for (const k of ['rain', 'snow', 'wind'] as const) $<HTMLInputElement>(k).oninput = (e) => { knobs[k] = Number((e.target as HTMLInputElement).value); };
  for (const k of ['master', 'voices', 'cab', 'city', 'weather', 'radio'] as const) { const i = $<HTMLInputElement>(`v-${k}`); i.value = String(audio.desk.levels[k]); i.oninput = () => audio.apply({ [k]: Number(i.value) }); }
  for (const k of ['quiet', 'mono'] as const) $<HTMLInputElement>(k).onchange = (e) => audio.apply({ [k]: (e.target as HTMLInputElement).checked }); $('stop').onclick = () => { playing = !playing; $('stop').textContent = playing ? 'Pause' : 'Play'; audio.pause(!playing); };
  $<HTMLInputElement>('word').onkeydown = (e) => { if (e.key !== 'Enter') return; const v = (e.target as HTMLInputElement).value, c = cueFor(v); void audio.start(); $('found').textContent = c === undefined ? 'nobody has a sound for that yet' : c === null ? 'that is a job for a voice' : `${c.sound} (${takesOf(c.sound).length} takes)`; audio.cues.story(v); };
  const horn = $('horn'); horn.onpointerdown = () => { if (stage) stage.press.horn = true; }; horn.onpointerup = horn.onpointerleave = () => { if (stage) stage.press.horn = false; }; $('hand').onpointerdown = () => { if (stage) stage.press.handbrake = true; }; $('hand').onpointerup = () => { if (stage) stage.press.handbrake = false; }; $('clap').onclick = () => { void audio.rig.bank.load('thunder/near', 'thunder/mid').then(() => audio.weather.clap(400 + 1400 * Math.random())); };
  for (const k of ['clear', 'rain', 'storm', 'snow', 'fog', 'windy'] as WeatherPreset[]) { const b = make('button', '', k); b.onclick = () => stage?.sim.setWeather(k, 6); $('presets').append(b); }
  requestAnimationFrame(frame);
}
const bl = { ready: false, render, check, live, scenes: SCENES.map((s) => ({ id: s.id, core: !!s.core, seconds: s.seconds })), audio: (): GameAudio => audio, show, stage: (): Stage | null => stage }; (window as unknown as { __bl: typeof bl }).__bl = bl;
if (!new URLSearchParams(location.search).has('render')) build(); bl.ready = true; const first = new URLSearchParams(location.search).get('scene'); if (first) void show(first);
