import { Glide, clamp, ease, gainOf, lerp } from './rig';
import { Reverb, Walls } from './space';

/** What the player can turn up and down, 0 to 1. `quiet` is the late-night option. */
export interface Levels { master: number; voices: number; cab: number; city: number; weather: number; radio: number; ui: number; /** Same in both ears. */ mono: boolean; /** Late at night: loud things come down, small things come up, less bass. */ quiet: boolean }
export const LEVELS: Levels = { master: 0.8, voices: 1, cab: 0.7, city: 0.8, weather: 0.8, radio: 0.6, ui: 0.7, mono: false, quiet: false };
/** Sliders feel even when loudness, not gain, goes in even steps: 1 is as mixed plus a little, the default is as mixed. */
const slide = (v: number, at: number): number => (v <= 0.001 ? 0 : 10 ** ((32 * (clamp(v) ** 0.6 - at ** 0.6)) / 20));

/** Everything is mixed to land near -18 LUFS. This is the one knob that sets the street and the cab against the people talking, dB. */
export const WORLD = 7;
/** Where the street wants to sit with nobody talking, LUFS. A slow hand on the fader brings a mews at four in the morning half way up to it and a storm half way down. */
const AIM = -21;
/** How far the street steps back for speech, dB. */
const DUCK = 8;
/** And how far for somebody on the radio, dB. */
const LEAN = 4.5;
/** Nothing leaves above this, dBFS. */
export const CEILING = -1.4;

/** Straight up to `from`, then bends so that it can never pass `top`. */
function bend(from: number, top: number, span: number): Float32Array<ArrayBuffer> {
  const n = 4097, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = ((i / (n - 1)) * 2 - 1) * span, a = Math.abs(x); c[i] = Math.sign(x) * (a <= from ? a : from + (top - from) * Math.tanh((a - from) / (top - from))); }
  return c;
}

/**
 * The desk. Sounds go in by what they are (`cab`, `city`, `weather`) and where they are: `out` in the open air, `in` inside the cab.
 *
 *   out: cab, city, weather + echo -> the glass (shut when the ears are inside) -\
 *   in:  cab, weather ----------------------------------------------------------- bed -> steps back for speech -\
 *   radio ------------------------------------------------------------------------------ steps back further -----+-> pause -\
 *   voices, ui -------------------------------------------------------------------------------------------------------------+-> night -> volume -> safety -> ears
 */
export class Desk {
  readonly out: Record<'cab' | 'city' | 'weather', GainNode>; readonly in: Record<'cab' | 'weather', GainNode>; readonly voices: GainNode; /** Noises the story makes: they belong with the voices. */ readonly story: GainNode; readonly radio: GainNode; readonly ui: GainNode;
  /** Send here for the echo of the street. */ readonly echo: Reverb; /** The cab's own noises come back off the walls. */ readonly walls: Walls; /** A little of the cab itself, for people talking inside it. */ readonly cabin: GainNode; /** Heard while the game stands still: what a slider in the settings sounds like. */ readonly trial: GainNode;
  readonly levels: Levels = { ...LEVELS };
  private readonly hush: Glide; private readonly detail: Glide; private readonly glassCut: Glide; private readonly glassCut2: Glide; private readonly glassGain: Glide; private readonly inGain: Glide; private readonly inCut: Glide; private readonly bedGain: Glide; private readonly bedDip: Glide; private readonly radioGain: Glide; private readonly radioDip: Glide; private readonly echoGain: Glide; private readonly cabinGain: Glide;
  private readonly vol: Record<string, Glide[]> = {}; private readonly night: DynamicsCompressorNode; private readonly nightBass: BiquadFilterNode; private readonly nightUp: Glide; private readonly masterGain: Glide; private readonly fade: GainNode; private readonly still: GainNode; private readonly setCut: Glide; private readonly setGain: Glide; private readonly down: GainNode; readonly end: AudioNode;
  /** 0 nobody is talking, 1 somebody is. Moves gently. */ speech = 0; /** Somebody on the radio is talking and nobody in the cab is, so one listens: the street steps back a little. */ listening = false; private lean = 0; private inside = 0; private readonly ear: AnalyserNode; private readonly wave = new Float32Array(2048); private short = 0; private long = 0; private looked = 0; /** What the slow hand is doing, dB. */ ride = 0; private fresh = 0;

  constructor(private readonly ctx: BaseAudioContext, small = false) {
    const g = (v = 1): GainNode => { const n = ctx.createGain(); n.gain.value = v; return n; };
    const f = (type: BiquadFilterType, hz: number, q = 0.5, gain = 0): BiquadFilterNode => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = Math.min(hz, ctx.sampleRate / 2); n.Q.value = q; n.gain.value = gain; n.channelCount = 2; n.channelCountMode = 'explicit'; return n; }; // always two channels: a filter that goes from one to two in the middle of a sound can click, and Firefox says so
    // The glass: two gentle low-pass filters and a drop, so outside is heard through the body when the ears are in the cab.
    const air = g(), g1 = f('lowpass', 19000), g2 = f('lowpass', 19000), glass = g(); air.connect(g1); g1.connect(g2); g2.connect(glass);
    this.echo = new Reverb(ctx, small); const echoOut = g(0.5); this.echo.output.connect(echoOut); echoOut.connect(air); this.walls = new Walls(ctx, air);
    const inside = g(), inTone = f('lowpass', 19000); inside.connect(inTone);
    const bed = g(), dip = f('peaking', 2300, 0.55, 0), floor = f('highpass', 32, 0); glass.connect(dip); inTone.connect(dip); dip.connect(floor); floor.connect(bed); // Below 32 Hz it only costs headroom.
    this.out = { cab: g(), city: g(), weather: g() }; this.in = { cab: g(), weather: g() };
    const street = g(); street.connect(air); this.hush = new Glide(street.gain, 0.35);
    this.out.cab.connect(air); this.out.city.connect(street); this.out.weather.connect(street); for (const n of Object.values(this.in)) n.connect(inside);
    this.voices = g(); this.story = g(); this.radio = g(); this.ui = g(); const radioDip = f('peaking', 2300, 0.55, 0), radioDuck = g(); /* In the hut and at the arch it is a small set on a shelf, not four speakers round your ears. */ const shelf = f('lowpass', 19000), shelfGain = g(); this.radio.connect(shelf); shelf.connect(shelfGain); shelfGain.connect(radioDip); radioDip.connect(radioDuck); this.setCut = new Glide(shelf.frequency, 0.25); this.setGain = new Glide(shelfGain.gain, 0.25);
    // Voices in the cab touch its trim: a very short, dark, quiet echo.
    this.cabin = g(0.16); const box = ctx.createConvolver(); box.buffer = this.trimEcho(); this.cabin.connect(box);
    // The interface is heard over a paused game and people talk in the hut while the street stands still, so both join after the fader that shuts the world up.
    const world = (this.fade = g()), sum = g(); bed.connect(world); radioDuck.connect(world); const detail = g(); this.detail = new Glide(detail.gain, 0.04);
    // An egg timer does not tick on while the clock is stopped, though the interface can still be heard.
    this.still = g(); this.story.connect(this.still); this.still.connect(detail); this.ui.connect(detail);
    this.trial = g(); for (const n of [world, this.voices, detail, box, this.trial]) n.connect(sum);
    // What the slow hand listens to: the street and the cab, before they step back for anybody. Weighted as ears are.
    this.ear = ctx.createAnalyser(); this.ear.fftSize = 2048; this.ear.smoothingTimeConstant = 0; const e1 = f('highpass', 55, 0), e2 = f('highshelf', 1600, 0, 4); glass.connect(e1); inTone.connect(e1); e1.connect(e2); e2.connect(this.ear);
    // Night: with the option off the compressor sits at ratio 1 and does nothing at all.
    this.nightBass = f('lowshelf', 130, 0.7, 0); this.night = ctx.createDynamicsCompressor(); this.night.threshold.value = 0; this.night.ratio.value = 1; this.night.knee.value = 0; this.night.attack.value = 0.012; this.night.release.value = 0.5; const up = g();
    // Safety: catches crashes and horns. Its built-in make-up gain is taken back out.
    const safe = ctx.createDynamicsCompressor(); safe.threshold.value = -7; safe.knee.value = 5; safe.ratio.value = 14; safe.attack.value = 0.0015; safe.release.value = 0.16; const back = g(gainOf(makeup(-7, 5, 14) * -1));
    this.down = ctx.createGain(); const master = g(), soft = ctx.createWaveShaper(), hard = ctx.createWaveShaper(), top = gainOf(CEILING);
    soft.curve = bend(0.66, top * 0.985, 4); soft.oversample = '2x'; const inTo = g(1 / 4), hardIn = g(1); hard.curve = bend(top * 0.94, top, 1); hard.oversample = 'none';
    sum.connect(this.nightBass); this.nightBass.connect(this.night); this.night.connect(up); up.connect(master); master.connect(safe); safe.connect(back); back.connect(this.down); this.down.connect(inTo); inTo.connect(soft); soft.connect(hardIn); hardIn.connect(hard); hard.connect(ctx.destination); this.end = hard;
    this.glassCut = new Glide(g1.frequency, 0.12); this.glassCut2 = new Glide(g2.frequency, 0.12); this.glassGain = new Glide(glass.gain, 0.12); this.inGain = new Glide(inside.gain, 0.12); this.inCut = new Glide(inTone.frequency, 0.12); this.bedGain = new Glide(bed.gain, 0.2); this.bedDip = new Glide(dip.gain, 0.2, 0.02); this.radioGain = new Glide(radioDuck.gain, 0.2); this.radioDip = new Glide(radioDip.gain, 0.2, 0.02);
    this.nightUp = new Glide(up.gain, 0.3); this.masterGain = new Glide(master.gain, 0.05); this.echoGain = new Glide(echoOut.gain, 0.2); this.cabinGain = new Glide(this.cabin.gain, 0.15);
    this.vol = { cab: [new Glide(this.out.cab.gain), new Glide(this.in.cab.gain)], city: [new Glide(this.out.city.gain)], weather: [new Glide(this.out.weather.gain), new Glide(this.in.weather.gain)], voices: [new Glide(this.voices.gain), new Glide(this.story.gain)], radio: [new Glide(this.radio.gain)], ui: [new Glide(this.ui.gain)] };
    this.set({});
  }

  set(l: Partial<Levels>): void {
    Object.assign(this.levels, l); const { levels: v, ctx } = this, now = ctx.currentTime;
    for (const k of ['cab', 'city', 'weather', 'voices', 'radio', 'ui'] as const) for (const n of this.vol[k]) n.to(slide(v[k], LEVELS[k]), now, 0.05);
    this.masterGain.to(slide(v.master, LEVELS.master), now); this.down.channelCount = v.mono ? 1 : 2; this.down.channelCountMode = v.mono ? 'explicit' : 'max'; this.down.channelInterpretation = 'speakers';
    // Late at night: everything over a murmur is folded down by two thirds, then the whole lot is brought up a little.
    const n = this.night, set = (p: AudioParam, x: number): void => void p.setTargetAtTime(x, now, 0.1);
    set(n.threshold, v.quiet ? -36 : 0); set(n.ratio, v.quiet ? 3 : 1); set(n.knee, v.quiet ? 18 : 0); set(this.nightBass.gain, v.quiet ? -7 : 0); this.nightUp.to(v.quiet ? gainOf(5.5 - makeup(-36, 18, 3)) : 1, now);
  }

  /** How far a slider has a sound turned up, as gain: 1 is as mixed. */
  turned(k: 'cab' | 'city' | 'voices' | 'radio'): number { return slide(this.levels[k], LEVELS[k]); }

  /** `inside` 0 to 1: how much the ears are in the cab. `talk` 0 to 1: how much of the room speech needs. */
  update(dt: number, inside: number, talk: number, soft: number, still = false): void {
    const now = this.ctx.currentTime; this.inside = inside;
    // Speech pushes the rest back quickly enough to catch the first word and lets it return over a second or so.
    const tau = talk > this.speech ? 0.12 : 0.75; this.speech += (talk - this.speech) * (1 - Math.exp(-dt / tau)); const s = this.speech;
    this.hush.to(gainOf(still ? -30 : -4 * soft), now, still ? 0.075 : 0.35);
    this.detail.to(gainOf(-10 * s), now);
    this.lean += ((this.listening ? 1 - s : 0) * Math.min(1, slide(this.levels.radio, LEVELS.radio)) - this.lean) * (1 - Math.exp(-dt / (this.listening ? 0.3 : 0.9)));
    this.listen(dt); this.bedGain.to(gainOf(WORLD + this.ride - DUCK * s - LEAN * this.lean), now, 0.05); this.bedDip.to(-4 * s, now, 0.05); this.radioGain.to(gainOf((still ? -30 : 0) - 11 * s), now, 0.05); this.radioDip.to(-5 * s, now, 0.05);
    const cut = 19000 * (1250 / 19000) ** inside; this.glassCut.to(cut, now); this.glassCut2.to(Math.min(19000, cut * 2.1), now); this.glassGain.to(gainOf(-9 * inside), now);
    this.inGain.to(gainOf(lerp(-7, 0, inside)), now); this.inCut.to(lerp(5200, 19000, inside), now); this.echoGain.to(gainOf(-6 - 2 * inside - 3 * soft - (still ? 15 : 0)), now); this.cabinGain.to(lerp(0.05, 0.17, inside) * slide(this.levels.voices, LEVELS.voices), now);
  }
  /**
   * The slow hand. It takes the quieter of the last two seconds and the last twenty, so a crash or a horn does not make it flinch and a
   * lull in the rain stays a lull, and it moves over seconds, so nobody hears it move.
   */
  private listen(dt: number): void {
    this.fresh += dt; this.looked += dt; if (this.looked < 0.045) return; const d = this.looked, { wave } = this; this.looked = 0; this.ear.getFloatTimeDomainData(wave); let p = 0; for (let i = 0; i < wave.length; i += 2) p += wave[i] * wave[i]; p = (p / (wave.length / 2)) * 1.6 + 1e-9;
    const first = this.fresh < 1.5; this.short = ease(this.short, p, d, first ? 0.3 : 2); this.long = ease(this.long, p, d, first ? 0.3 : 20);
    const loud = 10 * Math.log10(Math.min(this.short, this.long)) - 0.7 + WORLD, want = clamp((AIM - loud) * 0.5, -6, 8); this.ride = ease(this.ride, want, d, first ? 0.4 : want < this.ride ? 3 : 7);
  }
  /** Out of the cab, in a room with a radio of its own. */
  indoors(on: boolean): void { const t = this.ctx.currentTime; this.setCut.to(on ? 3000 : 19000, t); this.setGain.to(on ? gainOf(-9) : 1, t); }
  /** Stops the noises the story makes, or lets them go on. */
  hold(on: boolean): void { const t = this.ctx.currentTime; this.still.gain.cancelScheduledValues(t); this.still.gain.setTargetAtTime(on ? 0 : 1, t, 0.06); }
  /** Somewhere new: take stock quickly. */ settle(): void { this.fresh = 0; }
  get earsInside(): number { return this.inside; }
  /** Fades the world, not the interface or the talking: for pausing and for the first moment. */
  dim(to: number, seconds: number): void { const t = this.ctx.currentTime, p = this.fade.gain; p.cancelScheduledValues(t); p.setTargetAtTime(to, t, seconds / 3); }

  /** Door cards, glass and a headrest: 90 ms of nothing much. */
  private trimEcho(): AudioBuffer {
    const { ctx } = this, sr = ctx.sampleRate, n = Math.floor(0.09 * sr), b = ctx.createBuffer(2, n, sr); let s = 77;
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lo = 0; for (let i = 0; i < n; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; lo += 0.32 * ((s / 2147483648 - 1) * Math.exp(-i / (0.016 * sr)) * Math.min(1, i / (0.002 * sr)) - lo); d[i] = lo; } }
    return b;
  }
}

/** What the browser's compressor adds by itself, in dB (Web Audio 1.0, "computing the makeup gain"). */
export function makeup(threshold: number, knee: number, ratio: number): number {
  const lin = (d: number): number => 10 ** (d / 20), t = lin(threshold);
  if (ratio <= 1) return 0;
  // The curve bends through the knee, then goes on at 1/ratio. `k` is chosen so that the slope matches where the knee ends.
  const kneeEnd = lin(threshold + knee), bendAt = (x: number, k: number): number => (x < t ? x : t + (1 - Math.exp(-k * (x - t))) / k);
  let k = 5;
  if (knee > 0) { let lo = 0.1, hi = 10000; for (let i = 0; i < 15; i++) { const x = kneeEnd, x2 = x * 1.001, slope = (20 * Math.log10(bendAt(x2, k)) - 20 * Math.log10(bendAt(x, k))) / (20 * Math.log10(x2) - 20 * Math.log10(x)); if (slope < 1 / ratio) hi = k; else lo = k; k = Math.sqrt(lo * hi); } }
  const yKnee = 20 * Math.log10(knee > 0 ? bendAt(kneeEnd, k) : t), full = lin(yKnee + (0 - (threshold + knee)) / ratio);
  return 20 * Math.log10((1 / full) ** 0.6);
}
