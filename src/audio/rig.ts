import { Bank, SFX, turn } from './bank';

/** Quieter than this is off. */
export const SILENT = -72;
export const clamp = (v: number, lo = 0, hi = 1): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (v: number, lo: number, hi: number): number => { const t = clamp((v - lo) / (hi - lo)); return t * t * (3 - 2 * t); };
export const gainOf = (db: number): number => (db <= SILENT ? 0 : 10 ** (db / 20));
/** Level through straight lines: `[[x, y], ...]` in rising x. */
export const line = (x: number, pts: readonly (readonly [number, number])[]): number => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) return lerp(pts[i - 1][1], pts[i][1], (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]));
  return pts[pts.length - 1][1];
};
/** Moves a plain number towards a target with time constant `tau` seconds. */
export const ease = (v: number, to: number, dt: number, tau: number): number => v + (to - v) * (1 - Math.exp(-dt / tau));

/** A parameter that glides. It only writes to the graph when the value has really moved. */
export class Glide {
  private last = NaN;
  constructor(private readonly p: AudioParam, private readonly tau = 0.06, private readonly eps = 0.01) {}
  to(v: number, now: number, tau = this.tau): void {
    // On low-rate contexts a fully open filter reaches Nyquist before 19 kHz.
    if (v > this.p.maxValue) v = this.p.maxValue;
    if (Math.abs(v - this.last) <= this.eps * Math.max(1e-4, Math.abs(this.last))) return;
    if (Number.isNaN(this.last)) this.p.setValueAtTime(v, now); else this.p.setTargetAtTime(v, now, tau);
    this.last = v;
  }
  get value(): number { return this.last; }
}

export interface ShotOptions {
  /** Loudness wanted, in LUFS at full volume. */ level: number; to: AudioNode; rate?: number; pan?: number; /** Context time to start. */ when?: number; lowpass?: number; highpass?: number; /** Also send this much (dB) into the space around. */ send?: number; sendTo?: AudioNode; /** Seconds into the sound. */ from?: number; /** Cut it to this length. */ length?: number; /** Let it in and out over this many seconds, for a piece out of something that goes on. */ fade?: number; onend?: () => void;
}
export interface Playing { stop(fade?: number): void; readonly name: string; readonly length: number; readonly startedAt: number }

/** What every part of the engine plays through: the clock, the bank and three ways to make a noise. */
export class Rig {
  readonly bank: Bank; private playing = 0; shots = 0;
  constructor(readonly ctx: BaseAudioContext, base: string, budget: number, readonly random: () => number = Math.random, public most = 40) { this.bank = new Bank(ctx, base, budget, random); }
  get now(): number { return this.ctx.currentTime; }

  /** Plays once. Returns null if it is not loaded yet, is too quiet to matter, or too much is going on already. */
  shot(name: string, o: ShotOptions): Playing | null {
    const pick = this.bank.take(name); if (!pick) return null;
    const buffer = this.bank.get(pick); if (!buffer || o.level <= SILENT || this.playing >= this.most) return null;
    const { ctx } = this, row = SFX[pick], src = ctx.createBufferSource(), gain = ctx.createGain(), rate = o.rate ?? 1, when = Math.max(ctx.currentTime, o.when ?? 0), nodes: AudioNode[] = [src, gain];
    src.buffer = buffer; src.playbackRate.value = rate; gain.gain.value = gainOf(o.level - row.v);
    let tail: AudioNode = src;
    for (const [type, f] of [['lowpass', o.lowpass], ['highpass', o.highpass]] as const) if (f && f < 19000) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = Math.min(f, ctx.sampleRate / 2); b.Q.value = 0.5; tail.connect(b); tail = b; nodes.push(b); }
    tail.connect(gain); tail = gain;
    if (o.pan) { const p = ctx.createStereoPanner(); p.pan.value = clamp(o.pan, -1, 1); tail.connect(p); tail = p; nodes.push(p); }
    tail.connect(o.to);
    if (o.sendTo && o.send !== undefined && o.send > -50) { const s = ctx.createGain(); s.gain.value = gainOf(o.send); tail.connect(s); s.connect(o.sendTo); nodes.push(s); }
    const skip = lead(buffer) + (o.from ?? 0), length = Math.min(o.length ?? 1e9, buffer.duration - skip) / rate;
    src.start(when, skip); if (o.fade) { const g = gain.gain, v = g.value, out = Math.min(o.fade, length / 3); g.setValueAtTime(0, when); g.linearRampToValueAtTime(v, when + Math.min(0.12, out)); g.setValueAtTime(v, when + length - out); g.linearRampToValueAtTime(0, when + length); src.stop(when + length + 0.02); } else if (o.length !== undefined) { gain.gain.setTargetAtTime(0, when + length - 0.04, 0.015); src.stop(when + length + 0.05); }
    this.playing++; this.shots++; this.bank.pin(pick, 1);
    let over = false; const end = (): void => { if (over) return; over = true; this.playing--; this.bank.pin(pick, -1); for (const n of nodes) n.disconnect(); o.onend?.(); };
    src.onended = end;
    return { name: pick, length, startedAt: when, stop: (fade = 0.03) => { const t = ctx.currentTime, g = gain.gain as AudioParam & { cancelAndHoldAtTime?(t: number): AudioParam }; if (o.fade && g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t); else g.cancelScheduledValues(t); gain.gain.setTargetAtTime(0, t, fade / 3); try { src.stop(t + fade * 1.5); } catch { /* Already over. */ } } };
  }

  /** Starts, holds until told to stop, then lets go: horns. */
  hold(name: string, o: ShotOptions): Playing | null {
    const buffer = this.bank.get(name), row = SFX[name]; if (!buffer || !row?.l) return null;
    const { ctx } = this, src = ctx.createBufferSource(), gain = ctx.createGain(), pan = ctx.createStereoPanner(), f = ctx.createBiquadFilter(), t = Math.max(ctx.currentTime, o.when ?? 0), send = ctx.createGain();
    const round = turn(buffer, row); src.buffer = buffer; src.loop = true; src.loopStart = round.from; src.loopEnd = round.to; src.playbackRate.value = o.rate ?? 1;
    f.type = 'lowpass'; f.frequency.value = Math.min(19000, ctx.sampleRate / 2, o.lowpass ?? 19000); f.Q.value = 0.5; pan.pan.value = clamp(o.pan ?? 0, -1, 1);
    gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(gainOf(o.level - row.v), t + 0.008);
    src.connect(f); f.connect(gain); gain.connect(pan); pan.connect(o.to); if (o.sendTo) { send.gain.value = gainOf(o.send ?? -12); pan.connect(send); send.connect(o.sendTo); }
    src.start(t, lead(buffer)); this.playing++; this.shots++; this.bank.pin(name, 1);
    src.onended = () => { this.playing--; this.bank.pin(name, -1); for (const n of [src, f, gain, pan, send]) n.disconnect(); o.onend?.(); };
    if (o.length !== undefined) { gain.gain.setTargetAtTime(0, t + o.length, 0.018); src.stop(t + o.length + 0.15); }
    return { name, length: o.length ?? Infinity, startedAt: t, stop: (fade = 0.05) => { const n = ctx.currentTime; gain.gain.cancelScheduledValues(n); gain.gain.setTargetAtTime(0, n, fade / 3); try { src.stop(n + fade * 2); } catch { /* Already over. */ } } };
  }
}

/** Decoders disagree about how much silence they leave in front. Finds where the sound really starts (up to 60 ms in). */
const LEADS = new WeakMap<AudioBuffer, number>();
export function lead(b: AudioBuffer): number {
  let s = LEADS.get(b); if (s !== undefined) return s;
  const d = b.getChannelData(0), n = Math.min(d.length, Math.floor(b.sampleRate * 0.06)); let peak = 0; for (let i = 0; i < d.length; i += 3) { const a = Math.abs(d[i]); if (a > peak) peak = a; }
  let i = 0; while (i < n && Math.abs(d[i]) < peak * 0.004) i++;
  s = i >= n ? 0 : Math.max(0, i / b.sampleRate - 0.0015); LEADS.set(b, s); return s;
}

/** Loops with things in them that one would know again: the same laugh in the same crowd every sixteen seconds, the same crunch in the snow. They never go all the way round. After a part of it they melt into another part, picked by chance. */
const WANDERS = /^(crowd|station|city|tyre)\/|^wind\/(street|leaves)|^river\/lap/;

/** A sound that goes round for as long as it is wanted. It starts itself when it becomes audible and lets go of its memory when it is not. */
export class LoopVoice {
  private src: AudioBufferSourceNode | null = null; /** Lets one sound out while the next comes in. */ private door: GainNode | null = null; private readonly gain: GainNode; private readonly filter: BiquadFilterNode | null; private readonly panner: StereoPannerNode | null; private readonly level: Glide; private readonly cut: Glide | null; private readonly side: Glide | null; private speed: Glide | null = null; private quietSince = 0; private playing = ''; /** When it moves on to another part of itself. */ private moves = Infinity;
  /** Loudness last asked for, LUFS. */ asked = SILENT;
  constructor(private readonly rig: Rig, public name: string, to: AudioNode, o: { filter?: BiquadFilterType; pan?: boolean; tau?: number; q?: number } = {}) {
    const { ctx } = rig; this.gain = ctx.createGain(); this.gain.gain.value = 0; this.level = new Glide(this.gain.gain, o.tau ?? 0.08); let tail: AudioNode = this.gain;
    if (o.filter) { this.filter = ctx.createBiquadFilter(); this.filter.type = o.filter; this.filter.Q.value = o.q ?? 0.5; this.cut = new Glide(this.filter.frequency, 0.06, 0.01); } else { this.filter = null; this.cut = null; }
    if (o.pan) { this.panner = ctx.createStereoPanner(); this.side = new Glide(this.panner.pan, 0.05, 0.02); tail.connect(this.panner); tail = this.panner; } else { this.panner = null; this.side = null; }
    if (this.filter) this.filter.connect(this.gain); tail.connect(to);
  }
  get on(): boolean { return this.src !== null; }
  set(lufs: number, rate = 1, cutoff = 19000, pan = 0): void {
    const { rig } = this, now = rig.now; this.asked = lufs;
    if (lufs <= SILENT) {
      this.level.to(0, now); if (this.src) { if (!this.quietSince) this.quietSince = now; else if (now - this.quietSince > 1.2) this.drop(); } return;
    }
    this.quietSince = 0;
    // Another siren, another gear, the pedals and then the freewheel: one melts into the other. Cut off, each change would be a click.
    if (this.src && this.playing !== this.name && this.rig.bank.get(this.name)) this.part();
    if (this.src && now >= this.moves) { this.part(0.45); this.begin(rate, 1.3); }
    if (!this.src && !this.begin(rate)) return;
    this.level.to(gainOf(lufs - SFX[this.playing].v), now); this.speed!.to(clamp(rate, 0.1, 4), now); this.cut?.to(clamp(cutoff, 20, 19000), now); this.side?.to(clamp(pan, -1, 1), now);
  }
  private begin(rate: number, seconds = 0.03): boolean {
    const b = this.rig.bank.get(this.name), row = SFX[this.name]; if (!b || !row?.l) return false;
    const s = (this.src = this.rig.ctx.createBufferSource()); s.buffer = b; s.loop = true; const { from, to } = turn(b, row); s.loopStart = from; s.loopEnd = to; s.playbackRate.value = rate; this.speed = new Glide(s.playbackRate, 0.05, 0.002); this.speed.to(rate, this.rig.now);
    const door = (this.door = this.rig.ctx.createGain()), t = this.rig.now; door.gain.setValueAtTime(0, t); door.gain.linearRampToValueAtTime(1, t + seconds); this.moves = WANDERS.test(this.name) ? t + ((to - from) / rate) * (0.35 + 0.4 * this.rig.random()) : Infinity; s.connect(door); door.connect(this.filter ?? this.gain); s.start(this.rig.now, from + this.rig.random() * (to - from)); this.playing = this.name; this.rig.bank.pin(this.name, 1); return true;
  }
  /** Lets go of what is playing, over a few hundredths of a second, or slower. */
  private part(tau = 0.02): void {
    const { src, door, playing, rig } = this, t = rig.now; if (!src || !door) return; this.src = null; this.door = null; this.speed = null; this.quietSince = 0;
    door.gain.cancelScheduledValues(t); door.gain.setTargetAtTime(0, t, tau); try { src.stop(t + 6 * tau); } catch { /* Never started. */ } src.onended = () => { src.disconnect(); door.disconnect(); }; rig.bank.pin(playing, -1);
  }
  /** Stops at once. Fade first by asking for silence. */
  drop(): void { if (!this.src) return; try { this.src.stop(); } catch { /* Never started. */ } this.src.disconnect(); this.door?.disconnect(); this.src = null; this.door = null; this.speed = null; this.quietSince = 0; this.rig.bank.pin(this.playing, -1); }
  dispose(): void { this.drop(); this.gain.disconnect(); this.filter?.disconnect(); this.panner?.disconnect(); }
}
