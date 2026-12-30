/** Takes the running order from `programme.ts` and turns it into sound through `set.ts`, at the right moment, whatever the network is doing. */
import type { Character, Line } from '../../contracts';
import type { VoiceIndex } from '../../contracts/voice';
import { guessSeconds, type SoundName, type StationId, type Step, type TalkItem } from './format';
import { AHEAD, Programme, type Heard, type RecordSegment, type Segment, type Sting, type TalkSegment, type Track, type World } from './programme';
import { levelled } from './level';
import { RadioSet } from './set';
import { crackle, isMade, makeSound } from './sfx';
import { Shelf } from './shelf';
import { reception, STATION } from './stations';

/** Recorded lines, by line id. */
export interface VoiceBank { /** Seconds, or null if nobody has recorded it yet. */ seconds(id: string): number | null; url(id: string): string; /** Callers already sound as if they are on a telephone. */ phoned?: boolean }
/** The voice pipeline's list, as a bank: `voiceBank(await (await fetch('audio/voice/index.json')).json())`. Its callers are already on the telephone. */
export const voiceBank = (index: Pick<VoiceIndex, 'clips'>, base = 'audio/voice/'): VoiceBank => ({ seconds: (id) => index.clips[id]?.s ?? null, url: (id) => `${base}${id}.webm`, phoned: true });
export interface Caption { station: StationId; speaker: string; name: string; colour: string; text: string; seconds: number; phone: boolean }
export interface PlayerOptions {
  /** An OfflineAudioContext works too, which is how it is measured. */ ctx: BaseAudioContext; out: AudioNode; items: readonly TalkItem[]; tracks: readonly Track[]; stings?: readonly Sting[]; cast: Readonly<Record<string, Character>>;
  /** Folder the records are in, ending in a slash. */ base: string; seed: number; heard: Heard; voice: VoiceBank;
  /** Phones: mono records, and fewer kept in memory. */ lite?: boolean; /** Swearing off. */ clean?: () => boolean;
  /** Run items nobody has recorded as captions only. Off: they are left out until they are recorded. */ readAlong?: boolean;
  onCaption?: (c: Caption) => void; onHeard?: (id: string) => void;
}
export interface Surroundings extends World { /** Somebody in the cab is speaking at this moment. */ speaking: boolean; /** Metres per second. */ speed: number }

/** How loud people on the radio are, LUFS, before the set squashes everything. The records are at -16; words need a little more than a tune does. */
const SPOKEN = -14;

/** Something from the running order that is making a noise, or is about to. */
interface Playing { /** When it was set up to start and end, on the radio's clock. */ at: number; until: number; stop(at: number): void }

/** One record on one turntable. */
class Deck implements Playing {
  at: number; until: number; readonly seg: RecordSegment; private readonly buffer: AudioBuffer; private readonly ctx: BaseAudioContext; private readonly skew: number;
  /** When it really starts, and when it is all the way up, on the context's clock. */ private readonly start: number; private readonly up: number;
  private readonly src: AudioBufferSourceNode; private readonly level: GainNode; private readonly bass: BiquadFilterNode;
  constructor(ctx: BaseAudioContext, to: AudioNode, seg: RecordSegment, buffer: AudioBuffer, skew: number) {
    this.ctx = ctx; this.seg = seg; this.buffer = buffer; this.skew = skew; this.at = seg.at; this.until = seg.until;
    const due = seg.at + skew; this.start = Math.max(due, ctx.currentTime + 0.015); this.up = this.start + (this.start - due > 0.02 ? 0.05 : Math.max(0.004, seg.fadeIn));
    this.src = ctx.createBufferSource(); this.src.buffer = buffer; this.src.playbackRate.value = seg.rate;
    this.bass = ctx.createBiquadFilter(); this.bass.type = 'lowshelf'; this.bass.frequency.value = 190; this.level = ctx.createGain(); this.level.gain.value = 0;
    this.src.connect(this.bass).connect(this.level).connect(to);
    this.src.start(this.start, seg.from + (this.start - due) * seg.rate); this.shape(0);
  }
  /** What comes next has been decided, so the ending has moved. */
  retime(): void { this.until = this.seg.until; this.shape(this.ctx.currentTime + 0.01); }
  /** Draws the volume, and the bass, from a moment onwards. A record that is mixed in keeps its bass to itself until the old one gives its up, or the two fight. */
  private shape(t: number): void {
    const { start, up, seg } = this, g = this.level.gain, b = this.bass.gain, end = seg.until + this.skew, down = Math.max(t, up, end - seg.fadeOut), swap = up - start > 1 ? start + (up - start) * 0.62 : 0;
    g.cancelScheduledValues(t); b.cancelScheduledValues(t);
    if (t < up) { g.setValueAtTime(t > start ? (t - start) / (up - start) : 0, Math.max(t, start)); g.linearRampToValueAtTime(1, up); }
    if (t < swap) { b.setValueAtTime(-20, Math.max(t, start)); b.setValueAtTime(-20, swap); b.linearRampToValueAtTime(0, swap + 0.35); }
    g.setValueAtTime(1, down); g.linearRampToValueAtTime(0, Math.max(end, down + 0.01));
    if (seg.fadeOut > 1) { b.setValueAtTime(0, down); b.linearRampToValueAtTime(-20, down + 0.35); }
    this.src.stop(Math.max(end, down) + 0.05);
  }
  stop(at: number): void { const t = Math.max(this.ctx.currentTime, at - 0.06), g = this.level.gain; g.cancelScheduledValues(t); g.setTargetAtTime(0, t, 0.02); this.src.stop(at + 0.06); }
  /** The last `seconds` before a moment, backwards. */
  backwards(at: number, seconds: number): AudioBuffer {
    const { sampleRate: sr, numberOfChannels, length } = this.buffer, n = Math.round(seconds * sr), end = Math.min(length, Math.round((this.seg.from + (at - this.seg.at - this.skew) * this.seg.rate) * sr)), out = this.ctx.createBuffer(numberOfChannels, n, sr);
    for (let c = 0; c < numberOfChannels; c++) { const from = this.buffer.getChannelData(c), to = out.getChannelData(c); for (let i = 0; i < n; i++) to[i] = (from[end - 1 - i] ?? 0) * Math.min(1, i / 200, (n - i) / (sr * 0.25)); }
    return out;
  }
}

export class Player {
  station: StationId; on = false; volume = 0.7;
  private readonly o: PlayerOptions; private readonly ctx: BaseAudioContext; private readonly set: RadioSet; private readonly records: Shelf; private readonly voices: Shelf;
  private readonly programmes = new Map<StationId, Programme>(); /** When each station's bare tune was last on. */ private readonly tunes = new Map<StationId, number>(); private made = 0; private readonly playing = new Map<number, Playing>(); private readonly fetching = new Set<number>(); private readonly broken = new Set<string>();
  /** Radio time is context time less this. It grows while the game is paused. */ private skew = 0; private stoppedAt: number | null = null;
  private nextLook = 0; private lastMinutes: number | null = null; private swoops = 0; private dipUntil = 0; private signal = 1;
  /** Hiss is covering a change of station until the new one is ready. */ private tuning: { since: number; swoop: boolean } | null = null; private since = 0;
  /** How far through the current talk the captions have got. */ private reading = { key: 0, next: 0, counted: false };

  constructor(o: PlayerOptions, station: StationId) {
    this.o = o; this.station = station; this.ctx = o.ctx; this.set = new RadioSet(o.ctx, o.out);
    this.records = new Shelf(o.ctx, o.lite ? 2 : 3, o.lite); this.voices = new Shelf(o.ctx, 24);
  }
  /** Seconds on the radio's clock. Stops when the game does. */
  get time(): number { return (this.stoppedAt ?? this.ctx.currentTime) - this.skew; }
  /** Waiting for a file. */
  get loading(): boolean { return this.fetching.size > 0; }
  /** The running order of the station you are on. */
  get order(): readonly Segment[] { return this.programmes.get(this.station)?.segments ?? []; }

  // ---------- the buttons ----------

  power(on: boolean): void { if (on === this.on) return; this.on = on; if (on) this.retune(false); else { this.silence(0.05); this.set.off(); } }
  tune(id: StationId): void { if (id === this.station && this.on) return; this.station = id; this.on = true; this.retune(true); }
  /** The game is paused, or running again. The programme waits for you. */
  hold(paused: boolean): void {
    if (paused === (this.stoppedAt !== null)) return;
    if (paused) { this.silence(0.05); this.stoppedAt = this.ctx.currentTime; this.set.off(); }
    else { this.skew += this.ctx.currentTime - this.stoppedAt!; this.stoppedAt = null; if (this.on) this.retune(false); }
  }
  /** Raised at the flash: a radio hears lightning before you hear the thunder. */
  lightning(metres: number): void {
    if (!this.on || this.stoppedAt !== null) return;
    const near = Math.max(0, 1 - metres / 5500), k = Math.floor(near * 3); this.set.play(this.set.build(`crackle${k}`, (sr) => crackle(sr, (k + 0.6) / 4, 5 + k)), this.set.fx, this.ctx.currentTime);
  }
  private retune(swoop: boolean): void { this.silence(0.03); this.tuning = { since: this.time, swoop }; this.nextLook = 0; this.set.static(swoop); if (swoop) this.set.whoosh(this.swoops++); }
  private silence(seconds: number): void { for (const p of this.playing.values()) p.stop(this.ctx.currentTime + seconds); this.playing.clear(); }

  // ---------- every frame ----------

  update(w: Surroundings): void {
    if (this.stoppedAt !== null) return;
    const now = this.time, s = STATION[this.station], gone = this.lastMinutes === null ? 0 : Math.abs(w.clock.minutes - this.lastMinutes); this.lastMinutes = w.clock.minutes;
    // The story has skipped ahead: whatever was on finished long ago.
    if (Math.min(gone, 1440 - gone) > 12) { for (const [id, q] of this.programmes) this.tunes.set(id, q.tuneAt); this.programmes.clear(); if (this.on) this.retune(false); }
    this.set.volume(this.on ? this.volume : 0);
    if (!this.on) return;
    const p = this.programme(this.station);
    if (now >= this.nextLook) { this.nextLook = now + 0.1; p.plan(now, w); this.realise(p, now); }
    const talk = p.segments.find((x): x is TalkSegment => x.kind === 'talk' && x.at - 0.18 < now && x.until - 0.12 > now), record = p.segments.some((x) => x.kind === 'record' && x.at < now && x.until > now + 0.3);
    this.set.presenter(!!talk, s.style); this.set.passenger(w.speaking, !!talk); this.set.river(s.bed === 'river' ? (record && !talk ? 0.05 : 0.34) : 0);
    this.receive(w, now); if (talk) this.follow(talk, now);
  }
  private receive(w: Surroundings, now: number): void {
    this.signal = reception(STATION[this.station], w.at);
    if (this.tuning) {
      const { since, swoop } = this.tuning, ready = this.order.every((x) => x.at > now + 0.05 || x.until < now + 0.1 || this.playing.has(x.key));
      if (now - since < (swoop ? 0.5 : 0.16) || (!ready && now - since < 12)) return;
      this.tuning = null; this.since = now;
    }
    // A weak signal comes and goes as you drive through it, faster the faster you go.
    const lost = 1 - this.signal, flutter = lost < 0.05 ? 0 : lost * 0.28 * (0.5 + 0.5 * Math.sin(now * (0.7 + w.speed * 0.55) + 3 * Math.sin(now * 0.31))) * Math.min(1, w.speed / 3);
    this.set.receive(Math.max(0.08, this.signal - flutter - (now < this.dipUntil ? 0.6 : 0)));
  }

  // ---------- the running order, turned into sound ----------

  private programme(id: StationId): Programme {
    let p = this.programmes.get(id); if (p) return p;
    const { items, tracks, seed, heard, voice, readAlong } = this.o, seconds = (s: Extract<Step, { kind: 'line' }>): number | null => voice.seconds(this.clip(s.line)) ?? (readAlong ? guessSeconds(s.line) : null);
    p = new Programme({ station: STATION[id], items: items.filter((x) => x.station === id), tracks: tracks.filter((t) => t.station === id && !this.broken.has(t.id)), stings: this.o.stings?.filter((t) => t.station === id), seed: seed + 101 * this.made++, heard, seconds, tuneAt: this.tunes.get(id) });
    this.programmes.set(id, p); return p;
  }
  /** Which recording of a line to use. */
  private clip(l: Line): string { return this.o.clean?.() && l.cleanId ? l.cleanId : l.id; }
  private realise(p: Programme, now: number): void {
    const wanted = new Map(p.segments.map((s) => [s.key, s]));
    for (const [key, x] of this.playing) {
      const s = wanted.get(key), moved = s && s.at !== x.at && x.at > now + 0.02;
      if (!s || moved) { x.stop(this.ctx.currentTime + 0.08); this.playing.delete(key); } else if (s.until !== x.until && x instanceof Deck) x.retime();
    }
    for (const s of p.segments) {
      if (this.playing.has(s.key) || s.at > now + AHEAD) continue;
      if (this.fetching.has(s.key)) { if (s.kind === 'talk' && s.at < now + 0.1) p.slip(s.key, 0.25); continue; }
      this.fetching.add(s.key); const id = this.station;
      (s.kind === 'record' ? this.spin(s, id) : this.speak(s, id)).catch((e: unknown) => { console.warn('Radio: could not play', s.kind === 'record' ? s.track.file : s.item.id, e); if (s.kind === 'record') { this.broken.add(s.track.id); this.programmes.delete(id); } }).finally(() => this.fetching.delete(s.key));
    }
  }
  /** Still wanted, after however long the download took? */
  private wanted(id: StationId, key: number): boolean { return this.on && this.stoppedAt === null && this.station === id && !this.playing.has(key) && this.order.some((s) => s.key === key); }
  private async spin(s: RecordSegment, id: StationId): Promise<void> {
    const b = await this.records.get(this.o.base + s.track.file);
    if (this.wanted(id, s.key) && s.until + this.skew > this.ctx.currentTime + 0.1) this.playing.set(s.key, new Deck(this.ctx, this.set.music, s, b, this.skew));
  }
  private async speak(s: TalkSegment, id: StationId): Promise<void> {
    const { voice } = this.o, clips = await Promise.all(s.cues.map(({ step }) => { const file = step.kind === 'sting' ? this.o.base + step.sting.file : step.kind === 'line' && voice.seconds(this.clip(step.line)) !== null ? voice.url(this.clip(step.line)) : null; return file ? this.voices.get(file).catch(() => null) : null; }));
    if (!this.wanted(id, s.key)) return;
    const on: AudioScheduledSourceNode[] = [];
    s.cues.forEach((q, i) => {
      const at = q.at + this.skew, b = clips[i]; if (q.until + this.skew < this.ctx.currentTime) return;
      if (q.step.kind === 'sound') on.push(...this.effect(q.step.sound, at)); else if (!b) return; else if (q.step.kind === 'sting') on.push(this.sing(b, q.step.sting, at, s.cues.length > 1)); else { const g = this.ctx.createGain(); g.gain.value = 10 ** (levelled(b, SPOKEN) / 20); g.connect(q.step.line.via === 'phone' && !voice.phoned ? this.set.phone : this.set.voice); on.push(this.set.play(b, g, at)); }
    });
    this.playing.set(s.key, { at: s.at, until: s.until, stop: (at) => { for (const n of on) n.stop(at); } });
  }
  /** The station's tune, getting out of the way when somebody speaks over the end of it. */
  private sing(b: AudioBuffer, t: Sting, at: number, under: boolean): AudioBufferSourceNode {
    const g = this.ctx.createGain(), n = this.set.play(b, g, at), end = at + t.seconds; g.connect(this.set.studio);
    g.gain.setValueAtTime(0.95, Math.max(0, at)); if (under) { g.gain.setValueAtTime(0.95, Math.max(0, at + t.speak - 0.12)); g.gain.linearRampToValueAtTime(0.42, at + t.speak + 0.1); }
    g.gain.setValueAtTime(under ? 0.42 : 0.95, Math.max(at, end - 0.4)); g.gain.linearRampToValueAtTime(0, end); return n;
  }
  private effect(name: SoundName, at: number): AudioScheduledSourceNode[] {
    const { set } = this;
    if (isMade(name)) return [set.play(set.build(name, (sr) => makeSound(name, sr)), name === 'beep' || name === 'line-drop' || name === 'splash' ? set.phone : set.studio, at)];
    // The kettle is dealt with when it boils. The other one is a record being pulled back under the needle: the last few bars, backwards, faster and faster and then not.
    const deck = name === 'rewind' ? [...this.playing.values()].findLast((x): x is Deck => x instanceof Deck && x.at + this.skew < at) : undefined; if (!deck) return [];
    const src = set.play(deck.backwards(at, 2.6), set.studio, at), r = src.playbackRate;
    r.setValueAtTime(0.4, at); r.linearRampToValueAtTime(3.4, at + 0.34); r.linearRampToValueAtTime(1.1, at + 1.15); r.linearRampToValueAtTime(0.15, at + 1.4); src.stop(at + 1.45);
    return [src];
  }
  /** Captions, the kettle, and remembering what has been heard. */
  private follow(t: TalkSegment, now: number): void {
    const r = this.reading.key === t.key ? this.reading : (this.reading = { key: t.key, next: 0, counted: false }), clean = this.o.clean?.();
    for (; r.next < t.cues.length && t.cues[r.next].at <= now; r.next++) {
      const { at, until, step } = t.cues[r.next]; if (until < now) continue;
      if (step.kind === 'sting') continue;
      if (step.kind === 'sound') { if (step.sound === 'brownout') this.dipUntil = at + 1.6; continue; }
      const l = step.line, who = this.o.cast[l.speaker]; this.o.onCaption?.({ station: t.item.station, speaker: l.speaker, name: who?.name ?? l.speaker, colour: who?.colour ?? '#ffffff', text: clean && l.clean ? l.clean : l.text, seconds: until - at, phone: l.via === 'phone' });
    }
    // It counts as heard if you were here for most of it.
    const long = t.until - t.at; if (r.counted || this.tuning || now < t.at + long * 0.8 || this.since > t.at + long * 0.35) return;
    r.counted = true; const id = `${t.item.station}.${t.item.id}`; this.o.heard[id] = (this.o.heard[id] ?? 0) + 1; this.o.onHeard?.(id);
  }
  /** Somebody on it is speaking, and it is turned up far enough to be listened to. */
  get speaking(): boolean { if (!this.on || this.tuning || this.stoppedAt !== null || this.volume < 0.15) return false; const now = this.time; return this.order.some((s) => s.kind === 'talk' && s.at - 0.3 < now && s.until > now); }
  /** What is on at this moment. */
  get showing(): { track: Track | null; talk: TalkItem | null; signal: number; tuning: boolean } {
    const now = this.time, seg = this.on ? this.order : [], at = <K extends Segment['kind']>(kind: K) => seg.findLast((s): s is Extract<Segment, { kind: K }> => s.kind === kind && s.at <= now && s.until > now);
    return { talk: at('talk')?.item ?? null, track: at('record')?.track ?? null, signal: this.signal, tuning: !!this.tuning };
  }
  dispose(): void { this.silence(0); this.set.dispose(); this.programmes.clear(); }
}
