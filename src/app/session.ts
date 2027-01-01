/**
 * The game, put together: one world, its rules, its picture, its sound and a pair of hands. `frame` is called once per picture and does everything
 * in order: listen to the hands, move the world on by whole ticks, point the camera, tell the interface, draw.
 */
import { readCabKit, NO_INPUT, TILE, type CabInput, type MapManifest, type SimMap, type SimWorld } from '../contracts';
import { seatedPassengers } from '../view/people/seats';
import { GameController, START, TICK, atOpening, page, standAt } from '../game';
import { GRID, LIVELY, pieceNamed, type MapSource } from '../map';
import { createPeople } from '../sim/people';
import { createStepper, type Stepper } from '../sim/stepper';
import { createTraffic } from '../sim/traffic';
import { createSimWorld } from '../sim/world';
import type { Library } from '../story';
import { speakingTime } from '../story/format';
import type { Settings, Ui, UiActions } from '../ui';
import { connect, connectRadio, gameActions, SAVE_WORDS, type Link } from '../ui/connect';
import { photoPose } from '../ui/photo/pose';
import { calm } from '../ui/settings';
import type { PhotoSet, TimeCard } from '../ui/state';
import { createInput, type Input, type InputFrame } from '../ui/input';
import { lookFor } from '../view/people';
import { nextBodies } from '../view/people/cast';
import type { Direction } from '../view/cabin';
import type { CameraMode } from '../view/camera';
import type { Quality } from '../view/contracts';
import { fineCanvas } from '../view/core';
import { Bot, type BotOptions } from './bot';
import { FrameClock } from './clock';
import { heldKeys } from './hands';
import { lips } from './lips';
import { markersFor } from './markers';
import { Overture } from './overture';
import { COARSE, Governor, grain, type Favour, type Settings as Load } from './quality';
import type { Sound } from './sound';
import { Stage, type Crew, type Extras, type Moment } from './stage';
import { WHERE, type Keeper } from './storage';
import { Frontage } from './title';

export interface SessionOptions {
  canvas: HTMLCanvasElement; ui: Ui; curtain: HTMLElement; map: SimMap; manifest: MapManifest; files: MapSource; library: Library; storage: Keeper; sound: Sound; quality: Quality; /** Who has been made ready while the map was on its way. */ crew?: Crew | null; /** What is held down, whoever heard it go down. */ keys?: { down(): string[] };
  /** The player chose the level, so leave it alone. */ fixed: boolean; /** What the settings said when the level was chosen. */ asked: Settings['quality']; /** The level this machine looked good for. */ hoped?: Quality; /** What this machine is given while the player has not said whether sharpness or frames go first. */ suits?: Favour; /** Its chip was timed and is `QUICK`. */ quick?: boolean; /** Saves and opens the page anew, where the picture cannot be made again without it. */ reload(): void; /** Fetches the rest of the map. Resolves when all of it is here. */ more?(): Promise<void>; /** Why what we wait for does not come, in the words for the player: null as long as it does. `map`: squares of the map are among it. */ why?(map: boolean): string | null; /** Where the cab will stand on the front page, as far as anybody knows. */ at?: { x: number; z: number; heading: number }; seed: number; crowd: number; bot: BotOptions; hud: boolean; /** Called when the level had to change, so that the next visit starts there. */ onLevel(q: Quality): void;
}
/** Going further than this between two pictures is not driving: somebody was moved. */
const JUMP = 45;
/** Metres round the cab in which the ground has to be here before the world moves. */
const HOLD = 640;
/** Seconds the card with the time stays up at least, and after how many milliseconds of plain black one is put up where there is none, or says why it takes so long. */
const CARD = 2.4, BLACK = 450;
/** Seconds of crawling, the lowest level included, after which the player is told, and what is said: on the lowest level, and on a finer one that they have chosen themselves. */
const STRUGGLE = 18, STRUGGLING = { busy: 'Everything moves slowly because this device is struggling to draw the city. Closing other tabs or plugging in the charger may help.', fine: 'Everything moves slowly because this device is struggling to draw the city. Set Quality to Low in the settings.' };
/** Pictures a second while the game stands still: the last one is still on the screen. */
const RESTING = 10;
const PARKED: CabInput = { ...NO_INPUT, brake: 1, handbrake: true }, VIEWS: readonly Settings['view'][] = ['chase', 'bonnet', 'seat', 'cinematic'];

export class Session {
  readonly world: SimWorld; readonly game: GameController; readonly bot: Bot; readonly governor: Governor; readonly clock = new FrameClock(); stage: Stage;
  private readonly stepper: Stepper; private readonly link: Link; private input: Input; private readonly frontage: Frontage; private keys = ''; private readonly off: (() => void)[] = [];
  /** The streets around the cab are still being built, and the curtain is down. */ private arriving = 0; private last = { x: 0, z: 0 }; private rested = 0; private drawn = 0; private line: { id: string; from: number; cues: ReturnType<typeof lips> } | null = null; private time = 0; private waiting: ((b: Blob | null) => void)[] = []; private told = false; /** The card with the time that is up, and for how many seconds. */ private card: TimeCard | null = null; private carded = 0; /** Streets are being made ready for the next booking. */ private ahead = false; private view: CameraMode = 'chase'; /** Where the camera has been put for a photograph. */ private photo: PhotoSet | null = null;
  /** The clock is too rough to say what a picture costs. */ private readonly coarse = grain() > COARSE; /** What pictures have cost lately, for the test hooks. */ readonly costs: { gap: number; sim: number; cpu: number; gpu: number | null }[] = [];

  constructor(private readonly o: SessionOptions) {
    const { ui, map, library, storage } = o;
    // The streets stay empty until the cab is where it will be seen: filling others first took half a second, and the ground there.
    this.world = createSimWorld({ map, seed: o.seed, traffic: createTraffic, people: createPeople, ...(o.at ? { cab: o.at, density: { traffic: 0, people: 0 } } : { density: { traffic: o.crowd, people: o.crowd } }) });
    this.game = new GameController({ world: this.world, library, storage, seed: o.seed, url: location.href.split(/[?#]/)[0], today: () => new Date().toLocaleDateString('sv'), duration: (l) => o.sound.seconds(l.id) });
    Object.assign(this.world.density, { traffic: o.crowd, people: o.crowd }); this.game.rehearse(); this.bot = new Bot(this.game, o.bot); if (o.suits === 'sharp') fineCanvas(); this.stage = this.build(o.quality, o.crew); this.frontage = new Frontage(map, () => world.vehicles);
    this.wished = o.asked; this.built = this.aim = o.quality; this.governor = new Governor(o.quality, () => this.clock.period * 1000, o.fixed, o.hoped, o.quick, this.favour(ui.state.settings.peek())); this.stage.fit(this.governor.now.scale);
    // The stepper moves whatever it is given. On the front page only the street is alive; in a game the rules are too.
    const { world, game } = this; this.stepper = createStepper(Object.create(world, { step: { value: (i: CabInput) => (game.view.state.phase === 'title' ? world.step(i) : game.tick(i)) } }) as SimWorld);
    this.input = this.hands(ui.state.settings.peek()); this.link = connect(ui, game, library); ui.setMap(map); o.sound.onRadio = (r) => void this.off.push(connectRadio(ui, r)); o.sound.attach(game);
    let ending = false;
    this.off.push(game.on('credits', () => { ending = true; ui.open('credits'); }),
      ui.state.sheets.subscribe((s) => {
        if (ending && !s.includes('credits')) { ending = false; this.begin(() => game.afterCredits()); }
      }));
    this.off.push(game.on('saved', () => { try { storage.set(WHERE, JSON.stringify([Math.round(world.cab.x), Math.round(world.cab.z), Number(world.weather.rain > 0.12)])); } catch { /* No room. */ } }), game.on('trouble', (t) => console.warn('Script put aside:', t.what)), world.on('collision', (e) => { this.stage.rig.jolt(e.impulse); if (e.impulse > 4000) this.input.rumble(Math.min(1, e.impulse / 40000), 0.25); }), ui.state.sheets.subscribe((s) => { if (s.includes('map')) game.did('map'); o.sound.pause(s.length > 0); }));
    // Everybody who might get in is fetched while they are still an arm in the distance.
    const known = new Set<string>(); this.off.push(game.view.subscribe((v) => { for (const id of [...(v.fare?.people ?? []), ...v.hails.slice(0, 4).map((h) => h.character)]) if (id && !known.has(id)) { known.add(id); this.guests.add(`models/people/${lookFor(id).body}.glb`); void fetch(`${import.meta.env.BASE_URL}models/people/${lookFor(id).body}.glb`).then((r) => r.arrayBuffer()).catch(() => known.delete(id)); } }));
    this.apply(ui.state.settings.peek()); this.last = { x: world.cab.x, z: world.cab.z };
  }

  private build(quality: Quality, crew: Crew | null = null): Stage { const { canvas, map, manifest, files } = this.o; return new Stage({ canvas, map, manifest, files, quality, crew }); }
  /** What has to arrive before anybody can drive. The rest of it follows by itself. */
  load(shapes?: Parameters<Stage['load']>[0]): ReturnType<Stage['load']> & { streets: Promise<void> } { return { ...this.stage.load(shapes), streets: this.stage.arrive(this.world.cab) }; }
  /** Files of those who might get in. */ private readonly guests = new Set<string>();
  /** Who goes first of everything that is still to be fetched: whoever is about to get in, the streets in front of us, and the far end of town last. */
  soon(path: string): number {
    const tile = /^map\/tiles\/(-?\d+)_(-?\d+)/.exec(path); if (tile) { const { x, z, vx, vz } = this.world.cab, d = Math.hypot((+tile[1] + 0.5) * TILE - x - vx * 6, (+tile[2] + 0.5) * TILE - z - vz * 6); return d < 640 ? 1 + d / 1000 : 4 + d / 1000; }
    // The ground under the wheels before anything else, and the rest of town before the photographs: somebody may ask to be taken there.
    const square = /^map\/sim\/(\d+_\d+)/.exec(path); if (square) { const [x0, z0, ni, , size] = GRID, k = pieceNamed(square[1]), { x, z } = this.world.cab; return this.hurry || Math.hypot(x0 + (k % ni + 0.5) * size - x, z0 + (Math.floor(k / ni) + 0.5) * size - z) < 1800 ? 0.05 : 0.75; }
    const title = this.game.view.state.phase === 'title', people = /^models\/people\/(.+?)(\.glb)?$/.exec(path)?.[1];
    if (/^models\/people\/seats(\.glb|\.webp|\/driver\.glb)$/.test(path)) return 0.04; // the driver, and what he is painted with: an empty cab stands in the middle of the front page until then
    if (people !== undefined) return this.guests.has(path) && !title ? 0 : (nextBodies as readonly string[]).includes(people) ? 0.45 : title ? 1.15 /* nobody gets in yet, and the street is looked at */ : 0.9;
    if (path.startsWith('models/vehicles/')) return /cabin/.test(path) ? 1.2 : /-0\.glb$/.test(path) ? 0.35 /* one is close to us now */ : 0.5;
    if (path.startsWith('textures/city/')) return /\/(2048\/|print-)/.test(path) ? 2.5 : path.includes('/1024/') ? 1.1 : path.includes('/512/') ? 0.4 : path.endsWith('macro.webp') ? 0.42 /* the grain of every road and wall, until here from a small copy */ : 0.95;
    if (path.startsWith('audio/')) return path.startsWith('audio/voice') ? 0.5 : path.startsWith('audio/sfx') ? (this.o.sound.begun ? 2 : title ? 0.98 : 0.3 /* the engine, the tyres and the street */) : 3;
    return path === 'map/distance.blt' ? 0.9 : /^map\/(plain|beyond)\//.test(path) ? 1.3 : path.startsWith('models/landmarks/') ? (title && path.endsWith('-near.glb') ? 0.1 /* they are in the picture that is being looked at */ : 1) /* a street waits for them */ : /^textures\/(floor|skins)\//.test(path) ? 0.8 /* photographs of the road and the houses are only asked for when they are close */ : 3;
  }
  /** Everybody who is about takes their place, before there is a street to see them in. */
  rehearse(): void { const { world, stage } = this; stage.rehearse({ world, cab: world.cab, alpha: 1, dt: 0, look: this.input.poll(0, world.cab).look, pose: this.game.view.state.phase === 'title' ? this.frontage.pose(world.cab, 0) : null }); }
  /** Everything that can wait until the wheels are turning. */
  async rest(): Promise<void> { this.o.more?.().catch((e) => console.warn('Parts of the map are missing', e)); void this.stage.ahead(); await this.o.sound.loadRest(this.o.seed); this.o.sound.attach(this.game); }
  /** A new picture from scratch, after the graphics chip forgot the old one or when a different level needs different streets. */
  async restage(quality = this.stage.quality, renew = false): Promise<void> {
    const old = this.stage, black = this.black(); this.arriving++; this.curtain(); this.renewing = renew; try { old.dispose(); } catch (e) { console.warn('Something of the old picture stays', e); }
    if (renew) try { await this.renew(); } catch (e) { console.warn('The picture will not change without the page', e); this.o.reload(); return; } finally { this.renewing = false; }
    this.built = quality; this.stage = this.build(quality); this.stage.fit(this.governor.now.scale); this.stage.setMode(this.view); this.apply(this.o.ui.state.settings.peek()); const l = this.stage.load(); try { await Promise.all([l.cab, l.people, this.stage.arrive(this.world.cab)]); this.rehearse(); this.stage.cut(this.world.cab); await this.stage.warmUp(this.world.weather); } finally { black(); this.arriving--; if (!this.arriving) this.o.ui.state.timeCard.value = null; this.curtain(); this.clock.reset(); this.governor.pardon(); } void this.stage.ahead();
  }

  /** Gives everything back that is on the graphics chip and starts it afresh, so that nothing of the old picture is left lying there. */
  private async renew(): Promise<void> {
    const { canvas } = this.o, off = (canvas.getContext('webgl2') as WebGL2RenderingContext | null)?.getExtension('WEBGL_lose_context'); if (!off) throw new Error('No way to let go of the chip');
    const heard = (what: string): Promise<void> => new Promise((go, no) => { const t = setTimeout(() => no(new Error(`No ${what}`)), 5000); canvas.addEventListener(what, () => { clearTimeout(t); go(); }, { once: true }); });
    const lost = heard('webglcontextlost'); off.loseContext(); await lost; await new Promise((go) => setTimeout(go, 0)); const back = heard('webglcontextrestored'); off.restoreContext(); await back;
  }
  /** Another level from the settings shows at once as far as it can; its textures, its lettering and the photographs on its walls need the city built again, behind the curtain and the form. Whoever tries all of them gets the last. */
  private rebuild(): void {
    this.choosing ??= (async () => { do { do await new Promise((go) => setTimeout(go, 500)); while (!this.drawn); /* not while the first street is still going up */ if (this.aim !== this.built) await this.restage(this.aim, true); } while (this.aim !== this.built); this.rested = 1; })().catch((e) => { console.error(e); this.o.reload(); }).finally(() => { this.choosing = null; });
  }

  // ---- What the player can do

  /** The interface's buttons. Everything the game answers itself is in `src/ui/connect.ts`. */
  get actions(): UiActions {
    const { game, link } = this, own = gameActions(game), after = <A extends unknown[]>(f: (...a: A) => void) => (...a: A): void => { f(...a); link.refresh(); };
    return {
      ...own, start: (what) => { this.o.sound.wake(); if (what.kind === 'cruise') this.o.sound.playing(what.set.radio); this.begin(() => own.start(what), what.kind === 'new' || (what.kind === 'story' && !this.game.view.state.canResume) ? START : this.game.view.state.canResume && (what.kind === 'story' || (what.kind === 'save' && what.slot === 'auto')) ? this.world.cab /* where the front page has put it */ : what.kind === 'cruise' ? this.cruiseFrom(what.set.place) : null); }, startShift: (month, half) => this.begin(() => own.startShift(month, half), null), /* These two may put the cab down anywhere in town. */ skip: () => this.anywhere(() => own.skip?.()), tearReceipt: (stay) => (stay ? own.tearReceipt(stay) : this.anywhere(() => own.tearReceipt(stay))), anotherYear: () => this.begin(() => own.anotherYear?.(), null),
      quit: after(() => { own.quit(); if (game.view.state.phase === 'title') { game.rehearse(); this.stage.cut(this.world.cab); void this.arrive(); } }), erase: after(own.erase), save: after(own.save), importSave: (text) => { const ok = own.importSave?.(text) ?? false; link.refresh(); return ok; },
      settings: (s) => this.apply(s), hurry: () => { if (game.view.state.story?.line) this.o.sound.hush(); own.hurry?.(); }, noise: (kind) => this.o.sound.noise(kind), tune: (to) => this.o.sound.tune(to), heat: () => { if (game.view.state.phase === 'driving') this.pressed.heat = true; }, photo: (set) => { this.photo = set; this.rested = 1; }, snap: () => new Promise((done) => { this.waiting.push(done); this.rested = 1; }),
    };
  }
  private cruiseFrom(id: string): { x: number; z: number } | null { const { map } = this.world, p = map.places.find((q) => q.id === id); return p ? standAt(map, p) : null; }
  /** Starts a drive: the curtain comes down on where we were and goes up where we are. */
  begin(start: () => void, /** Where that is: null for anywhere in town. */ at: { x: number; z: number } | null = this.world.cab): void {
    // Within the first seconds the map may still be arriving. Then the curtain waits for it.
    const { arrived } = this.o.map, r = at && Math.hypot(at.x - START.x, at.z - START.z) > JUMP ? LIVELY /* everything that moves there is put in the street at once */ : HOLD; if (arrived && !(at ? arrived.here(at.x, at.z, r) : arrived.whole)) {
      // Whoever asks for something else meanwhile gets that, and its own streets are waited for.
      const first = !this.pending, mine = (this.pending = { start }); this.hurry = true; if (first) { this.arriving++; this.curtain(); this.said = this.black(); }
      void arrived.near(at?.x ?? 0, at?.z ?? 0, at ? r : undefined).then(() => { if (this.pending !== mine) return; this.pending = null; this.said(); this.arriving--; this.curtain(); this.begin(start, at); }); return;
    }
    start(); this.feel(); const { cab } = this.world; this.overture = atOpening(cab) && this.game.view.state.phase === 'driving' && this.view === 'chase' && !this.o.ui.state.settings.peek().reducedMotion ? new Overture((x, z, y) => this.o.map.ground(x, z, y)) : null; this.stage.cut(this.world.cab); void this.arrive(); }

  /** What was pressed before the map was all here, and whether somebody waits for it. */ private pending: { start: () => void } | null = null; private hurry = false; private said = (): void => undefined;
  /** For what may take the cab to any street in town: behind the curtain until the whole map is here. Nearly always it is, and nobody waits. */
  private anywhere(go: () => void): void {
    const { arrived } = this.o.map, then = (): void => { go(); this.link.refresh(); }; if (!arrived || arrived.whole) return then(); if (this.going) return;
    this.going = true; this.hurry = true; this.arriving++; this.curtain(); const black = this.black(); void arrived.near(0, 0).then(() => { this.going = false; black(); this.arriving--; this.curtain(); then(); });
  }
  private going = false;
  /** A foot that went down before the drive began, while the menu still had the keys, need not be lifted first. */
  private feel(): void { if (this.game.view.state.phase === 'driving') this.input.hold(this.o.keys?.down() ?? []); }
  /** The camera of the first seconds, while it has the picture. */ private overture: Overture | null = null;

  apply(s: Settings): void {
    gameActions(this.game).settings(s); const mode: CameraMode = s.view === 'seat' ? 'driver' : s.view; if (mode !== this.view) { this.view = mode; this.stage.setMode(mode); this.game.did('view'); } const { shake, flashes } = calm(s); this.stage.rig.options.shake = shake; this.stage.city.calm = !flashes;
    const keys = JSON.stringify([s.keys, s.pads, s.sensitivity, s.thumbs, s.buzz]); if (keys !== this.keys) { this.input.dispose(); this.input = this.hands(s); }
    this.o.sound.apply(s);
    const more = this.governor.prefer(this.favour(s)); if (more) this.ease(more);
    if (s.quality !== this.wished) { this.wished = s.quality; const c = this.governor.choose(s.quality === 'auto' ? null : s.quality, this.o.hoped ?? this.o.quality); if (c) this.ease(c, false); this.aim = this.governor.now.level; this.rebuild(); }
  }
  private favour(s: Settings): Favour { return s.favour === 'auto' ? this.o.suits ?? 'smooth' : s.favour; }
  /** What the settings say about the picture. The level we began with came from there too. */ private wished: Settings['quality']; /** The level the textures, the lettering, the photographs and the workers are there for, and the one they ought to be there for. */ private built: Quality; private aim: Quality; private choosing: Promise<void> | null = null; /** The graphics chip is being given back, on purpose: there is nothing to draw with. */ renewing = false;
  /** Changes where the player sits, as if they had chosen it. */
  look(view: Settings['view']): void { const { settings } = this.o.ui.state; settings.value = { ...settings.peek(), view }; this.apply(settings.peek()); }
  private hands(s: Settings): Input { this.keys = JSON.stringify([s.keys, s.pads, s.sensitivity, s.thumbs, s.buzz]); return createInput({ storage: heldKeys(s), view: this.o.canvas, say: (text) => this.o.ui.slip({ kind: 'note', text }) }); }
  private press(seen: InputFrame): void {
    if (seen.pressed.has('camera') && !this.o.ui.busy) this.look(VIEWS[(VIEWS.indexOf(this.o.ui.state.settings.peek().view) + 1) % VIEWS.length]);
  }

  // ---- One picture

  /** `now` in milliseconds from the browser, or seconds to move on by when a script is in charge of time. */
  frame(now: number, by?: number): void {
    if (this.renewing) return;
    const { ui, sound } = this.o, { game, world, stage } = this, began = performance.now(), { dt, stalled, gap } = by === undefined ? this.clock.next(now) : { dt: by, stalled: false, gap: by }; if (stalled) this.governor.pardon();
    const seen = this.input.poll(dt, world.cab), title = game.view.state.phase === 'title', { arrived } = this.o.map; if (arrived && !arrived.whole && !this.arriving && !arrived.here(world.cab.x, world.cab.z, HOLD)) void this.arrive(); /* the ground ahead is not here yet */ const still = game.view.state.paused || this.arriving > 0; this.input.touchControls = !ui.busy && !this.bot.on; game.thumbs = seen.device === 'touch'; this.press(seen); if (!still) this.time += dt;
    // A level that was given up comes back while nothing moves, at a red light or in a pause: it takes the chip a moment, and on the move that would show.
    this.idle = still || Math.abs(world.cab.speed) < 0.3 ? this.idle + dt : 0; if (this.idle > 1.5 && !this.arriving) this.better();
    this.stepper.advance(still ? 0 : dt, () => this.feet(title)); if (!still) this.bot.think(dt);
    const { cab } = world, moved = Math.hypot(cab.x - this.last.x, cab.z - this.last.z); this.last = { x: cab.x, z: cab.z }; if (moved > JUMP && !this.arriving) { stage.cut(cab); void this.arrive(); }
    this.between(dt);
    const ticked = performance.now();

    // Nothing moves while the game stands still, so the picture does not have to be drawn sixty times a second.
    this.rested += dt; const draw = !still || this.photo !== null || this.rested > 1 / RESTING, moment: Moment = { world, cab: this.stepper.cab, alpha: this.stepper.alpha, dt: still ? 0 : dt, look: seen.look, pose: title ? this.frontage.pose(world.cab, dt) : this.photo ? photoPose(this.photo, this.stepper.cab, world.map, innerWidth / Math.max(1, innerHeight)) : null, over: this.overture && ((own, cab, dt) => this.overture!.pose(own, cab, dt)) };
    if (this.overture && (seen.look.x || seen.look.y || seen.look.back)) this.overture.yield(); if (this.overture?.over || this.view !== 'chase') this.overture = moment.over = null;
    if (draw) stage.aim(moment);
    const kit = readCabKit(cab);
    // Keep the meter, without a transparent hole where the mirror used to be.
    const top = document.querySelector('.bl .top.hired');
    if (top) top.classList.toggle('no-glass', !!(kit?.mirrorUp || kit?.mirrorBlocked || stage.rig.mode === 'driver'));
    const v = game.view.state;
    ui.frame(still ? 0 : dt, world, { answerIn: v.story?.timer ?? null, markers: title || !this.o.hud ? [] : markersFor(v, world.map, stage.camera, innerWidth, innerHeight) });
    if (draw) { this.rested = 0; this.drawn++; stage.draw(moment, this.extras()); if (this.waiting.length) { const all = this.waiting.splice(0); void stage.snap().then((b) => all.forEach((f) => f(b))); } }
    sound.frame(dt, world, stage.rig.mode, stage.rig.pose, game); if (!title && !this.told) this.greet();
    if (now - this.described > 1000 || now < this.described) { this.described = now; this.describe(); }
    if (still || by !== undefined) return;
    const cost = { gap: gap * 1000, sim: ticked - began, cpu: performance.now() - began - stage.gpu.waited, gpu: stage.gpu.ms }; this.costs.push(cost); if (this.costs.length > 1200) this.costs.splice(0, 600); const change = this.governor.add(this.coarse ? { ...cost, cpu: 0, gpu: null } : cost); if (change) this.ease(change); stage.gpu.asked = this.governor.asking; if (!title && !this.warned && this.governor.crawling > STRUGGLE) this.warn();
  }
  /** Says once a second what is being drawn, for the settings. While the game stands still that is what it was on the road. */
  private describe(): void {
    const { level, scale } = this.governor.now, all = this.costs.slice(-120), took = all.reduce((a, c) => a + c.gap, 0), was = this.o.ui.state.picture, suits = this.o.suits ?? 'smooth', is = { level, scale, fps: all.length < 40 ? null : Math.round((all.length * 1000) / took), auto: this.wished === 'auto', strong: suits === 'sharp', suits };
    if (JSON.stringify(is) !== JSON.stringify(was.peek())) was.value = is;
  }
  private described = 0;
  private pressed: Partial<CabInput> = {};
  private feet(title: boolean): CabInput { if (title) return PARKED; if (this.bot.on) return this.bot.drive(); const pressed = this.pressed; this.pressed = {}; if (this.o.ui.busy) return { ...NO_INPUT, brake: 0.4 }; const i = { ...this.input.read(), ...pressed }; if (this.overture && (i.throttle || i.brake || i.steer || i.reverse || i.handbrake || i.savoy)) this.overture.yield(); return i; }
  /** What goes with the street: the meter, the mirror and the faces in it. */
  private extras(): Extras {
    const v = this.game.view.state, { fare, story } = v, people = seatedPassengers(this.game.inside.fare), direction: Record<string, Direction[string]> = {}, line = story?.line ?? null;
    if (line && line.id !== this.line?.id) this.line = { id: line.id, from: this.time, cues: lips(line.text, line.duration ?? speakingTime(line.text, line.emotion)) }; if (!line) this.line = null;
    for (const id of people) { const talking = line?.speaker === id && !story?.cut, mouth = this.o.sound.mouth(id); direction[id] = { emotion: v.moods[id] ?? 'neutral', gaze: talking ? 'driver' : undefined, ...(mouth ?? (talking && this.line ? { level: 0.8, elapsed: this.time - this.line.from, cues: this.line.cues } : { level: 0 })) }; }
    return { glass: this.o.hud ? this.o.ui.mirror() : null, people, direction, fare: fare?.free ? 'free' : fare?.seated ? fare.meter : 0 };
  }
  /** Things worth saying once, when the player is looking. */
  private greet(): void { this.told = true; if (!this.o.storage.kept) this.o.ui.slip({ kind: 'note', text: SAVE_WORDS.blocked }); }

  /** Drawing less has not helped. Then it is only fair to say so, once, with what the player can do about it. */
  private warn(): void { this.warned = true; const { quality } = this.o.ui.state.settings.peek(); this.o.ui.slip({ kind: 'note', tone: 'bad', text: STRUGGLING[quality === 'auto' || quality === 'low' ? 'busy' : 'fine'] }); }
  private warned = false;

  // ---- Getting there

  /** Something has asked for a square of the map that cannot be had at the moment (`NotHere`): the world stands still until it is here. */
  hold(k: number): void { const [x0, z0, ni, , size] = GRID; if (this.arriving) return; this.held = true; void this.arrive(this.o.map.arrived?.near(x0 + ((k % ni) + 0.5) * size, z0 + (Math.floor(k / ni) + 0.5) * size, 1)).finally(() => { this.held = false; }); } private held = false;
  /** Is it the map that we wait for? */
  private get lacking(): boolean { const { arrived } = this.o.map, { x, z } = this.world.cab; return !!arrived && !arrived.whole && (this.held || this.going || !!this.pending || !arrived.here(x, z, HOLD)); }
  /** Holds the world until the streets around the cab are built, behind the curtain. */
  private async arrive(also?: Promise<void>): Promise<void> {
    this.arriving++; this.curtain(); this.better(); const card = this.o.ui.state.timeCard, wait = (ms: number): Promise<void> => new Promise((go) => setTimeout(go, ms)), { x, z } = this.world.cab;
    const black = this.black();
    try { await Promise.all([this.stage.arrive({ x, z }), this.o.map.arrived?.near(x, z, HOLD), also, wait(card.peek() ? CARD * 1000 : 260)]); } catch (e) { console.warn('Some streets are missing', e); } finally {
      black(); this.arriving--; if (!this.arriving) { card.value = null; this.ahead = false; } this.last = { x: this.world.cab.x, z: this.world.cab.z }; this.clock.reset(); this.governor.pardon(); this.curtain(); if (!this.arriving) this.feel();
    }
  }
  /** Plain black for longer than a moment looks like a hang, whatever we are waiting for: then a card says where we will come out, and why it takes so long if something is wrong. Call what it gives back when the waiting is over. */
  private black(): () => void {
    const card = this.o.ui.state.timeCard; let own: TimeCard | null = null, looks = 0;
    const t = setInterval(() => {
      const { phase, clock } = this.game.view.state, line = this.o.why?.(this.lacking) ?? '', up = card.peek(), driving = phase === 'driving', name = driving ? this.streetHere() : ''; looks++; if (!this.arriving || (up && up === own && up.line === line)) return;
      if (up && up !== own && !(line && looks * BLACK > CARD * 1000)) return; /* somebody else's, and it has not been read yet */ if (line || (name && driving)) card.value = own = { from: clock.text, to: clock.text, line, ...(name ? { place: name } : {}) }; else if (up) card.value = own = null;
    }, BLACK);
    return () => { clearInterval(t); if (own && card.peek() === own) card.value = null; };
  }
  /** Name of the street the cab stands in. The simulation only says it once the wheels turn. */
  private streetHere(): string { const { graph } = this.world.map, { x, z } = this.world.cab, at = graph.nearestEdge(x, z, { maxDist: 40, profile: 'cab' }); return at ? graph.names[graph.edges[at.edge]!.name] ?? '' : ''; }
  /** What goes on while somebody reads: the streets of the next booking are made ready behind a receipt, and a card that only says the time goes when it has been read. */
  private between(dt: number): void {
    const { timeCard } = this.o.ui.state, card = timeCard.peek(), { reading } = this.game.view.state; if (card !== this.card) { this.card = card; this.carded = 0; } else if (card && !this.arriving && (this.carded += dt) > CARD) timeCard.value = null;
    if (reading && !this.ahead) { this.ahead = true; const to = this.game.ahead; if (to) this.stage.expect(to); } else if (!reading && this.ahead && !this.arriving) { this.ahead = false; this.stage.expect(null); }
  }
  private curtain(): void { const down = this.arriving > 0; this.o.curtain.classList.toggle('down', down); document.body.classList.toggle('arriving', down); }
  get settled(): boolean { return this.arriving === 0; }

  // ---- Keeping it smooth

  /** Seconds that nothing has moved. */ private idle = 0;
  private better(): void { const c = this.governor.retry(); if (c) this.ease(c); }
  private ease(c: Partial<Load>, ours = true): void {
    if (c.scale !== undefined && !c.level) this.stage.fit(c.scale); if (c.crowd !== undefined) this.world.density.traffic = this.world.density.people = this.o.crowd * c.crowd; if (c.level) { this.costs.length = 0; this.stage.city.quality = c.level; this.stage.fit(c.scale); if (ours) this.o.onLevel(c.level); }
  }
  /** Draw on every nth refresh of the screen. */ get every(): number { return this.governor.now.every; }
  fit(): void { this.stage.fit(); this.rested = 1; }
  /** Writes down where we are. On the front page there is nothing to write, and another tab may be driving. */
  write(): void { if (this.game.view.state.phase !== 'title') this.game.save(); }
  /** Another tab wrote in the log book. */
  reread(): void { this.game.reread(); this.link.refresh(); }
  /** The page is going away, for a moment or for good. */
  away(): void { this.write(); this.clock.reset(); if (this.game.view.state.phase === 'driving' && !this.bot.on && !this.o.ui.state.sheets.peek().length) this.o.ui.open('pause'); }
  back(): void { this.clock.reset(); this.governor.pardon(); }
  dispose(): void { this.off.forEach((f) => f()); this.link.stop(); this.input.dispose(); this.stage.dispose(); }
  get pictures(): number { return this.drawn; }
}
export { TICK };
