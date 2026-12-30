import type { Emotion, Line, StoryFrame } from '../contracts';
import { mouthCues, type VoiceIndex } from '../contracts/voice';
import { silence, type Ranges } from './language';
import { decode } from './bank';
import type { Desk } from './mix';
import { clamp, gainOf, smooth, type Rig } from './rig';

/** Where recorded lines are. The same shape the radio asks for, and a little more. */
export interface VoiceBank {
  /** Seconds, or null if nobody has recorded it yet. */ seconds(id: string): number | null; url(id: string): string;
  /** What the lips do, when the recordings come with it. */ mouth?(id: string): readonly MouthCue[] | null;
  /** The recordings are already levelled to this many LUFS, moods and all, and lines down a phone, on a radio or through the window already sound like it. */ made?: { lufs: number };
  phoned?: boolean;
  /** Swear words to drop in the absence of a second recording. */ gaps?(id: string): Ranges | undefined;
  /** Every line whose id starts like this. */ like?(prefix: string): string[];
}
/** Sat in the back, down a phone held up to the cab, on the radio, or from the pavement. */
export type Treatment = 'seat' | 'phone' | 'radio' | 'outside';
export interface SayOptions { /** Seats left to right across the back, -1 to 1. Left out, people keep the seat they first spoke from. */ seat?: number; treat?: Treatment; /** For `outside`: where they are standing. */ at?: { x: number; z: number }; /** Use the clean words. */ clean?: boolean; onend?: (how: 'done' | 'cut' | 'missing') => void }
/** For a face: give it straight to `Performance` in `src/view/people/acting.ts`. `elapsed` is what the player is hearing now, not what has been sent to the speaker. */
export interface Mouth { level: number; elapsed: number; cues: readonly MouthCue[] }
export interface MouthCue { start: number; end: number; shape: 'aa' | 'ee' | 'oh' | 'press'; weight?: number }
interface Take { buffer: AudioBuffer; /** What brings it to 0 LUFS, dB. */ trim: number; /** Mouth opening, 0 to 1, 100 a second. */ open: Float32Array; cues: readonly MouthCue[] }
interface Speaking { mask: GainNode; gaps: Ranges; who: string; take: Take; o: SayOptions; level: number; src: AudioBufferSourceNode; gain: GainNode; nodes: AudioNode[]; /** Context time at which the line's first moment is, or was. */ from: number; over: boolean; /** Paused this far in, seconds. */ held: number | null }

/** How loud people are, LUFS. */
export const SPEECH = -16.5;
/** How much of a mood survives being evened out, for recordings that have not been levelled by hand. */
const MOOD: Partial<Record<Emotion, number>> = { shout: 2.5, angry: 1.2, laugh: 0.8, shocked: 0.8, whisper: -3.5, asleep: -4, tired: -1.2, sad: -1, cry: -0.8, sick: -1.2, drunk: 0.4 };
/** Where people sit, in the order they first speak: behind the driver's left shoulder, then the other side, then the middle. */
const SEATS = [-0.55, 0.6, 0.05, -0.9, 0.9];

/** Noises that somebody has made for us: what a writer calls them, whose they are, and the recordings, the second one for the next time in the same ride. */
const MADE: readonly (readonly [RegExp, readonly string[]])[] = [
  [/bit of a laugh like a tray/, ['laurie.the-laugh-again']], [/laugh like a tray/, ['laurie.the-laugh', 'laurie.the-laugh-again']], [/very hard not to laugh|laugh like one teaspoon/, ['laurie.trying-not-to-laugh']],
];
/** Who laughs like that. It runs in the family. */
const LAUGHS = ['laurie', 'una'];

/** Opens `public/audio/voice/`, as `tools/voice` leaves it. With nothing there, everybody mimes. A list that gets lost on the way is asked for again until it arrives, and people have their voices from then on. */
export async function openVoices(base: string): Promise<VoiceBank> {
  let clips: VoiceIndex['clips'] = {};
  /** Whether there was an answer, even if it is that nobody has recorded anything. */
  const ask = async (): Promise<boolean> => { try { const r = await fetch(`${base}index.json`); if (r.ok) clips = ((await r.json()) as VoiceIndex).clips ?? {}; return r.ok || r.status === 404; } catch { return false; } };
  const later = (seconds: number): void => { setTimeout(() => void ask().then((there) => { if (!there) later(Math.min(60, seconds * 2)); }), seconds * 1000); };
  if (!(await ask())) later(4);
  const has = (id: string): boolean => Object.hasOwn(clips, id);
  return {
    seconds: (id) => (has(id) ? clips[id].s : null), url: (id) => `${base}${encodeURIComponent(id)}.webm`, mouth: (id) => (has(id) && clips[id].m ? mouthCues(clips[id].m) : null),
    made: { lufs: -19 }, phoned: true, gaps: (id) => has(id) ? clips[id].x : undefined, like: (prefix) => Object.keys(clips).filter((id) => id.startsWith(prefix)),
  };
}

/** People talking: placed, treated, evened out, and always on top. */
export class Voices {
  /** 0 to 1: how much room speech needs right now. The desk pushes everything else back by it. */ need = 0;
  bank: VoiceBank = { seconds: () => null, url: (id) => id };
  private readonly files = new Map<string, Promise<ArrayBuffer | null>>(); private readonly takes = new Map<string, Promise<Take | null>>();
  private readonly now: Speaking[] = []; private readonly phoneIn: AudioNode; private readonly radioIn: AudioNode;
  /** The latest thing asked of each person. Anything older that turns up late is thrown away. */ private readonly asked = new Map<string, number>(); private count = 0;
  private clean = false; private change = 0; private hold = 0; private following = ''; private ride = ''; private readonly seats = new Map<string, number>(); private stopped = false; /** From where everybody in this ride has last spoken. */ private readonly from = new Map<string, Treatment>(); private noises = 0;

  constructor(private readonly rig: Rig, private readonly desk: Desk, private readonly place: (x: number, z: number) => { level: number; pan: number; lowpass: number }) {
    const { ctx } = rig;
    const f = (type: BiquadFilterType, hz: number, q = 0.7, g = 0): BiquadFilterNode => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = hz; n.Q.value = q; n.gain.value = g; return n; };
    const level = (g: number): GainNode => { const n = ctx.createGain(); n.gain.value = g; return n; };
    const bite = (k: number): WaveShaperNode => { const w = ctx.createWaveShaper(); w.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * k) / Math.tanh(k)); return w; };
    const chain = (...n: AudioNode[]): AudioNode => { for (let i = 1; i < n.length; i++) n[i - 1].connect(n[i]); return n[0]; };
    // A phone on speaker: no bottom, no top, a hard middle, and the cab around it.
    const small = level(0.5), wet = level(0.7), box = level(0.6), boxWet = level(0.8);
    this.phoneIn = chain(f('highpass', 420, 0.8), f('highpass', 330, 0.7), bite(2.2), f('peaking', 1450, 0.9, 4.5), f('peaking', 2700, 1.4, 3), f('lowpass', 3500, 0.9), f('lowpass', 4000, 0.6), small);
    small.connect(desk.voices); small.connect(wet); wet.connect(desk.cabin);
    this.radioIn = chain(f('highpass', 170), f('peaking', 900, 0.8, 2.5), bite(1.3), f('lowpass', 5600, 0.7), box);
    box.connect(desk.voices); box.connect(boxWet); boxWet.connect(desk.cabin);
  }
  /** Plug a sound into the phone line: a kettle heard down it, say. */ get phone(): AudioNode { return this.phoneIn; }

  /** Fetches lines ahead of time, a whole ride if you like: they are small. */
  prepare(ids: Iterable<string>): void { for (const id of ids) if (this.bank.seconds(id) !== null) void this.file(id); }
  forget(): void { this.files.clear(); this.takes.clear(); this.seats.clear(); this.ride = ''; }
  private file(id: string): Promise<ArrayBuffer | null> {
    let p = this.files.get(id); if (p) return p;
    p = fetch(this.bank.url(id)).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
    this.files.set(id, p); if (this.files.size > 400) this.files.delete(this.files.keys().next().value!);
    // A line that did not arrive may do so next time.
    void p.then((d) => { if (!d) this.files.delete(id); }); return p;
  }
  private take(id: string): Promise<Take | null> {
    let p = this.takes.get(id); if (p) return p;
    p = this.file(id).then(async (d) => { if (!d) return null; try { return listen(await decode(this.rig.ctx, d.slice(0)), this.bank.mouth?.(id), this.bank.made?.lufs); } catch { return null; } });
    this.takes.set(id, p); if (this.takes.size > 6) this.takes.delete(this.takes.keys().next().value!);
    void p.then((t) => { if (!t) this.takes.delete(id); }); return p;
  }

  /** A noise somebody has recorded, from wherever they are. Says whether there is one. */
  noise(name: string): boolean {
    const words = name.replace(/-/g, ' '), ids = MADE.find(([re]) => re.test(words))?.[1]; if (!ids) return false;
    const id = ids[Math.min(this.noises, ids.length - 1)], who = LAUGHS.find((w) => this.from.has(w)) ?? LAUGHS[0]; if (this.bank.seconds(id) === null) return false;
    this.noises++; this.say({ id, speaker: who, emotion: 'laugh' }, { treat: this.from.get(who) ?? 'seat' }); return true;
  }
  /** Says a line. A new line from the same mouth cuts the old one; two people may talk over each other. */
  say(line: Pick<Line, 'id' | 'speaker' | 'emotion' | 'via' | 'cleanId'>, o: SayOptions = {}): void {
    const requested = this.change, who = line.speaker, gaps = this.bank.gaps?.(line.id) ?? [];
    o = { ...o, clean: o.clean ?? this.clean };
    const alternate = o.clean && line.cleanId && (this.bank.seconds(line.cleanId) !== null || !gaps.length);
    const id = alternate ? line.cleanId! : line.id, treat = o.treat ?? line.via ?? 'seat'; this.cut(who); this.from.set(who, treat);
    if (who === 'you' || who === 'narrator' || this.bank.seconds(id) === null) { o.onend?.('missing'); return; }
    if (o.seat === undefined && treat === 'seat') { if (!this.seats.has(who)) this.seats.set(who, SEATS[this.seats.size % SEATS.length]); o = { ...o, seat: this.seats.get(who) }; }
    const mine = ++this.count; this.asked.set(who, mine); this.hold = Math.max(this.hold, 0.8);
    void this.take(id).then((t) => {
      if (!t) { o.onend?.('missing'); return; } if (this.asked.get(who) !== mine) { o.onend?.('cut'); return; }
      // The setting can change while a download is outstanding. Select the right take again.
      if (this.change !== requested) { this.say(line, { ...o, clean: this.clean }); return; }
      // Switching to clean mid-take must also cover originals that have an alternate but no markers.
      const spans: Ranges = line.cleanId && !gaps.length ? [[0, t.buffer.duration]] : gaps;
      this.begin(who, t, treat, SPEECH + t.trim + (this.bank.made ? 0 : MOOD[line.emotion] ?? 0), o, alternate ? [] : spans);
    });
  }
  private begin(who: string, take: Take, treat: Treatment, level: number, o: SayOptions, gaps: Ranges): void {
    const { rig, desk } = this, { ctx } = rig, made = !!this.bank.made, gain = ctx.createGain(), pan = ctx.createStereoPanner(), wet = ctx.createGain(), rumble = ctx.createBiquadFilter(), nodes: AudioNode[] = [rumble, gain, pan, wet];
    rumble.type = 'highpass'; rumble.frequency.value = 85; rumble.Q.value = 0.7; rumble.connect(gain); gain.connect(pan);
    if (treat === 'outside') { // From the pavement: placed in the street, never so far off that you lose the words.
      const p = o.at ? this.place(o.at.x, o.at.z) : { level: 0, pan: -0.45, lowpass: 9000 }, glass = ctx.createBiquadFilter(); nodes.push(glass);
      glass.type = 'lowpass'; glass.frequency.value = made ? Math.min(19000, ctx.sampleRate / 2) : Math.min(p.lowpass, 9000 - 5600 * desk.earsInside); level += clamp(p.level * 0.55, -8, 0) - 1; pan.pan.value = p.pan;
      pan.connect(glass); glass.connect(desk.voices); glass.connect(wet); wet.gain.value = 0.3; wet.connect(desk.echo.input);
    } else {
      pan.pan.value = clamp((o.seat ?? 0) * (treat === 'phone' ? 0.25 : treat === 'radio' ? 0 : 0.3), -0.4, 0.4);
      // Recordings that already went down a phone only need the cab around them.
      if (treat === 'seat' || made) { pan.connect(desk.voices); pan.connect(wet); wet.gain.value = treat === 'seat' ? 1 : 0.7; wet.connect(desk.cabin); } else pan.connect(treat === 'phone' ? this.phoneIn : this.radioIn);
    }
    const mask = ctx.createGain(); mask.connect(rumble); nodes.push(mask);
    const s: Speaking = { mask, gaps, who, take, o, level, src: ctx.createBufferSource(), gain, nodes, from: 0, over: false, held: this.stopped ? 0 : null }; this.now.push(s); if (!this.stopped) this.run(s, 0);
  }
  /** Starts a line, or carries on with it, `at` seconds in. */
  private run(s: Speaking, at: number): void {
    const { ctx } = this.rig, t = ctx.currentTime + 0.012, src = (s.src = ctx.createBufferSource()); src.buffer = s.take.buffer; src.connect(s.mask); s.from = t - at; s.held = null;
    this.mask(s);
    const g = s.gain.gain; g.cancelScheduledValues(0); g.setValueAtTime(at ? 0 : gainOf(s.level), t); if (at) g.linearRampToValueAtTime(gainOf(s.level), t + 0.03);
    src.onended = () => { if (src === s.src && s.held === null) this.finish(s, 'done'); }; src.start(t, at);
  }
  private mask(s: Speaking): void {
    silence(s.mask.gain, this.rig.now, s.o.clean ? s.gaps.map(([a, b]) => [s.from + a, s.from + b]) : []);
  }
  /** Also applies to the middle of a line paused in Settings. */
  language(clean: boolean): void {
    this.clean = clean; this.change++;
    for (const s of this.now) { s.o = { ...s.o, clean }; if (s.held === null) this.mask(s); }
  }
  private finish(s: Speaking, how: 'done' | 'cut'): void { if (s.over) return; s.over = true; const i = this.now.indexOf(s); if (i >= 0) this.now.splice(i, 1); s.src.disconnect(); for (const n of s.nodes) n.disconnect(); s.o.onend?.(how); }
  private hush(s: Speaking, seconds = 0.09): void { const t = this.rig.now; s.gain.gain.cancelScheduledValues(t); s.gain.gain.setTargetAtTime(0, t, seconds / 5); try { s.src.stop(t + seconds); } catch { /* Not started. */ } }
  /** Stops somebody, or everybody, in the middle of a word. */
  cut(who?: string): void {
    if (who === undefined) for (const k of this.asked.keys()) this.asked.set(k, ++this.count); else this.asked.set(who, ++this.count);
    for (const s of [...this.now]) if (who === undefined || s.who === who) { if (s.held !== null) { this.finish(s, 'cut'); continue; } this.now.splice(this.now.indexOf(s), 1); this.hush(s); s.src.onended = () => this.finish(s, 'cut'); }
  }
  /** The game stands still, or moves again. People stop in the middle of a word and carry on from there. */
  freeze(on: boolean): void {
    if (on === this.stopped) return; this.stopped = on;
    for (const s of [...this.now]) if (on) { const at = this.rig.now - s.from; if (at >= s.take.buffer.duration - 0.05) continue; s.held = Math.max(0, at); this.hush(s, 0.12); } else if (s.held !== null) this.run(s, Math.max(0, s.held - 0.06));
  }

  /** Follows the story by itself: call it whenever what the story shows has changed. It speaks each new line and stops when they are cut off. */
  follow(frame: StoryFrame | null, o: Omit<SayOptions, 'treat'> & { seatOf?: (who: string) => number; /** The line has been said to the end. */ done?: (id: string) => void } = {}): void {
    const l = frame?.line ?? null, key = l ? l.id : ''; if (frame?.cut) this.cut(); if (key === this.following) return; this.following = key;
    if (!l) { if (!frame) this.cut(); return; }
    // Ids start with the ride. The first line of a ride brings the rest of it, so that nobody waits for a download in the middle of a joke.
    const ride = l.id.split('.')[0], fresh = ride !== this.ride; if (fresh) { this.ride = ride; this.seats.clear(); this.from.clear(); this.noises = 0; }
    // Whoever has not started yet has missed their moment.
    for (const who of this.asked.keys()) if (!this.now.some((s) => s.who === who)) this.asked.set(who, ++this.count);
    this.say(l, { ...o, seat: o.seatOf?.(l.speaker) ?? o.seat, onend: (how) => { o.onend?.(how); if (how === 'done') o.done?.(l.id); } });
    // The others wait until this one is here: on a slow line sixty files at once would hold up the very first words.
    const said = (o.clean ?? this.clean) && l.cleanId && this.bank.seconds(l.cleanId) !== null ? l.cleanId : l.id;
    if (fresh) void (this.bank.seconds(said) === null ? Promise.resolve() : this.file(said)).then(() => { if (this.ride === ride) this.prepare([...(this.bank.like?.(`${ride}.`) ?? []).slice(0, 220), ...(this.from.has('laurie') ? this.bank.like?.('laurie.') ?? [] : [])]); });
  }

  update(dt: number): void {
    this.hold = Math.max(0, this.hold - dt); const talking = !this.stopped && this.now.some((s) => { const t = this.rig.now - s.from; return s.held === null && t > -0.1 && t < s.take.buffer.duration; });
    // Short gaps between lines are not worth bringing the street back for.
    if (talking) this.hold = 0.5; this.need = this.hold > 0 ? 1 : 0;
  }
  get talking(): boolean { return this.now.length > 0; }
  /** What somebody's mouth should be doing now, or null when they are quiet. */
  mouth(who: string): Mouth | null {
    const s = this.now.find((q) => q.who === who); if (!s) return null; const { open, cues } = s.take, c = this.rig.ctx as AudioContext;
    const t = s.held ?? this.rig.now - s.from - (c.outputLatency || c.baseLatency || 0), i = t * 100; if (s.held !== null || t < 0 || i >= open.length) return { level: 0, elapsed: Math.max(0, t), cues };
    const k = Math.floor(i), f = i - k; return { level: open[k] * (1 - f) + (open[k + 1] ?? 0) * f, elapsed: t, cues };
  }
}

/**
 * Listens to a line once: how loud it is, how open the mouth is a hundred times a second, and roughly which shape.
 * Shapes come from where the energy sits: low and round for `oh`, a bright second formant for `ee`, wide open for `aa`, lips shut in the gaps.
 * With `cues` and `lufs` from the recording's own list, only the opening is worked out.
 */
export function listen(buffer: AudioBuffer, cues?: readonly MouthCue[] | null, lufs?: number): Take {
  const sr = buffer.sampleRate, d = buffer.getChannelData(0), step = Math.round(sr / 100), n = Math.floor(d.length / step), rms = new Float32Array(n), bands = [0, 1, 2, 3].map(() => new Float32Array(n));
  // Four one-pole-pair filters are plenty for vowels: 200-500, 600-1000, 1700-3000 Hz, and hiss above 4500.
  [[350, 1.2], [780, 1.6], [2300, 1.6], [6000, 1]].forEach(([f, q], b) => {
    const w = (2 * Math.PI * Math.min(f, sr * 0.4)) / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al, b0 = al / a0, a1 = (-2 * Math.cos(w)) / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < n * step; i++) { const x = d[i], y = b0 * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; bands[b][(i / step) | 0] += y * y; }
  });
  for (let i = 0; i < n; i++) { let s = 0; for (let k = i * step; k < (i + 1) * step; k++) s += d[k] * d[k]; rms[i] = Math.sqrt(s / step); }
  const top = Float32Array.from(rms).sort()[Math.floor(n * 0.95)] || 1e-6; let e = 0, m = 0; for (let i = 0; i < n; i++) if (rms[i] > top * 0.1) { e += rms[i] ** 2; m++; }
  // Speech measured this way sits about 1 dB under its LUFS reading.
  const heard = 20 * Math.log10(Math.sqrt(e / Math.max(1, m)) + 1e-9) + 0.8;
  // Our own recordings are levelled, moods and all. But a murmur seven decibels under everybody else is lost in a moving cab: it gets half of that back.
  const loud = lufs === undefined ? heard : lufs - clamp((lufs - heard - 1.5) * 0.6, 0, 4), open = new Float32Array(n + 1); let y = 0;
  for (let i = 0; i < n; i++) {
    const hiss = bands[3][i] / (bands[0][i] + bands[1][i] + bands[2][i] + bands[3][i] + 1e-12), want = clamp((rms[i] / top) ** 0.75) * (1 - 0.65 * smooth(hiss, 0.45, 0.85));
    y += (want - y) * (want > y ? 0.6 : 0.34); open[i] = y < 0.045 ? 0 : y;
  }
  return { buffer, trim: clamp(-loud, 0, 42), open, cues: cues ?? guess(open, bands, n) };
}
function guess(open: Float32Array, bands: readonly Float32Array[], n: number): MouthCue[] {
  const cues: MouthCue[] = []; let cue: MouthCue | null = null;
  for (let i = 0; i < n; i++) {
    const [a, b, c] = [bands[0][i], bands[1][i], bands[2][i]], all = a + b + c + 1e-12, quiet = open[i] < 0.09, shape: MouthCue['shape'] = quiet ? 'press' : c / all > 0.2 ? 'ee' : b / all > 0.4 ? 'aa' : 'oh';
    if (cue && cue.shape === shape) { cue.end = (i + 1) / 100; continue; }
    // Anything under 40 ms is a twitch, not a shape.
    if (cue && cue.end - cue.start < 0.04 && cues.length > 1) { cues.pop(); cue = cues[cues.length - 1]; cue.end = i / 100; if (cue.shape === shape) { cue.end = (i + 1) / 100; continue; } }
    cue = { start: i / 100, end: (i + 1) / 100, shape, weight: quiet ? 0.5 : 0.62 }; cues.push(cue);
  }
  return cues;
}
