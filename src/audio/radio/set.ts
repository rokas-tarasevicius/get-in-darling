/** The radio itself: aerial, tuner, a telephone line into the studio, four tired speakers and a volume knob. Knows nothing about stations. */
import { hiss, river, sweep } from './sfx';
import { RATE } from './shelf';

type Samples = Float32Array<ArrayBuffer>;
/** How far the records come down under a presenter, and the whole set under a passenger. Talk goes lower than music: two voices at once is nobody. */
const UNDER_VOICE = { turns: 0.26, mix: 0.4 }, UNDER_PASSENGER = { music: 0.3, talk: 0.13 };

export class RadioSet {
  /** Where things are plugged in. */ readonly music: GainNode; readonly studio: GainNode; /** Presenters, by way of the studio. */ readonly voice: GainNode; readonly phone: AudioNode; readonly fx: GainNode;
  private readonly ctx: BaseAudioContext; private readonly made = new Map<string, AudioBuffer>(); private readonly aims = new Map<AudioParam, number>(); private readonly loops = new Map<string, AudioBufferSourceNode>();
  private readonly bedLevel: GainNode; private readonly band: BiquadFilterNode; private readonly carrier: GainNode; private readonly hissing: GainNode; private readonly dip: BiquadFilterNode; private readonly duck: GainNode; private readonly knob: GainNode;

  constructor(ctx: BaseAudioContext, out: AudioNode) {
    this.ctx = ctx;
    const gain = (v: number): GainNode => { const g = ctx.createGain(); g.gain.value = v; return g; };
    const filter = (type: BiquadFilterType, hz: number, q = 0.7, db = 0): BiquadFilterNode => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.Q.value = q; f.gain.value = db; return f; };
    /** Wires them up in order and gives back the first. */
    const chain = <T extends AudioNode>(first: T, ...rest: AudioNode[]): T => { [first, ...rest].reduce((a, b) => a.connect(b)); return first; };
    this.knob = gain(0); this.duck = gain(1); this.dip = filter('peaking', 1900, 0.6);
    // Every station squashes its sound so it is as loud as the next one along. So does this.
    const squash = ctx.createDynamicsCompressor(); squash.threshold.value = -15; squash.ratio.value = 3; squash.knee.value = 10; squash.attack.value = 0.006; squash.release.value = 0.18;
    chain(squash, gain(0.7), filter('highpass', 42), filter('peaking', 115, 0.9, 1.6), filter('peaking', 2600, 0.7, 1.4), filter('lowpass', 13200, 0.6), this.dip, this.duck, this.knob, out);
    // Two paths meet at the tuner: the station, which loses its top first when the signal is weak, and the noise that is there instead.
    // The shelf puts back what browsers take off the top when they play 32 kHz sound at 48.
    this.band = filter('lowpass', 15000, 0.5); this.carrier = gain(0); chain(this.band, filter('highshelf', 8500, 0.7, 3), this.carrier, squash);
    this.hissing = gain(0); this.hissing.connect(squash); this.fx = gain(0.5); this.fx.connect(squash);
    this.music = gain(1); this.studio = gain(1); this.bedLevel = gain(0); for (const n of [this.music, this.studio, this.bedLevel]) n.connect(this.band);
    this.voice = gain(1); this.voice.connect(this.studio);
    // A telephone: narrow, a bit crushed, close to your ear.
    const crush = ctx.createWaveShaper(); crush.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 1.9) / Math.tanh(1.9));
    this.phone = chain(filter('highpass', 380, 0.8), filter('highpass', 300), crush, filter('peaking', 1500, 0.9, 4), filter('lowpass', 3300, 0.9), filter('lowpass', 3600), gain(0.92), this.studio);
  }

  /** Moves a control smoothly, and only when it is told something new. */
  private aim(p: AudioParam, to: number, seconds: number): void {
    const was = this.aims.get(p); if (was !== undefined && Math.abs(was - to) < Math.max(1e-4, Math.abs(to) * 0.012)) return;
    this.aims.set(p, to); p.cancelScheduledValues(this.ctx.currentTime); p.setTargetAtTime(to, this.ctx.currentTime, Math.max(0.003, seconds));
  }
  volume(v: number): void { this.aim(this.knob.gain, v ** 1.7, 0.04); }
  /** A presenter has started or stopped talking over whatever is playing. */
  presenter(talking: boolean, style: keyof typeof UNDER_VOICE): void { this.aim(this.music.gain, talking ? UNDER_VOICE[style] : 1, talking ? 0.07 : 0.28); }
  /** A passenger has. The middle of the sound goes too, which is where their words are. */
  passenger(speaking: boolean, overTalk: boolean): void { this.aim(this.duck.gain, speaking ? (overTalk ? UNDER_PASSENGER.talk : UNDER_PASSENGER.music) : 1, speaking ? 0.06 : 0.45); this.aim(this.dip.gain, speaking ? -7 : 0, 0.1); }
  /** `q`: 1 is a perfect signal, 0 is none. */
  receive(q: number): void { this.loop('hiss', this.hissing, (sr, i) => hiss(sr, 1 + i)); this.aim(this.carrier.gain, 0.55 + 0.45 * q, 0.05); this.aim(this.band.frequency, 2200 + 12800 * q ** 1.6, 0.06); this.aim(this.hissing.gain, 0.0035 + 0.2 * (1 - q) ** 1.6, 0.06); }
  /** Between stations. */
  static(loud: boolean): void { this.loop('hiss', this.hissing, (sr, i) => hiss(sr, 1 + i)); this.aim(this.carrier.gain, 0, 0.01); this.aim(this.hissing.gain, loud ? 0.34 : 0.16, 0.012); }
  whoosh(n: number): void { this.play(this.build(`sweep${n % 4}`, (sr) => sweep(sr, 11 + (n % 4))), this.fx, this.ctx.currentTime); }
  river(level: number): void { if (level > 0) this.loop('river', this.bedLevel, (sr, i) => river(sr, 3 + i)); this.aim(this.bedLevel.gain, level, 0.5); }
  off(): void { this.aim(this.carrier.gain, 0, 0.02); this.aim(this.hissing.gain, 0, 0.02); this.aim(this.bedLevel.gain, 0, 0.05); }

  /** Makes a sound the first time it is wanted. */
  build(name: string, make: (sr: number, channel: number) => Samples, channels = 1): AudioBuffer {
    let b = this.made.get(name); if (b) return b;
    const all = Array.from({ length: channels }, (_, i) => make(RATE, i)); b = this.ctx.createBuffer(channels, all[0].length, RATE); all.forEach((x, i) => b!.copyToChannel(x, i));
    this.made.set(name, b); return b;
  }
  /** Plays a buffer at a moment on the context's clock. If that has gone, it comes in part of the way through. */
  play(b: AudioBuffer, to: AudioNode, at: number): AudioBufferSourceNode {
    const s = this.ctx.createBufferSource(), now = this.ctx.currentTime; s.buffer = b; s.connect(to); s.start(Math.max(at, now), now - at > 0.02 ? now - at : 0); return s;
  }
  private loop(name: string, to: AudioNode, make: (sr: number, channel: number) => Samples): void {
    if (this.loops.has(name)) return;
    const s = this.ctx.createBufferSource(); s.buffer = this.build(name, make, 2); s.loop = true; s.connect(to); s.start(); this.loops.set(name, s);
  }
  dispose(): void { for (const s of this.loops.values()) s.stop(); this.loops.clear(); this.knob.disconnect(); }
}
