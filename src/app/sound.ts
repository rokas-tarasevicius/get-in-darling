/**
 * Where the sound plugs in. The engine (`src/audio/index.ts`), the radio's records and the recorded voices are other people's work and arrive in
 * their own time: whatever is there is used, and the game plays in silence with whatever is not.
 */
import { RadioSilence } from '../audio/language';
import type { VoiceBank } from '../audio/voice';
import type { CharacterId, Line, SimWorld, StoryFrame } from '../contracts';
import { addressOf } from '../contracts/sites';
import type { GameController } from '../game';
import type { Performance } from '../view/cabin';
import type { CameraMode, CameraPose } from '../view/camera';
import type { Settings } from '../ui';
import type { Keeper } from './storage';
import { SLUG } from '../contracts/name';

/** The parts of `GameAudio` the game uses. */
interface Engine {
  readonly ctx: BaseAudioContext; readonly desk: { readonly radio: AudioNode; listening: boolean }; readonly running: boolean; /** On a phone. */ readonly small?: boolean;
  readonly voices: { bank: VoiceBank; follow(story: StoryFrame | null, o?: { clean?: boolean; done?: (id: string) => void }): void; language(clean: boolean): void; cut(): void; say(line: Line): void; readonly talking: boolean; mouth(who: CharacterId): Pick<Performance, 'level' | 'elapsed' | 'cues'> | null };
  readonly cues: { story(name: string, on?: boolean): void; ui(kind: string): void; meter(pence: number | null): void; paid(how: 'card' | 'cash'): void };
  preload(): Promise<void>; preloadRest(): Promise<void>; attach(sim: SimWorld): void; update(dt: number, sim: SimWorld, view: { camera: 'chase' | 'bonnet' | 'seat' | 'cinematic'; x: number; y: number; z: number; heading: number; time: number; room?: 'hut' | 'arch' | null }): void;
  apply(s: Partial<Settings> & { quiet?: boolean }): void; pause(on: boolean): void; preview?(what: 'voices' | 'engine' | 'city' | 'radio'): void; start(): Promise<boolean>; dispose(): void;
}
interface AudioModule { createAudio(o?: { base?: string; ctx?: BaseAudioContext }): Engine; openVoices?(base: string): Promise<VoiceBank> }
type RadioModule = typeof import('../audio/radio');
type Radio = Awaited<ReturnType<RadioModule['createRadio']>>;

const engines = import.meta.glob<AudioModule>('../audio/index.ts'), BASE = new URL(import.meta.env.BASE_URL, document.baseURI).href, SAVE = `${SLUG}.radio`;
/** Who a passenger without a story sounds like to the radio: it has four kinds of people who ask for something else. */
const SLIDERS = ['voices', 'engine', 'city', 'radio'] as const, KINDS = ['lad', 'girl', 'posh', 'nan'] as const;

export class Sound {
  private gate: RadioSilence | null = null;
  private opening?: Promise<void>;
  private paused = false;
  private engine: Engine | null = null; private radio: Radio | null = null; private bank: VoiceBank | null = null; private time = 0; private off: (() => void)[] = []; private clean = false; private settings: Settings | null = null; private wanted: boolean | null = null; private riders = 0;
  /** The set is in the dash and warm: called once, with what the interface needs to show it and its captions. */ onRadio: ((r: Radio) => void) | null = null;
  /** `ctx` renders into a file instead of the speakers, for films. */
  constructor(private readonly o: { storage?: Keeper; ctx?: BaseAudioContext } = {}) {}
  get context(): BaseAudioContext | null { return this.engine?.ctx ?? null; }

  /** The sounds of the first minute. */ private first: Promise<void> = Promise.resolve(); /** They are here. */ begun = false;
  private program: AudioModule | null = null; /** Whoever is playing: it gets the engine as soon as there is one. */ private game: GameController | null = null;
  /** Has the program for it sent. Opening the sound card takes this thread a quarter of a second, and nobody can hear anything before the first click: that is left to `load`, or to the click if it comes first. */
  async fetch(): Promise<void> { try { this.program ??= (await Object.values(engines)[0]?.()) ?? null; } catch (e) { console.warn('No sound tonight', e); } }
  /** Opens the engine and sends for what is needed first. Resolves when there is an engine, or straight away when there is none. */
  async load(): Promise<void> { await this.fetch(); this.make(); }
  private make(): void {
    const m = this.program; if (!m || this.engine || this.over) return;
    try {
      this.engine = m.createAudio({ base: addressOf(BASE, 'audio/sfx/'), ...(this.o.ctx ? { ctx: this.o.ctx } : {}) }); if (this.settings) this.apply(this.settings);
      this.opening = m.openVoices?.(addressOf(BASE, 'audio/voice/')).then((bank) => { this.bank = bank; if (this.engine) this.engine.voices.bank = bank; });
      this.first = this.engine.preload().catch(() => undefined).then(() => { this.begun = true; }); // nobody can hear anything before the first click, so nobody waits for these
      if (this.paused) this.engine.pause(true); if (this.game) this.attach(this.game);
    } catch (e) { console.warn('No sound tonight', e); }
  }
  /** Everything that can wait until the wheels are turning. */
  async loadRest(seed: number): Promise<void> {
    await this.load(); const { engine } = this; if (!engine) return;
    try { await this.first; await engine.preloadRest(); } catch { /* It fetches what it needs when it needs it. */ }
    try {
      const [{ createRadio }] = await Promise.all([import('../audio/radio'), this.opening]);
      if (this.engine !== engine) return;
      this.gate = new RadioSilence(engine.desk.radio);
      const radio = await createRadio({ ctx: engine.ctx as AudioContext, out: this.gate.input, base: addressOf(BASE, 'audio/radio/'), seed, voice: this.bank ?? undefined, lite: engine.small, clean: () => this.clean, save: this.remembered() });
      if (this.engine !== engine) { radio.dispose(); return; }
      this.radio = radio; radio.hold(this.paused);
      radio.on('remark', (r) => { if (r.line) engine.voices.say(r.line); }); // it is in the captions already; who has been recorded says it too
      radio.on('station', () => this.remember()); this.onRadio?.(radio); if (this.wanted !== null) radio.power(this.wanted);
    } catch (e) { this.radio = null; console.warn('No radio', e); }
  }
  attach(game: GameController): void {
    this.detach(); this.game = game; const { engine } = this; engine?.attach(game.world); let last: StoryFrame | null = null;
    this.off = [
      // The controller also emits a caption for the cabAction that already opened the tug valve.
      game.on('sound', (e) => { if (/on-the-cab-radio$/.test(e.name)) this.song(e.on !== false, e.name.includes('loud')); else if (e.name !== 'ships-horn') engine?.cues.story(e.name, e.on); }), game.on('receipt', (r) => { this.song(false); if (r.fare + r.tip > 0) engine?.cues.paid('card'); this.radio?.alights(); }), game.on('aboard', (e) => { if (!e.story) this.radio?.boards(KINDS[this.riders++ % KINDS.length]); }), game.on('phase', (e) => { if (e.phase !== 'driving') this.song(false); }), game.on('saved', () => this.remember()),
      game.view.subscribe((v) => { if (v.story !== last) { last = v.story; engine?.voices.follow(v.story, { clean: this.clean, done: (id) => game.lineDone(id) }); } }),
    ];
    if (this.radio) this.off.push(this.radio.attach(game.world));
  }
  detach(): void { for (const f of this.off) f(); this.off = []; }
  /** A ride wants a love song on. The set finds the station that has nothing else, and goes back afterwards to whatever the player had. */
  private song(on: boolean, loud = false): void {
    const { radio } = this; if (!radio) return;
    if (on) { this.before ??= { ...radio.state }; if (radio.state.station !== 'smallhours') radio.tune('smallhours'); radio.power(true); radio.setVolume(loud ? 0.95 : 0.6); return; }
    const { before } = this; this.before = null; if (!before) return;
    radio.setVolume(before.volume); if (!before.on) radio.power(false); else if (radio.state.station === 'smallhours') radio.tune(before.station);
  }
  private before: Pick<ReturnType<Radio['save']>, 'on' | 'station' | 'volume'> | null = null;
  private remembered(): ReturnType<Radio['save']> | undefined { try { return JSON.parse(this.o.storage?.get(SAVE) ?? 'null') ?? undefined; } catch { return undefined; } }
  private remember(): void { if (this.radio) try { this.o.storage?.set(SAVE, JSON.stringify(this.radio.save())); } catch { /* No room: then it is on the first station next time. */ } }

  /** Once a picture, after the camera has moved. */
  frame(dt: number, world: SimWorld, mode: CameraMode, pose: CameraPose, game: GameController): void {
    const { engine } = this; if (!engine) return; this.time += dt; const v = game.view.state;
    engine.update(dt, world, { camera: mode === 'driver' ? 'seat' : mode, x: pose.x, y: pose.y, z: pose.z, heading: pose.heading, time: this.time, room: v.phase === 'hut' && v.corner !== 'year' ? v.corner : null }); engine.cues.meter(v.fare?.seated ? v.fare.meter : null);
    this.radio?.update(world, { speaking: engine.voices.talking || (!!v.story?.line && v.story.line.speaker !== 'you'), busy: !!v.story, flags: game.inside.life.flags }); engine.desk.listening = this.radio?.player.speaking ?? false;
    if (this.radio && !this.paused) this.gate?.update(this.radio, this.clean ? this.bank?.gaps : undefined);
  }
  /** How somebody's mouth is moving, if there is a recording to move it. */
  mouth(who: CharacterId): Pick<Performance, 'level' | 'elapsed' | 'cues'> | null { return this.engine?.voices.mouth(who) ?? null; }
  /** Seconds a recorded line lasts. */
  seconds(id: string, cleanId = `${id}-clean`): number | undefined {
    // The session passes the original id. The story compiler appends "-clean" for the alternate take.
    return (this.clean ? this.bank?.seconds(cleanId) : null) ?? this.bank?.seconds(id) ?? undefined;
  }
  /** Another station, or the set on and off. */
  tune(to: 'next' | 'previous' | 'power'): void { const r = this.radio; if (!r) return; if (to === 'power') r.power(); else if (!r.state.on) r.power(true); else r.tune(to); }
  /** Whoever is talking in the cab stops: their line has been read and skipped. */ hush(): void { this.engine?.voices.cut(); }
  noise(kind: string): void { this.engine?.cues.ui(kind); }
  /** The radio on or off, as a cruise asks for it. Remembered until there is one. */
  playing(on: boolean): void { this.wanted = on; this.radio?.power(on); }
  apply(s: Settings & { quiet?: boolean }): void {
    const was = this.settings; this.settings = s;
    if (this.clean !== !s.swearing) {
      this.clean = !s.swearing;
      this.engine?.voices.language(this.clean);
      // Discard any radio takes already cued in the other language setting.
      if (!this.paused && this.radio) { this.radio.hold(true); this.radio.hold(false); }
    }
    this.engine?.apply({ ...s, quiet: s.quiet ?? new URLSearchParams(location.search).get('quiet') === '1' });
    if (was && this.paused) { const k = SLIDERS.find((q) => s[q] !== was[q]); if (k) this.engine?.preview?.(k); }
  }
  pause(on: boolean): void { this.paused = on; this.engine?.pause(on); this.radio?.hold(on); }
  /** Browsers only let sound begin inside a touch, a click or a key. */ wake(): void { this.make(); void this.engine?.start(); }
  get running(): boolean { return this.engine?.running ?? false; }
  private over = false;
  dispose(): void { this.over = true; this.remember(); this.detach(); this.radio?.dispose(); this.gate?.input.disconnect(); this.engine?.dispose(); this.engine = null; }
}
