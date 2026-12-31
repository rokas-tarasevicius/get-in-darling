/** Picks how good the picture is on the first visit, and then keeps it even: ordinary machines give up sharpness before they give up frames, strong ones the other way round. */
import type { Quality } from '../view/contracts';
import { SLUG } from '../contracts/name';

export interface Machine { gpu: string; /** Phones and tablets. */ touchOnly: boolean; /** An iPhone or iPad, with or without a trackpad: Safari closes a page there that uses too much memory. */ pocket?: boolean; cores: number; /** Gigabytes, where the browser says. */ memory?: number }
const ORDER: readonly Quality[] = ['low', 'medium', 'high', 'ultra'];
export const below = (q: Quality): Quality | null => ORDER[ORDER.indexOf(q) - 1] ?? null;

/** Chips with so much in hand that a fine screen can be filled nearly pixel by pixel: 4 million drawn pixels take an M3 Pro about 16 ms by day and on a rainy night even while it saves power, and half of that when it does not. */
const STRONG = /apple m\d+ (pro|max|ultra)|rtx (a[456]000|30[789]0|[45]0[6789]0)|radeon(\(tm\))? rx (6[89]\d0|7[789]\d0|90[67]0)/i;

/**
 * A first guess from what the browser tells us. The first few pictures then say whether it was right. Firefox names an old chip for a whole family, "or similar":
 * every GeForce since 2014 is a GTX 980, and an Intel chip without a number (Iris Xe among them) is an HD Graphics without one.
 */
export function firstLevel({ gpu, touchOnly, pocket, cores, memory = 8 }: Machine): Quality {
  if (/swiftshader|llvmpipe|softpipe|basic render|software/i.test(gpu) || touchOnly || pocket || memory <= 2) return 'low';
  if (STRONG.test(gpu)) return 'ultra';
  if (/apple (m\d|gpu)/i.test(gpu) || /rtx|radeon (rx|pro)|rx \d{4}|arc|geforce gtx (9[78]0|1[06-9]\d\d)/i.test(gpu)) return 'high';
  if (!/intel\(r\) hd graphics(?! \d).*or similar/i.test(gpu) && /intel.*(hd graphics|gma)|mali|adreno(?!\S* x\d)|powervr/i.test(gpu)) return 'low'; // an Adreno X is in laptops, and three times as fast as the ones in phones
  return cores >= 4 ? 'medium' : 'low';
}
/**
 * Milliseconds for the piece of work in `paceOf` from which a level would be a bad beginning. An M3 Pro takes 3 and has a picture on `high` in about 9; whoever is so
 * much slower would sit through some twenty jerky seconds before the governor had found the level below by itself. It climbs again when there turns out to be room.
 */
const SLOW: Record<Quality, number> = { low: Infinity, medium: 26, high: 18, ultra: 6 };
/** The same for `ultra` where sharpness goes first: at its floor (`FLOOR`) it asks for little more than `high` does. */
const SLOW_SHARP = 14;
/** What the player would rather keep when there is not enough for both. */
export type Favour = 'sharp' | 'smooth';
/** What suits a machine whose owner has not said. Safari calls every chip of Apple's the same, so one that is timed as fast as an M3 Pro counts as strong as well. */
export const favourOf = (hoped: Quality, pace: number | null): Favour => (hoped === 'ultra' || (hoped === 'high' && pace !== null && pace <= 5) ? 'sharp' : 'smooth');
/**
 * Where to begin. A chip that is slower today than its name says, because it is an old one, saves power or somebody else is using it, starts one step down; `hoped` lets it climb when there is room.
 * What the last visit ended on counts too, but never for more than one step: the lowest level comes without the photographs on the houses, and one bad evening is no reason to lose them.
 */
export function beginAt(hoped: Quality, pace: number | null, last: Quality | null = null, favour: Favour = 'smooth'): Quality {
  const at = (q: Quality): number => ORDER.indexOf(q), first = at((pace !== null && pace > (favour === 'sharp' && hoped === 'ultra' ? SLOW_SHARP : SLOW[hoped]) ? below(hoped) : null) ?? hoped); return ORDER[last ? Math.min(first, Math.max(at(last), at(hoped) - 1)) : first];
}
export function describeMachine(gpu: string): Machine {
  const fine = matchMedia('(any-pointer: fine)').matches, coarse = matchMedia('(pointer: coarse)').matches;
  return { gpu, touchOnly: coarse && !fine, pocket: /^apple gpu$/i.test(gpu) && (navigator.maxTouchPoints > 0 || /iPhone|iPad/.test(navigator.userAgent)), cores: navigator.hardwareConcurrency || 4, memory: (navigator as { deviceMemory?: number }).deviceMemory };
}

/**
 * Whether the last visit ended with the page being closed over our heads. Safari on a phone does that when memory runs out and then opens it again, so a level that is
 * too much would never let anybody back in to change it. The mark is there while the game can be seen and taken away whenever it is left in an ordinary way.
 */
export function watchForFalls(box: () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>, page: Pick<Document, 'hidden' | 'addEventListener'>, win: Pick<Window, 'addEventListener'>): boolean {
  const KEY = `${SLUG}.open`, put = (on: boolean): void => { try { if (on) box().setItem(KEY, '1'); else box().removeItem(KEY); } catch { /* Then we never know. */ } };
  let fell = false; try { fell = box().getItem(KEY) === '1'; } catch { /* Not allowed to look. */ }
  put(!page.hidden); page.addEventListener('visibilitychange', () => put(!page.hidden)); win.addEventListener('pagehide', () => put(false)); win.addEventListener('pageshow', () => put(!page.hidden)); return fell;
}

/**
 * How finely the browser's clock tells the time, in milliseconds. Firefox with `privacy.resistFingerprinting` only lets it tick sixty times a second: with that, a
 * picture seems to cost nothing or a whole refresh, so what it cost this thread is not known at all (`COARSE`).
 */
export function grain(now: () => number = () => performance.now()): number { const from = now(); let a = from, b = from; while (a === from && b - from < 60) b = a = now(); while (b === a) b = now(); return b - a; }
export const COARSE = 4;

/** What one drawn picture cost, in milliseconds. */
export interface Cost { /** Since the one before. */ gap: number; /** On this thread. */ cpu: number; /** On the graphics chip, where it can be measured. */ gpu: number | null }
export interface Settings { /** Size of the picture, 1 is all of it. */ scale: number; /** Draw on every nth refresh of the screen. */ every: number; /** How busy the streets are, 1 is normal. */ crowd: number; level: Quality }

const SMALLEST = 0.62, QUIETEST = 0.45;
/**
 * How small the picture may get where sharpness goes first, found by looking at the same moving street side by side (Trafalgar Square, two pixels to the point), and
 * measured again when the temporal pass became better: `ultra` at 0.64 shades 1.6 million pixels and comes closer to a true picture than 2.7 million used to (people on foot are a little softer, vehicles far cleaner), and what follows, `high` at its own floor, shades 1.3; `high` at 0.62 shades 0.7 million, and
 * double yellow lines turn into a row of dots.
 */
const FLOOR: Record<Quality, number> = { low: 0.8, medium: 0.85, high: 0.85, ultra: 0.64 };
/** Share of pictures that come late from which an even forty or thirty a second looks better than sixty with holes in it. */
const HOLES = 0.15;
/** Pictures looked at before anything is decided, and how many are let go after a change, while shaders and buffers settle. */
const WINDOW = 45, SETTLE = 12;
/** Windows for which a chip timed by hand is believed. */
const ASK = 16;
/** Milliseconds of this thread for one picture, in two windows running, after which nothing but the lowest level will do. */
const BURIED = 40;
/** Milliseconds over which a machine is watched for crawling, and the average time between two pictures from which it does: there London begins to slow down (`MOST` in `clock.ts`). A window of pictures would take it half a minute. One picture counts for a second at most.
 * From `HEAVY` on an ordinary machine goes down to the lowest level as well; a strong one has more patience, as it is only busy. So has one whose chip was timed as `QUICK` a moment ago: a picture on
 * `high` takes that about 30 ms at the most, so it is still loading. Safari and Firefox never say how strong a chip is, and lost all their photographs on the front page that way. */
const WATCH = 6000, CRAWL = 100, HEAVY = 65;
/** Milliseconds for the piece of work in `paceOf` up to which a chip is not what a machine is waiting for. */
export const QUICK = 10;
/** Windows with time to spare before we draw more often again, and before a level that was given up is tried again. Both get longer when it did not last. */
const PATIENCE = 6, CALM = 40;
/** Windows before a size that was too much is tried again. */
const DOUBT = 40;
const middle = (all: number[], at = 0.5): number => { const s = [...all].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * at))] ?? 0; };

/**
 * Watches what pictures cost and changes one thing at a time, small steps down quickly and back up slowly. In this order: a fast screen
 * goes to every other refresh, the picture gets less sharp, the streets get quieter, the level drops, and only then the frame rate. A strong chip
 * draws less often before it loses a level: see `give`. Where sharpness goes first (`favour`) the picture only shrinks as far as `FLOOR`; `ultra` then becomes `high`, after that there are fewer pictures, an even
 * forty or thirty a second, and only when that is not enough either does it get softer than the floor.
 * It goes by what a typical picture costs, not by the worst: another program busy on the same chip makes some of ours late, and drawing less would not help.
 */
export class Governor {
  readonly now: Settings; private readonly seen: Cost[] = []; private buried = 0; /** It came to the lowest level because this thread was behind. That may have been somebody else's work, and passes: it may try to come back four times as soon, as long as the thread keeps up. */ private fell = false; private skip = 0; private strain = 0; /** Windows in a row in which there was time for more people. */ private quiet = 0; private room = 0; private busy = 0;
  /** Windows in which one refresh less would have done, how many of them it takes, and how many have gone by since we last drew more often. */ private ease = 0; private patience = PATIENCE; private held = Infinity; /** Windows in a row that came nearer to one refresh more than to what a picture has now, and those that were hopeless at the slowest rhythm. */ private drag = 0; private lost = 0;
  /** Sharpness that turned out to be too much, and when we may try it again. */ private ceiling = { scale: 1.01, wait: 0 }; /** The size before the last step up, how many windows ago that was, and how long to wait after one that was too much: twice as long each time. */ private up = { from: 1, ago: Infinity, wait: DOUBT }; /** Levels given up, how long there has been room for more, how long that has to last, and the one that was tried again last. */ private readonly given: Quality[] = []; private calm = 0; private trust = CALM; private tried: Quality | null = null; private rate = 0;
  /**
   * `refresh` is the time between refreshes of the screen in milliseconds. `fixed` leaves everything but the rhythm of a fast screen alone. `hoped` is what this machine
   * looked good for: an earlier visit that ended lower, on a busy evening perhaps, does not hold it down for ever.
   */
  private readonly strong: boolean;
  constructor(level: Quality, private readonly refresh: () => number, private fixed = false, hoped = level, /** Its chip was timed as `QUICK`. */ private readonly quick = false, private favour: Favour = 'smooth') { this.strong = hoped === 'ultra'; this.now = { scale: !fixed && favour === 'sharp' && level === 'ultra' ? 0.85 : 1, every: 1, crowd: 1, level }; this.given.push(...ORDER.slice(ORDER.indexOf(level) + 1, ORDER.indexOf(hoped) + 1).reverse()); }
  /**
   * Where the chip has no clock (Safari, and Firefox as it comes) and pictures come late, it is timed by hand for one window: see `GpuTimer.probe`. That holds the thread up,
   * so the answer is kept until something changes. Guessing instead blamed the chip for whatever else the machine was doing, down to the lowest level on a fast one.
   */
  private chip: number | null = null; private age = 0; private deaf = false; asking = false;
  /** Milliseconds one picture may take. */
  get budget(): number { return this.refresh() * this.now.every; }

  private get sharp(): boolean { return this.favour === 'sharp'; }
  /** Even thirty a second is too much at the floor: then it may get softer after all, until there is room again. */ private loose = false;
  private get floor(): number { return this.sharp && !this.loose ? FLOOR[this.now.level] : SMALLEST; }
  /** The player would rather have the one than the other. A picture that is softer than it may be now gets its sharpness back at once. */
  prefer(favour: Favour): Partial<Settings> | null { if (favour === this.favour) return null; this.favour = favour; this.loose = false; this.ceiling = { scale: 1.01, wait: 0 }; this.patience = PATIENCE; if (this.fixed) return null; this.strain = this.ease = 0; return this.now.scale < this.floor ? this.set({ scale: this.floor }) : null; }

  /** Forget what was seen: the page was away. */
  pardon(): void { this.settle(); this.watched = this.worked = this.drawn = 0; }
  /** Something has just changed. */
  private settle(): void { this.seen.length = 0; this.skip = SETTLE; }
  private watched = 0; private worked = 0; private drawn = 0;
  /** Seconds that it has been crawling without a break, a few pictures a second, whatever we gave up. */ crawling = 0;
  /** Down to the lowest level at once: by small steps it would take minutes to get there. If this thread was behind, a softer picture would not have helped it. */
  private sink(thread: boolean): Partial<Settings> { const { now } = this; this.buried = this.room = this.calm = 0; if (this.tried === now.level) this.trust = Math.min(CALM * 8, this.trust * 2); while (below(now.level)) { this.given.push(now.level); now.level = below(now.level)!; } this.fell = thread; return this.set({ level: 'low', crowd: QUIETEST, scale: thread ? Math.max(now.scale, 0.9) : SMALLEST }); }
  private crawl({ gap, cpu }: Cost): Partial<Settings> | null {
    this.watched += Math.min(1000, gap); this.worked += cpu; this.drawn++; if (this.watched < WATCH) return null;
    const mean = this.watched / this.drawn, slow = mean > CRAWL, thread = this.worked / this.drawn > BURIED; this.crawling = slow ? this.crawling + this.watched / 1000 : 0; this.watched = this.worked = this.drawn = 0;
    const { now } = this; if (this.fixed || mean < (now.level === 'low' || this.strong || this.quick ? CRAWL : HEAVY)) return null; if (now.level !== 'low') return this.sink(thread);
    // Already on the lowest level: then everything else that can go goes at once.
    const scale = thread ? now.scale : SMALLEST; return now.crowd > QUIETEST || now.scale > scale ? this.set({ crowd: QUIETEST, scale }) : null;
  }
  /** Call after every picture. Says what changed, or null. */
  add(c: Cost): Partial<Settings> | null { const sunk = this.crawl(c); if (sunk) return sunk; if (this.skip > 0) { this.skip--; return null; } this.seen.push(c); return this.seen.length < WINDOW ? null : this.judge(this.seen.splice(0)); }

  /**
   * A level that was given up may be tried again when there has been room to spare for a while. Ask whenever a hitch does not matter: behind the curtain, in a pause, at a red light.
   * If it turns out to be too much after all, the next try has to wait twice as long.
   */
  retry(): Partial<Settings> | null { const back = this.given.at(-1); if (this.fixed || !back || this.calm < (this.fell ? this.trust / 4 : this.trust) || (back === 'ultra' && this.budget > 18 && !this.sharp)) return null; this.given.pop(); this.calm = 0; this.tried = back; this.loose = false; return this.set({ level: back, scale: this.sharp ? FLOOR[back] : 0.85 }); }
  /** One level down, if there is one. */
  private drop(more: Partial<Settings>): Partial<Settings> | null { const { level } = this.now, less = below(level); if (!less) return null; this.fell = false; this.given.push(level); if (this.tried === level) this.trust = Math.min(CALM * 8, this.trust * 2); return this.set({ level: less, ...more }); }
  /** What a picture costs now, when it was last looked at. */ private cost = 0;
  /**
   * Pictures come less often, down to thirty a second or so. If we have only just gone faster, it takes twice as long until we try that again. Where a picture on the lowest level takes far longer than
   * that, waiting for every second refresh would only make each of them later still.
   */
  private slower(more: Partial<Settings> = {}): Partial<Settings> | null { if (this.budget >= 30 || (this.now.level === 'low' && this.cost > 60)) return null; this.patience = this.held < 60 ? Math.min(48, this.patience * 2) : PATIENCE; this.held = Infinity; return this.set({ every: this.now.every + 1, ...more }); }
  /**
   * What goes when a small picture and quiet streets are not enough. Most machines lose a level, and only then draw less often. A strong chip that cannot keep up is being used by somebody
   * else, or kept slow to save power, and that passes: it draws less often, and keeps its fine textures and the rest until even that has been hopeless for a good while.
   */
  private give(more: Partial<Settings>): Partial<Settings> | null {
    if (this.sharp) {
      if (this.now.level === 'ultra' && this.held >= 4) return this.drop({ scale: 1 });
      const fewer = this.slower(); if (fewer) return fewer;
      if (!this.loose && this.now.scale > SMALLEST) { this.loose = true; return this.set({ scale: Math.max(SMALLEST, this.now.scale * 0.88) }); }
      return !this.strong || this.lost >= 12 ? this.drop({ scale: 1 }) : null;
    }
    if (!this.strong || this.now.level === 'ultra') return this.drop(more) ?? this.slower(more); return (this.drag >= 3 ? this.slower() : null) ?? (this.lost >= 12 ? this.drop(more) : null);
  }

  private judge(all: Cost[]): Partial<Settings> | null {
    const { now, budget } = this, refresh = this.refresh(), cpu = middle(all.map((c) => c.cpu)), known = all.flatMap((c) => (c.gpu === null ? [] : [c.gpu])), 
      // Waiting for the chip makes the next picture late. That is our doing and says nothing about the machine.
      own = this.asking ? all.filter((_, i) => i > 0 && all[i - 1].gpu === null) : all, late = own.filter((c) => c.gap > budget + refresh * 0.6).length / (own.length || 1);
    if (this.asking) { this.asking = false; this.age = 0; if (known.length > 4) this.chip = middle(known, 0.25); else this.deaf = true; }
    else if (known.length <= 8 && !this.deaf && (this.chip === null || ++this.age > ASK) && ((late > 0.12 && cpu < budget * 0.7) || now.every > 1)) { this.asking = true; return null; }
    // Where it cannot even be timed by hand, pictures that come late while this thread had time to spare are put down to it.
    const said = this.chip ?? (known.length > 8 ? middle(known) : this.deaf && late > 0.12 && cpu < budget * 0.7 ? budget * (1 + late) : late < 0.03 ? budget * 0.6 : budget * 0.8),
      // The chip's own clock is not to be taken at its word. One that saves power slows down when it has time, and works on two pictures at once: an M3 Pro says 14 to 21 ms for a picture at sixty a second and 24 to 39
      // for the same one at thirty, and every one of them is there when it should be. That is what counts: as long as none is late there is nothing to give up. (Below sixty a second one or two do not matter.)
      gpu = late < (budget > 17 || this.sharp ? 0.04 : 0.01) ? Math.min(said, budget * 0.85) : said, load = gpu / budget, work = cpu / budget, cost = (this.cost = Math.max(cpu, gpu));
    // Another screen, or this one has changed its pace: find out afresh what it takes.
    const other = this.rate > 0 && Math.abs(refresh / this.rate - 1) > 0.4; this.rate = refresh; if (other && now.every > 1) { this.patience = PATIENCE; return this.set({ every: 1 }); }
    if (this.ceiling.wait > 0) this.ceiling.wait--; else this.ceiling.scale = 1.01;
    // Far too much for the very best picture: on to the next level at once, and not through all the soft sizes of this one first. A strong chip that saves power begins here, and nobody should have to watch that for ten seconds.
    if (!this.fixed && now.level === 'ultra' && gpu > 27 && this.sharp && budget < 25 && now.scale > this.floor) { this.room = this.calm = 0; return this.set({ scale: this.floor, every: Math.max(now.every, refresh < 12 ? 2 : 1) }); }
    if (!this.fixed && now.level === 'ultra' && gpu > 27 && !this.sharp) { this.room = this.calm = 0; return this.drop({ scale: 0.8, every: Math.max(now.every, refresh < 12 ? 2 : 1) }); }
    // One refresh less at a time, as soon as a picture fits into what is left. A fast screen gets every single one only if there is plenty in hand: half as often and even looks better than nearly always.
    // What a slowed-down chip takes now does not say what it would take then, and whoever waits for that stays slow for good. Where it copes with the rhythm it has, we simply try the faster one after a while,
    // and wait twice as long after each time that it was too much.
    this.held++; this.up.ago++; this.drag = cost > budget + refresh / 2 ? this.drag + 1 : 0; this.lost = budget >= 30 && cost > budget * 1.3 ? this.lost + 1 : 0;
    if (now.every > 1) { const less = now.every - 1; this.ease = cost < refresh * less * (less > 1 ? 0.78 : refresh < 12 ? 0.5 : 0.62) ? this.ease + 1 : load < 0.9 && !(less === 1 && refresh < 12) ? this.ease + 1 / 3 : 0; if (this.ease >= this.patience) { this.held = 0; /* Back to sixty from forty or thirty: as small as it may be, or the first seconds would be a stutter. */ const small = this.sharp && !this.fixed && budget > 20 && refresh * less < 26 && now.scale > this.floor; return this.set({ every: less, ...(small ? { scale: this.floor } : {}) }); } }
    else if (refresh < 12 && (cost > refresh * 0.82 || (late > 0.2 && cost > refresh * 0.6))) return this.slower();
    if (this.fixed) return refresh < 12 && this.drag >= 3 ? this.slower() : null;
    // This thread is hopelessly behind, whatever the chip can do. Only the lowest level has much less for it to do (two thirds, measured).
    this.buried = cpu > BURIED ? this.buried + 1 : 0; if (this.buried >= 2 && now.level !== 'low') return this.sink(true);
    if (this.fell && cpu > BURIED * 0.65) this.calm = 0;
    // A chip that is full makes this thread wait as well, and that is nobody's fault in the street: where sharpness goes first people are only sent home when pictures come late, and most of them stay unless it is far too much.
    const least = this.sharp && work < 1.1 ? 0.7 : QUIETEST; this.busy = work > 0.78 && (!this.sharp || late > 0.04) ? this.busy + 1 : 0; if (this.busy >= 2 && now.crowd > least) { this.busy = 0; return this.set({ crowd: Math.max(least, now.crowd * 0.82) }); }
    this.quiet = this.sharp && now.crowd < 1 && work < 0.65 && late < 0.04 ? this.quiet + 1 : 0; if (this.quiet >= 14) { this.quiet = 0; return this.set({ crowd: Math.min(1, now.crowd * 1.12) }); }
    // Quiet streets were not enough for this thread: a lower level has fewer things to draw, whatever the chip thinks of it.
    if (this.busy >= 4 && work > 1) { this.calm = 0; const g = this.give({ crowd: 0.7 }); if (g) return g; }
    if (load > 0.9 || (late > 0.15 && load > 0.66)) {
      this.room = this.calm = 0;
      if (this.sharp && this.up.ago < 8 && this.up.from < now.scale && this.up.from >= this.floor && load < 1.25) { /* only the last step was too much */ this.up.ago = Infinity; this.up.wait = Math.min(DOUBT * 8, this.up.wait * 2); this.ceiling = { scale: now.scale * 0.985, wait: this.up.wait }; return this.set({ scale: this.up.from }); }
      if (now.scale > this.floor + 1e-6) { this.ceiling = { scale: now.scale * 0.985, wait: DOUBT }; return this.set({ scale: Math.max(this.floor, now.scale * Math.max(this.sharp ? 0.6 : 0.84, Math.min(0.96, Math.sqrt(0.82 / Math.max(load, 0.82))))) }); }
      // At the floor a picture that is late now and then is worth more than one that is soft, or only half as many of them.
      if (this.sharp && late <= HOLES) { this.strain = 0; return null; }
      return ++this.strain >= (!this.sharp ? 3 : this.held < 4 ? 1 /* a try at sixty that failed is over at once */ : now.level === 'ultra' || late > 0.4 ? 3 : 6 /* half as many pictures is a lot to give up for a bad moment */) ? this.give({ scale: 0.8 }) : null;
    }
    this.strain = 0; const even = late < 0.1; if (this.up.ago > 30) this.up.wait = Math.max(DOUBT, this.up.wait - 1);
    // The same trick again: a lazy chip never looks as if there were a lot of room. A picture so soft that it shows is made sharper where there might be some, and a small picture of the next level takes about as long as a big one of this.
    this.room = load < 0.68 ? this.room + 1 : (even && load < 0.8 && now.scale < 0.8) || (this.sharp && budget > 25 && late < 0.02 && now.scale < 1) /* thirty even ones a second: then as sharp as they may be */ ? this.room + 1 / 3 : this.sharp && now.level === 'ultra' && late < 0.02 && now.scale < 1 /* and at sixty: a chip that saves power looks full at any size, so only trying tells */ ? this.room + 1 / 2 : 0;
    if (even && (now.scale >= (now.level === 'high' ? 0.99 : 0.8) || (this.strong && now.level !== 'high'))) this.calm += load < 0.6 && now.scale >= 0.99 ? 1 : 1 / 4;
    if (this.room > 6) { this.room = 0; const up = Math.min(1, now.scale * (load < 0.5 ? 1.1 : 1.05)); if (up > now.scale && up < this.ceiling.scale) { if (up >= FLOOR[now.level]) this.loose = false; this.up.from = now.scale; this.up.ago = 0; return this.set({ scale: up }); } if (now.crowd < 1 && work < 0.5) return this.set({ crowd: Math.min(1, now.crowd * 1.12) }); }
    return null;
  }
  /** The player has picked a level in the settings, and then it stays, or leaves it to us again (null): then we begin with what the machine looks good for. */
  choose(level: Quality | null, hoped: Quality): Partial<Settings> | null {
    this.fixed = level !== null; const to = level ?? hoped; this.given.length = this.buried = 0; this.fell = this.loose = false; this.calm = 0; this.trust = CALM; this.tried = null; this.held = Infinity; this.patience = PATIENCE; this.ceiling = { scale: 1.01, wait: 0 };
    const scale = level === null && this.sharp && to === 'ultra' ? 0.85 : 1; return to === this.now.level && this.now.scale === scale ? null : this.set({ level: to, scale, crowd: 1 });
  }
  private set(s: Partial<Settings>): Partial<Settings> { if (s.level) this.loose = false; Object.assign(this.now, s); this.chip = null; this.asking = false; if (s.every || s.level) this.strain = this.busy = this.ease = this.drag = this.lost = 0; this.settle(); return s; }
}

/** Times the graphics chip: with its own clock where the browser allows it, and otherwise by hand, when asked. */
export class GpuTimer {
  private readonly ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null; private readonly open: WebGLQuery[] = []; private running = false; /** The last time that came back, in milliseconds. */ ms: number | null = null; /** Time a picture by hand now and then, if there is no clock. */ asked = false; /** How long this thread stood still for that in the last picture. */ waited = 0; private n = 0; private readonly pixel = new Uint8Array(4);
  constructor(private readonly gl: WebGL2RenderingContext) { this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as typeof this.ext; }
  begin(): void { this.collect(); if (!this.ext || this.open.length > 3) return; const q = this.gl.createQuery(); if (!q) return; this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q); this.open.push(q); this.running = true; }
  end(): void { if (this.running) this.gl.endQuery(this.ext!.TIME_ELAPSED_EXT); this.running = false; if (!this.ext) { this.ms = this.asked && ++this.n % 4 === 0 ? this.probe() : null; this.waited = this.ms ?? 0; } }
  /** Asks for one pixel of the finished picture and waits until it is there. Next to Chrome's own clock this is about a millisecond too long. */
  private probe(): number {
    const { gl } = this, from = performance.now(), was = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null; if (was) gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.pixel); if (was) gl.bindFramebuffer(gl.FRAMEBUFFER, was); return performance.now() - from;
  }
  private collect(): void {
    const { gl, ext } = this; if (!ext) return;
    while (this.open.length && gl.getQueryParameter(this.open[0], gl.QUERY_RESULT_AVAILABLE)) { const q = this.open.shift()!; if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) this.ms = (gl.getQueryParameter(q, gl.QUERY_RESULT) as number) / 1e6; gl.deleteQuery(q); }
  }
}
