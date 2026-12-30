/**
 * The sound of the whole game. It reads the sim and makes the noise; it never changes anything.
 *
 *   const audio = createAudio();                        // at start-up, before any touch
 *   audio.attach(sim);                                  // for each new world
 *   audio.update(dt, sim, { camera: 'chase', x, y, z, heading, time });   // every frame, after the camera has moved
 *
 * It starts by itself on the first touch, click or key. Then, for the things the sim does not know about:
 *
 *   audio.apply(settings);                              // the volume sliders; `quiet: true` is the late-night option
 *   audio.voices.bank = await openVoices('audio/voice/');  audio.voices.follow(view.story);   // or audio.voices.say(line)
 *   audio.voices.mouth('crystal')                       // { level, elapsed, cues } for her face, or null
 *   audio.cues.story(e.name, e.on);  audio.cues.ui(kind);  audio.cues.meter(pence);  audio.cues.paid('card');
 *   createRadio({ ctx: audio.ctx, out: audio.desk.radio })
 *   audio.pause(true)
 */
import type { SimWorld } from '../contracts';
import { loadAround, type Around } from './around';
import { SFX } from './bank';
import { Bells } from './bells';
import { CabSound } from './cab';
import { CitySound } from './city';
import { Cues } from './cues';
import { Desk, type Levels } from './mix';
import { Rig, clamp, ease, type Playing } from './rig';
import { River, byTheFleet } from './river';
import { readCabKit } from '../contracts';
import { RoomSound, type RoomName } from './room';
import { Space } from './space';
import { TrafficSound, type Ears } from './traffic';
import { Voices } from './voice';
import { WeatherSound } from './weather';

/** Sounds of the cab that need not be there from the start: other ground under the wheels, which fades in when they are on it, tyres that slide, and the tug's horn. */
const SELDOM = /^(tyre\/(snow|leaves|loose|soft|setts|wet)|skid|horn\/tug)/;
const namesOf = (group: string, which: (name: string) => boolean): string[] => Object.keys(SFX).filter((n) => SFX[n].g === group && which(n));

export { SFX, takesOf, type SfxName } from './bank';
export { cueFor } from './cues';
export { LEVELS, type Levels } from './mix';
export { blinkOn, wipeRate } from './sync';
export { openVoices, type Mouth, type SayOptions, type Treatment, type VoiceBank } from './voice';

/** The four cameras. `seat` is the driver's: the only one with the windows shut round your ears. */
export type Camera = 'chase' | 'bonnet' | 'seat' | 'cinematic';
export interface AudioView { camera: Camera; /** Where the camera is and which way it looks. */ x: number; y: number; z: number; heading: number; /** The animation clock the lamps blink by, `FrameInput.time`. */ time: number; /** Out of the cab: in the hut, or at the arch. */ room?: RoomName | null }
export interface AudioOptions {
  /** Give it one to render offline. Otherwise it makes its own. */ ctx?: BaseAudioContext; /** Folder the effects are in, ending in a slash. */ base?: string; /** Phones: fewer things at once, less memory. Guessed when left out. */ small?: boolean;
  /** For repeatable renders. */ random?: () => number; /** Page events that may start the sound. Off for offline renders. */ listen?: boolean;
}
/** How much the ears are inside the cab, by camera. Outside, you still hear a little of the inside: it is your cab. */
const INSIDE: Record<Camera, number> = { chase: 0.1, bonnet: 0.22, seat: 1, cinematic: 0 };

/** What each slider lets you hear: a sound, how loud, and how much of it. */
const TRIAL = { voices: ['story/hum-tune', -19, 1.8], engine: ['door/shut', -21, 0.9], city: ['crowd/few', -22, 2], radio: ['club/afro', -21, 2] } as const;

export class GameAudio {
  readonly ctx: BaseAudioContext; readonly rig: Rig; readonly desk: Desk; readonly voices: Voices; readonly cues: Cues; /** What the place sounds like just now. */ space: Space | null = null;
  readonly cab: CabSound; readonly weather: WeatherSound; readonly traffic: TrafficSound; readonly city: CitySound; readonly bells: Bells; readonly room: RoomSound; readonly river: River;
  /** Playing on a phone: fewer things at once, and less kept in memory. */ readonly small: boolean;
  private sim: SimWorld | null = null; private around: Around | null = null; private inside = 0.1; private readonly ears: Ears = { x: 0, y: 0, z: 0, heading: 0, vx: 0, vz: 0, inside: 0.1 }; private held = false; private started = false; private readonly off: (() => void)[] = []; private lastTick = -1; private stale = 0; private woken = 0;

  constructor(o: AudioOptions = {}) {
    const phone = typeof navigator !== 'undefined' && (/iPhone|iPad|Android|Mobile/.test(navigator.userAgent) || (navigator.maxTouchPoints > 2 && /Mac/.test(navigator.userAgent))), small = (this.small = o.small ?? phone), Ctx = globalThis.AudioContext ?? (globalThis as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = o.ctx ?? new Ctx({ latencyHint: 'interactive' }); this.rig = new Rig(this.ctx, o.base ?? 'audio/sfx/', (small ? 70 : 120) * 1e6, o.random, small ? 26 : 44); this.desk = new Desk(this.ctx, small);
    // Otherwise long stereo rain, wind and traffic can fill all 70 MB with pinned loops.
    if (small) this.rig.bank.longRate = 24000;
    this.cab = new CabSound(this.rig, this.desk); this.weather = new WeatherSound(this.rig, this.desk); this.traffic = new TrafficSound(this.rig, this.desk, () => this.space, small ? 5 : 10); this.city = new CitySound(this.rig, this.desk, () => this.space, this.traffic, small); this.bells = new Bells(this.rig, this.desk); this.river = new River(this.rig, this.desk); this.room = new RoomSound(this.rig, this.desk, this.city.chance);
    this.voices = new Voices(this.rig, this.desk, (x, z) => this.traffic.place(x, z, this.ears)); this.cues = new Cues(this.rig, this.desk, () => this.voices.phone, (name) => this.voices.noise(name)); if (o.listen ?? !o.ctx) this.listen();
  }

  /** What you need before you can drive: under 2 MB. The rest arrives when it is first wanted. */
  async preload(): Promise<void> { void this.look(); await this.rig.bank.load(...namesOf('cab', (n) => !SELDOM.test(n)), '@bed', 'traffic/tyres', 'traffic/petrol', 'traffic/diesel', 'traffic/electric', 'traffic/bus', 'traffic/bus-idle', 'horn/car', '@ui'); }
  /** Then, while they drive: small things that would come too late if they were only fetched when they happen. */
  async preloadRest(): Promise<void> { for (const g of [['@door'], ['@meter'], ['@wiper'], ['@crash'], namesOf('cab', (n) => /^(skid|horn)/.test(n)), /* what goes round and round fades in when it is there */ namesOf('traffic', (n) => !SFX[n].l), ['@horns'], ['@ben']]) await this.rig.bank.load(...g); }

  /** The pubs, the arches and the plane trees. Without them the famous places will do. */
  look(): Promise<void> { return loadAround().then((a) => { this.around = this.city.around = a; if (this.space) this.space.around = a; }, () => { /* Offline, perhaps. */ }); }

  attach(sim: SimWorld): void { if (sim === this.sim) return; this.detach(); this.sim = sim; this.space = new Space(sim.map); this.space.around = this.around; void this.look(); this.lastTick = -1; this.bells.reset(); this.river.attach(sim, () => this.cues.story('bridge-bell')); this.cab.attach(sim); this.weather.attach(sim); this.traffic.attach(sim); this.city.attach(); this.desk.settle(); if (this.running) this.desk.dim(this.held ? 0 : 1, 0.6); }
  detach(): void { if (!this.sim) return; this.river.detach(); this.cab.detach(); this.weather.detach(); this.traffic.detach(); this.cues.clear(); this.voices.cut(); this.sim = null; this.space = null; }

  /** Once a frame. `dt` is real seconds. */
  update(dt: number, sim: SimWorld, view: AudioView): void {
    if (sim !== this.sim) this.attach(sim); if (!this.running && !this.isOffline) return; dt = clamp(dt, 0.0005, 0.1); const { ears, desk } = this, c = sim.cab, space = this.space!;
    // A world that has stopped ticking is a paused game, whether or not anybody told us.
    if (sim.tick === this.lastTick) this.stale += dt; else { this.stale = 0; this.lastTick = sim.tick; }
    const room = view.room ?? null;
    // The game clock stands still in the shelter and at the arch, but those rooms have sound too.
    if (room) this.stale = 0;
    this.settle();
    this.inside = ease(this.inside, room ? 0.9 : INSIDE[view.camera], dt, 0.09); ears.inside = this.inside;
    // Ears sit between the camera and the cab: far enough back to hear it as a thing, near enough to be in the street with it.
    const k = view.camera === 'cinematic' ? 0 : view.camera === 'chase' ? 0.45 : 1; ears.x = view.x + (c.x - view.x) * k; ears.y = view.y + (c.y + 1.3 - view.y) * k; ears.z = view.z + (c.z - view.z) * k; ears.heading = view.heading; ears.vx = view.camera === 'cinematic' ? 0 : c.vx; ears.vz = view.camera === 'cinematic' ? 0 : c.vz;
    const place = space.update(dt, c.x, c.y, c.z, c.heading), kit = readCabKit(c), tunnel = !!kit?.darkTunnel, fleet = byTheFleet(sim);
    if (tunnel) place.roof = 1;
    this.voices.update(dt); this.weather.update(dt, sim, place, this.inside, room !== null || tunnel); const soft = this.weather.hush;
    // The normal New Year fireworks, foghorns and crowds must wait for the clock too.
    const quiet = tunnel || fleet || sim.streets?.stoppedAt !== undefined;
    this.city.chance.hushed = quiet; desk.indoors(room !== null);
    desk.update(dt, this.inside, this.voices.need, soft, quiet || !!kit?.jumping);
    this.river.update(dt, sim, fleet); desk.echo.update(place, soft, this.ctx.currentTime); desk.walls.update(place, soft, this.ctx.currentTime);
    this.cab.update(dt, sim, place, view.time, room !== null, quiet); this.room.update(dt, sim, room); this.traffic.update(dt, sim, ears, soft); this.city.update(dt, sim, ears, soft); this.bells.update(sim, ears, soft); if (!this.held) this.cues.update(dt, (n) => !!SFX[n]?.l && !n.startsWith('horn/'));
  }
  private dozing = false; private settle(): void { const asleep = this.held || this.stale > 0.4; if (asleep === this.dozing) return; this.dozing = asleep; this.desk.dim(asleep ? 0 : 1, asleep ? 0.25 : 0.5); }
  private get isOffline(): boolean { return typeof OfflineAudioContext !== 'undefined' && this.ctx instanceof OfflineAudioContext; }

  /** The sliders. Takes the game's settings as they are (`engine` is the cab, `city` is London and its weather) or this module's own names. */
  apply(s: Partial<Levels> & { engine?: number }): void { this.desk.set({ ...(s.master !== undefined && { master: s.master }), ...(s.voices !== undefined && { voices: s.voices }), ...((s.cab ?? s.engine) !== undefined && { cab: s.cab ?? s.engine }), ...(s.city !== undefined && { city: s.city, weather: s.weather ?? s.city }), ...(s.weather !== undefined && { weather: s.weather }), ...(s.radio !== undefined && { radio: s.radio }), ...(s.ui !== undefined && { ui: s.ui }), ...(s.mono !== undefined && { mono: s.mono }), ...(s.quiet !== undefined && { quiet: s.quiet }) }); }
  /**
   * The street, the cab and the radio are silent while a menu is open, and so would the sliders be. This gives you a moment of what one of them turns, at its new level.
   */
  preview(what: 'voices' | 'engine' | 'city' | 'radio'): void {
    const { rig, desk, trying } = this, [name, level, length] = TRIAL[what], now = rig.now; desk.trial.gain.setTargetAtTime(desk.turned(what === 'engine' ? 'cab' : what), now, 0.03);
    if (trying.what === what && now < trying.until - 0.3) return; trying.shot?.stop(0.1); trying.what = what;
    void rig.bank.load(name).then(() => { if (trying.what !== what) return; trying.shot = rig.shot(name, { level, to: desk.trial, length, fade: 0.25 }); trying.until = rig.now + (trying.shot?.length ?? 0); });
  }
  private readonly trying: { what: string; until: number; shot: Playing | null } = { what: '', until: 0, shot: null };
  /** The game stands still. The street fades, people stop in the middle of a word and carry on from there afterwards. The interface can still be heard. */
  pause(on: boolean): void { this.held = on; this.voices.freeze(on); this.desk.hold(on); this.settle(); }

  // --- Starting. Browsers only let sound begin inside a touch, a click or a key, and phones take it away again for calls and other apps.
  get running(): boolean { return this.ctx.state === 'running'; }
  /** Call from inside a tap if you have your own button. It is also called for you on the first touch anywhere. */
  async start(): Promise<boolean> {
    const c = this.ctx as AudioContext; if (typeof c.resume !== 'function' || this.isOffline) return true;
    if (!this.started) { this.started = true; try { const s = (navigator as unknown as { audioSession?: { type: string } }).audioSession; if (s) s.type = 'playback'; } catch { /* Not here. */ } const b = c.createBuffer(1, 1, c.sampleRate), s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0); this.desk.dim(0, 0.001); }
    try { await c.resume(); } catch { return false; } if (this.running && !this.woken++) this.desk.dim(1, 1.2); return this.running;
  }
  private listen(): void {
    /** We put it to sleep ourselves. Where sound may begin without a touch, nobody ever called `start`, and it still has to wake up. */ let asleep = false;
    const wake = (): void => { if (!this.running && !document.hidden) void this.start(); }, hush = (): void => { const c = this.ctx as AudioContext; if (document.hidden) { if (this.running) { asleep = true; void c.suspend(); } } else if (this.started || asleep) { asleep = false; void c.resume().catch(() => {}); } };
    // `keyup` too: a menu keeps the key that closes it to itself, but not its release.
    for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'keyup', 'click'] as const) { addEventListener(e, wake, { capture: true, passive: true }); this.off.push(() => removeEventListener(e, wake, { capture: true })); } document.addEventListener('visibilitychange', hush); addEventListener('pageshow', hush); this.off.push(() => { document.removeEventListener('visibilitychange', hush); removeEventListener('pageshow', hush); });
  }

  stats(): { running: boolean; sounds: number; loaded: number; megabytes: number; latencyMs: number } { const c = this.ctx as AudioContext; return { running: this.running, sounds: this.rig.shots, ...this.rig.bank.stats(), latencyMs: Math.round(((c.baseLatency || 0) + (c.outputLatency || 0)) * 1000) }; }
  dispose(): void { this.detach(); for (const f of this.off) f(); for (const p of [this.cab, this.weather, this.traffic, this.city, this.bells, this.room, this.river]) p.dispose(); const c = this.ctx as AudioContext; if (typeof c.close === 'function') void c.close().catch(() => {}); }
}
export const createAudio = (o?: AudioOptions): GameAudio => new GameAudio(o);
