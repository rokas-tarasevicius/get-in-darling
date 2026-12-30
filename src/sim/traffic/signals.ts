import type { LaneLink, PedSignalColour, SignalColour, SignalGroup, SimMap } from '../../contracts';
import type { CrossingInfo, Net, Seg } from './net';

export const RED = 0, RED_AMBER = 1, GREEN = 2, AMBER = 3;
const NAMES: SignalColour[] = ['red', 'red-amber', 'green', 'amber'];
/** The light that lets you go furthest wins when a link has more than one phase. */
const ORDER = [0, 1, 3, 2];
/** How fast the green man expects you to walk, metres a second. */
const WALK = 1.2;
/** Seconds of red with amber before green, the shortest green anyone is given, the shortest green man when somebody asked for him, and the step in which a cycle is searched. */ const RISE = 2, LEAST = 5, MAN = 6, STEP = 0.25;

/** A turn that leads to another stop line a few metres on, and seconds from one to the other. */
interface Pair { a: LaneLink; b: LaneLink; lag: number }
interface Group { cycle: number; offset: number; /** Start of each phase. */ start: number[]; green: number[]; amber: number[]; /** Colour of each phase this tick. */ now: Uint8Array; at: number; /** When the stage for people starts and how long it lasts, or 0. */ people: number; stage: number;
  /** Amber and all red after each phase. */ after: number[]; /** Shared by sets that run as one. */ team: Team; crossings: CrossingInfo[]; /** The phases that wheels go by at a stop line, and all those that some driver looks at, once anybody has asked. */ wheels: Set<number>; watched: boolean[] | null }
/** Sets of lights that keep time together: neighbours with no room for a car in between, and the crossings they look after. */
interface Team { ids: number[]; /** How far their clock has been put forward (or back) for the player, and until when what comes next was in doubt. */ skew: number; touched: number; /** On its way to another moment of the round. */ change: Change | null; /** Phases whose turn was nearly over at the moment it went to: they wait for the next one. */ mute: Set<string>; /** Until then the green man asks nobody else over: those on their way are being waited for. */ closing: number; /** By target: the moments it could go to, best first. */ goals: Map<string, number[]>; /** Whose turn was passed over for the player. */ owed: { group: number; phase: number } | null;
  /** When each stop line of the team last had a green, when anybody last looked, who has gone without for much more than a round, and until when they keep what they were then given. */ fed: Map<string, number>; looked: number; hungry: { group: number; phase: number } | null; meal: number }
/** Everybody who has to stop gets their amber, there is a moment of red all round, and everybody whose turn it is goes together. */
interface Change { from: number; to: number; began: number; until: number }

/**
 * Traffic lights on fixed cycles: red, red with amber for two seconds, green, amber for three, red. Junctions with crossings
 * have a stage with everything on red for people, long enough to walk over. A crossing a few metres from a junction is run by the
 * junction, as it would be on the street, so that nobody is let over the crossing only to be stopped with their tail on it.
 */
export class Signals {
  private readonly groups: Group[]; private readonly walks = new Map<number, { open: number; shut: number; until: number }[]>();
  private time = 0; private stamp = 0;

  constructor(private readonly map: SimMap, private readonly net: Net) {
    const g = map.graph, need = new Map<number, number>(), busy = new Map<number, Set<number>>(), turns = new Set<number>(), into = this.into;
    for (const c of net.crossings) if (c.signal >= 0) need.set(c.signal, Math.max(need.get(c.signal) ?? 0, 7.5 + this.clearing(c)));
    for (const k of g.links) { const l = into.get(k.to); if (l) l.push(k); else into.set(k.to, [k]); if (k.signal < 0) continue; const b = busy.get(k.signal) ?? new Set(); for (const p of k.phases) b.add(p); busy.set(k.signal, b); if (k.turn === 'left' || k.turn === 'right') turns.add(k.signal); }
    // Crossings on their own, and the junction each belongs to if there is one close by.
    const alone = (id: number): boolean => (busy.get(id)?.size ?? 0) <= 1 && !turns.has(id), master = new Map<number, [number, number]>();
    const near = (id: number, other: number, d: number): void => { if (other >= 0 && other !== id && d < 26 && !alone(other) && d < (master.get(id)?.[1] ?? Infinity)) master.set(id, [other, d]); };
    for (const k of g.links) if (k.signal >= 0 && alone(k.signal)) { for (const q of g.lanes[k.to].links) near(k.signal, q.signal, g.lanes[k.to].length); for (const q of into.get(k.from) ?? []) near(k.signal, q.signal, g.lanes[k.from].length); }
    for (const [id, [m]] of master) need.set(m, Math.max(need.get(m) ?? 0, need.get(id) ?? 0)); for (const [id, [m]] of [...master]) if (!need.get(m)) master.delete(id); // nobody ever crosses at either: a stop line like any other
    const build = (id: number, extra = 0): Group => this.build(g.signals[id], need.get(id) ?? 0, busy.get(id) ?? new Set(), extra);
    this.groups = g.signals.map((q) => build(q.id));
    // Two stop lines with no room for a car in between belong to one junction, whatever the map says. A crossing speaks for the junction that runs it.
    const head = (id: number): number => master.get(id)?.[0] ?? id, pairs: Pair[] = []; for (const l of g.lanes) if (l.length < 14) for (const a of into.get(l.id) ?? []) if (a.signal >= 0 && a.turn !== 'uturn') for (const b of l.links) if (b.signal >= 0 && head(b.signal) !== head(a.signal) && b.turn !== 'uturn') pairs.push({ a, b, lag: 1.5 + (a.length + l.length) / 6 });
    this.together(pairs, build, head);
    for (const [id, [m]] of master) {
      const a = this.groups[id], b = this.groups[m], on = [...(busy.get(id) ?? [0])][0] ?? 0; if (!b.stage) continue;
      // Green to traffic for the junction's whole cycle except its stage for people.
      const t0 = (b.people + b.stage) % b.cycle; a.cycle = b.cycle; a.offset = b.offset; a.team = b.team; b.team.ids.push(id); a.people = b.people; a.stage = b.stage; const last = Math.max(3, b.cycle - b.stage - 5);
      a.start = a.start.map((_, i) => (i === on ? t0 : b.people)); a.green = a.green.map((_, i) => (i === on ? last : Math.max(1, b.stage - 2))); a.amber = a.amber.map((_, i) => (i === on ? 3 : 0)); a.after = a.amber.map((v) => v + 2);
    }
    for (const c of net.crossings) { const g = this.groups[c.signal]; if (g) g.crossings.push(c); }
    this.tick(0);
  }

  /** Has neighbouring sets of lights run on one cycle, started so that whoever gets a green at the first finds the second open. */
  private together(pairs: Pair[], build: (id: number, extra: number) => Group, head: (id: number) => number): void {
    const { groups } = this, up = new Map<number, number>(), root = (i: number): number => { let r = i; while ((up.get(r) ?? r) !== r) r = up.get(r)!; return r; }, sets = new Map<number, number[]>(), links = new Map<number, number>();
    for (const { a, b } of pairs) { const p = head(a.signal), q = head(b.signal); up.set(root(p), root(q)); for (const s of [p, q]) links.set(s, (links.get(s) ?? 0) + 1); }
    for (const s of [...links.keys()].sort((p, q) => p - q)) { const r = root(s), l = sets.get(r); if (l) l.push(s); else sets.set(r, [s]); }
    for (const ids of sets.values()) {
      const cycle = Math.max(...ids.map((i) => groups[i].cycle)), step = 2, order = ids.sort((p, q) => links.get(q)! - links.get(p)! || p - q), mine = pairs.filter((p) => ids.includes(head(p.a.signal))).map((p) => ({ ...p, from: head(p.a.signal), to: head(p.b.signal) })), set = new Set([order[0]]);
      for (const i of ids) { groups[i] = build(i, cycle - groups[i].cycle); groups[i].cycle = cycle; }
      const lit = (k: LaneLink, t: number): boolean => { const id = head(k.signal), q = groups[id], u = (((t + q.offset) % cycle) + cycle) % cycle; return id !== k.signal ? !q.stage || (u - q.people - q.stage + 2 * cycle) % cycle < cycle - q.stage - 5 : k.phases.some((p) => (u - q.start[p] + cycle) % cycle < q.green[p]); };
      for (let pass = 0; pass < 2; pass++) for (const i of order) {
        if (!pass && i === order[0]) continue; const near = mine.filter((p) => (p.from === i && (pass || set.has(p.to))) || (p.to === i && (pass || set.has(p.from)))), was = groups[i].offset; set.add(i); if (!near.length) continue;
        let best = -1, at = was; for (let o = 0; o < cycle; o += step) { groups[i].offset = o; let score = 0; for (const p of near) for (let t = 0; t < cycle; t += step) if (lit(p.a, t) && lit(p.b, t + p.lag)) score++; if (score > best) { best = score; at = o; } } groups[i].offset = at;
      }
      const { team } = groups[ids[0]]; team.ids = [...ids]; for (const i of ids) groups[i].team = team;
    }
  }

  private build(g: SignalGroup, need: number, busy: Set<number>, extra: number): Group {
    let t = 0, people = 0, stage = 0; const own = g.phases.some((p) => p.people), start: number[] = [], green: number[] = [], amber: number[] = [], after: number[] = [];
    // Nobody enjoys a hundred-second red. Long greens are shared out so the traffic part of the cycle stays near 20 s a phase.
    const moving = g.phases.filter((p, i) => !p.people && (busy.has(i) || !busy.size)), long = moving.reduce((n, p) => n + p.green, 0), squash = Math.min(1, (moving.length * 15 + 6) / Math.max(1, long)), more = extra / Math.max(1, moving.length);
    g.phases.forEach((p, i) => {
      // A phase that lets nobody go only wastes everyone's time, unless it is the one place there is for people to cross.
      const walk = (own ? !!p.people : !busy.has(i)) && need > 0 && !stage, idle = !walk && !p.people && busy.size > 0 && !busy.has(i), on = idle ? 0.1 : walk ? Math.max(p.green, need) : p.people ? p.green : Math.max(1, Math.min(p.green, Math.max(8, p.green * squash))) + more, amb = idle ? 0 : Math.max(0, p.amber); start.push(t); green.push(on); amber.push(amb); after.push(amb + (idle ? 0 : Math.max(RISE + 2 * STEP, p.allRed))); if (walk) { people = t; stage = on + after[after.length - 1]; } // a moment with everything on red after every phase
      t += on + after[after.length - 1];
    });
    if (need > 0 && !stage) { people = t; stage = need + RISE + 2 * STEP; t += stage; }
    return { cycle: Math.max(4, t), offset: g.offset, start, green, amber, after, now: new Uint8Array(Math.max(1, g.phases.length)), at: -1, people, stage, team: { ids: [g.id], skew: 0, touched: -99, change: null, mute: new Set(), closing: -1, goals: new Map(), owed: null, fed: new Map(), looked: -99, hungry: null, meal: -99 }, crossings: [], wheels: busy, watched: null };
  }

  /** Links into each lane. */ private readonly into = new Map<number, LaneLink[]>();
  private readonly plans = new Map<number, { busy: Set<number>; stops: Map<Seg, number[]> }>();
  /**
   * Who holds the traffic at a crossing with lights. `busy` is the phases in which something drives over it. `stops` is the
   * lanes and links that run over it without a stop line of their own just before: drivers there watch these phases themselves.
   */
  private plan(c: CrossingInfo): { busy: Set<number>; stops: Map<Seg, number[]> } {
    let p = this.plans.get(c.id); if (p) return p;
    this.net.complete(c); const busy = new Set<number>(), stops = new Map<Seg, number[]>(), phases = this.map.graph.signals[c.signal]?.phases ?? [], all = phases.map((_, i) => i).filter((i) => !phases[i].people);
    for (const k of c.cuts) {
      const l = k.seg.link; if (l) { if (l.signal === c.signal) for (const q of l.phases) busy.add(q); else stops.set(k.seg, all); continue; }
      const lane = k.seg.lane!, from = this.into.get(lane.id) ?? [], ahead = lane.links.filter((q) => q.signal === c.signal);
      if (ahead.length && k.seg.len - k.s < 26) stops.set(k.seg, [...new Set(ahead.flatMap((q) => q.phases))]); // the stop line belongs before the crossing, not after it
      else if (from.length && k.s < 26 && from.every((q) => q.signal === c.signal)) for (const q of from) for (const i of q.phases) busy.add(i);
      else stops.set(k.seg, all);
    }
    for (const list of stops.values()) for (const q of list) busy.add(q);
    this.plans.set(c.id, (p = { busy, stops })); return p;
  }

  /** The light a driver on this lane or link has to obey at the crossing itself, or green if their stop line takes care of it. */
  atCrossing(c: CrossingInfo, seg: Seg): number { const list = c.signal < 0 ? undefined : this.plan(c).stops.get(seg); return list ? this.best(c.signal, list) : GREEN; }
  private best(group: number, phases: readonly number[]): number { const g = this.group(group); if (!g || !phases.length) return GREEN; let best = RED; for (const p of phases) { const c = g.now[p] ?? RED; if (ORDER[c] > ORDER[best]) best = c; } return best; }

  private clearing(c: CrossingInfo): number { return (c.island ? c.length * 0.6 : c.length) / WALK; }

  tick(time: number): void { this.time = time; this.stamp++; }
  /** Where in its cycle a set of lights is. */
  private at(g: Group, later = 0): number { const t = (this.time + later + g.offset + g.team.skew) % g.cycle; return t < 0 ? t + g.cycle : t; }
  /** The colour of a phase at a moment of the group's own cycle. */
  private colour(g: Group, i: number, t: number): number { const u = (t - g.start[i] + 2 * g.cycle) % g.cycle; return u < g.green[i] ? GREEN : u < g.green[i] + g.amber[i] ? AMBER : g.cycle - u <= RISE && g.green[i] < g.cycle - 3 ? RED_AMBER : RED; }

  // ---- For the player ----

  /** Which set of lights this one keeps time with: the same number for all of them. */
  team(group: number): number { return this.groups[group]?.team.ids[0] ?? group; }
  /** What these phases show between them. */
  shows(group: number, phases: readonly number[]): number { return this.best(group, phases); }
  /** Seconds of green these phases have left, 0 if they are not on green. */
  left(group: number, phases: readonly number[]): number { const g = this.groups[group]; if (!g) return 99; const t = this.at(g), ch = g.team.change; let left = 0; if (ch && this.time < ch.until) { this.group(group); for (const p of phases) if (g.now[p] === GREEN) left = Math.max(left, ch.until - this.time + g.green[p] - this.since(g, p, ch.to)); return left; } for (const p of phases) { const u = (t - g.start[p] + g.cycle) % g.cycle; if (u < g.green[p]) left = Math.max(left, g.green[p] - u); } return left; }

  /** Keeps things as they are for a moment longer. Nobody's amber lasts any longer for it. */
  hold(group: number, seconds: number): void { const g = this.groups[group]; if (!g || g.team.hungry || !this.calm(g.team)) return; g.team.skew -= seconds; this.moved(g.team, this.time); }
  /** Back to its own rhythm, once nobody is about to see it jump. */
  settle(group: number): void { const g = this.groups[group]; if (g) { g.team.skew = 0; g.team.change = null; g.team.owed = null; g.team.hungry = null; g.team.looked = -99; g.team.mute.clear(); g.team.closing = -1; this.moved(g.team, -99); } }
  private moved(team: Team, until: number): void { team.touched = until; for (const id of team.ids) this.groups[id].at = -1; }
  /** Is nobody in this team on amber, with or without red? */
  private calm(team: Team): boolean { if (team.change && this.time < team.change.until) return false; for (const id of team.ids) { const g = this.groups[id], t = this.at(g); for (let i = 0; i < g.start.length; i++) if (this.watched(g, i) && this.colour(g, i, t) & 1) return false; } return true; }
  /** Does any driver look at this phase, at a stop line or at a crossing? The rest may do what they like. */
  private watched(g: Group, i: number): boolean {
    if (!g.watched) { const seen = new Set(g.wheels); for (const c of g.crossings) for (const p of this.plan(c).busy) seen.add(p); g.watched = g.green.map((v, k) => v > 0.5 && (!seen.size || seen.has(k))); } return g.watched[i];
  }

  /**
   * Brings these phases round as fast as the rules allow, without the lights next door losing step: the whole team goes over to the
   * moment of its round where they are on green. Whoever has the green keeps it for a few seconds at least, everyone gets their amber,
   * and nobody who has stepped out is left in the road. Call it again and again until it is green. Returns true then.
   */
  hurry(group: number, phases: readonly number[]): boolean {
    const g = this.groups[group]; if (!g || !phases.length || this.best(group, phases) === GREEN) return true; const { team } = g, h = team.hungry;
    if (this.time < team.meal) return false; if (h && !(h.group === group && phases.includes(h.phase))) { this.bring(h.group, [h.phase]); return false; }
    return this.bring(group, phases);
  }
  /**
   * Nobody goes without for the player's sake for longer than a round and a bit. The player asks for the same light again and again while the queue in front does
   * not move, and once every light on Trafalgar Square was passed over so for good that would have let the queue go. Call it a few times a second.
   */
  tally(group: number): void {
    const team = this.groups[group]?.team; if (!team || this.time - team.looked < 0.2) return; if (this.time - team.looked > 4) team.fed.clear(); team.looked = this.time; const round = this.groups[group].cycle; let longest = 1.2 * round; team.hungry = null;
    for (const id of team.ids) { const q = this.groups[id]; for (const p of q.wheels) {
      if (q.green[p] < 2) continue; const key = `${id}/${p}`, last = team.fed.get(key);
      if (last === undefined || this.best(id, [p]) === GREEN) { if (last !== undefined && this.time - last > 1.2 * round) team.meal = this.time + 9; team.fed.set(key, this.time); } else if (this.time - last > longest) { longest = this.time - last; team.hungry = { group: id, phase: p }; }
    } }
  }
  private bring(group: number, phases: readonly number[]): boolean {
    const g = this.groups[group]; if (this.best(group, phases) === GREEN) return true; const { team } = g; if (!this.calm(team) || this.time - team.touched < (team.change ? LEAST : 0)) return false;
    const round = g.cycle, now = (((this.time + team.skew) % round) + round) % round; let soon = round; for (const p of phases) soon = Math.min(soon, round - ((this.at(g) - g.start[p] + round) % round)); if (soon < 6) return false; // it is about to be anyway
    const to = this.goals(team, group, phases)[0]; if (to === undefined) return false; let stops = 0, gap = 2 * STEP; const mute: string[] = [];
    for (const id of team.ids) { const q = this.groups[id]; for (let i = 0; i < q.start.length; i++) { if (!this.watched(q, i)) continue; const was = this.since(q, i, now), will = this.since(q, i, to); if (was >= 0 && will < 0) stops = Math.max(stops, q.amber[i]); else if ((was < 0 || team.mute.has(`${id}/${i}`)) && will >= 0 && q.green[i] - will < Math.min(LEAST, q.green[i] - STEP)) mute.push(`${id}/${i}`); } }
    for (const id of team.ids) {
      const q = this.groups[id], t = this.at(q); let asked = false;
      // Nobody loses a green they only just got. The green man gets his six seconds if anybody asked for him.
      for (let i = 0; i < q.start.length; i++) if (this.watched(q, i)) { const was = this.since(q, i, now); if (was >= 0 && was < Math.min(LEAST, q.green[i] - STEP) && this.since(q, i, to) < 0) return false; }
      for (const c of q.crossings) {
        if (!c.walkers.length) continue; asked = true; let need = 0; for (const w of c.walkers) if (w.on) need = Math.max(need, 0.5 + ((w.dir > 0 ? 1 - w.u : w.u) * c.length) / Math.max(0.8, w.speed));
        if (need > stops + gap + RISE) for (const p of this.plan(c).busy) if (this.since(q, p, now) < 0 && this.since(q, p, to) >= 0) gap = need - stops - RISE; // wheels are about to come over it
      }
      const man = (t - q.people + round) % round; if (q.stage > 0 && man < q.stage && man < (asked ? MAN : STEP)) return false;
    }
    if (gap > 6) { team.closing = this.time + 0.5; return false; } const until = this.time + stops + gap + RISE; team.owed ??= this.skipped(team, now, to, round); team.change = { from: now, to, began: this.time, until }; team.skew = to - until; team.mute = new Set(mute); this.moved(team, until); return false;
  }
  /** The first turn for traffic that is lost by going straight from one moment of the round to another. */
  private skipped(team: Team, now: number, to: number, round: number): Team['owed'] {
    let first = (to - now + round) % round, owed: Team['owed'] = null; for (const id of team.ids) { const q = this.groups[id]; for (const p of q.wheels) { const u = (((q.start[p] - q.offset - now) % round) + round) % round; if (u > 0 && u < first && this.since(q, p, to) < 0 && this.since(q, p, now) < 0) { first = u; owed = { group: id, phase: p }; } } } return owed;
  }
  /** Whoever missed their turn for the player's sake has it as soon as the player is through. Call it now and then, with `now` false while the player is still to come. */
  repay(group: number, now: boolean): void { const team = this.groups[group]?.team, o = team?.owed; if (!o) return; if (this.best(o.group, [o.phase]) === GREEN) team.owed = null; else if (now) this.hurry(o.group, [o.phase]); }

  /** Seconds a phase has been on green at a moment of the team's round, or -1. */
  private since(g: Group, i: number, at: number): number { const u = (((at + g.offset - g.start[i]) % g.cycle) + g.cycle) % g.cycle; return u < g.green[i] ? u : -1; }
  /** The moments of a team's round, a quarter of a second apart, when these phases are on green with some of it left and nobody is on amber. The start of the green first, because that is what the lights next door are timed for. */
  private goals(team: Team, group: number, phases: readonly number[]): number[] {
    const key = `${group}/${phases.join()}`, known = team.goals.get(key); if (known) return known; const g = this.groups[group], all: [number, number][] = [];
    for (let k = 0; k < g.cycle; k += STEP) {
      let age = Infinity; for (const p of phases) { const u = this.since(g, p, k); if (u >= 0 && g.green[p] - u > Math.min(LEAST + 1, g.green[p] - 2 * STEP)) age = Math.min(age, u); } if (age === Infinity) continue;
      if (team.ids.every((id) => { const q = this.groups[id]; return q.start.every((_, i) => !this.watched(q, i) || !(this.colour(q, i, (k + q.offset) % q.cycle) & 1)); })) all.push([age, k]);
    }
    const out = all.sort((x, y) => x[0] - y[0]).map(([, k]) => k); team.goals.set(key, out); return out;
  }

  private group(id: number): Group | undefined {
    const g = this.groups[id]; if (!g || g.at === this.stamp) return g;
    g.at = this.stamp; const t = this.at(g);
    const { change: ch, mute } = g.team; if (!ch || this.time >= ch.until) {
      for (let i = 0; i < g.start.length; i++) { g.now[i] = this.colour(g, i, t); if (mute.size && mute.has(`${id}/${i}`)) { if (g.now[i] === GREEN || g.now[i] === AMBER) g.now[i] = RED; else mute.delete(`${id}/${i}`); } } return g;
    }
    for (let i = 0; i < g.start.length; i++) { const quiet = mute.has(`${id}/${i}`), was = this.since(g, i, ch.from) >= 0 && !quiet, will = this.since(g, i, ch.to) >= 0 && !quiet; g.now[i] = was && will ? GREEN : was ? (this.time - ch.began < g.amber[i] ? AMBER : RED) : will && ch.until - this.time <= RISE ? RED_AMBER : RED; }
    return g;
  }

  phase(group: number, phase: number): SignalColour { const g = this.group(group); return g ? NAMES[g.now[phase] ?? RED] : 'green'; }

  /** What a driver about to take this link sees. Links without a signal are always green. */
  link(k: LaneLink): number {
    return k.signal < 0 ? GREEN : this.best(k.signal, k.phases);
  }

  /** Seconds until this link next shows green, 0 if it does now. */
  untilGreen(k: LaneLink): number {
    const g = this.group(k.signal); if (!g || k.signal < 0) return 0;
    const ch = g.team.change, t = ch && this.time < ch.until ? (((ch.to + g.offset) % g.cycle) + g.cycle) % g.cycle : this.at(g), more = ch && this.time < ch.until ? ch.until - this.time : 0; let best = g.cycle; if (more && k.phases.some((p) => g.now[p] === GREEN)) return 0;
    for (const p of k.phases) { const u = (t - g.start[p] + g.cycle) % g.cycle; if (u < g.green[p]) return more; best = Math.min(best, g.cycle - u + more); }
    return best;
  }

  /** Will this link be showing green, or have only just stopped, in so many seconds? */
  open(k: LaneLink, seconds: number): boolean {
    const g = k.signal < 0 ? undefined : this.groups[k.signal]; if (!g) return true; const t = this.at(g, seconds);
    // Somebody has been at the clock, so what comes next is anyone's guess: believe only what is showing.
    if (this.time - g.team.touched < 9) { const now = this.link(k); return now === RED_AMBER || (now === GREEN && this.left(k.signal, k.phases) > seconds - 1); }
    for (const p of k.phases) if ((t - g.start[p] + g.cycle) % g.cycle < g.green[p] + g.amber[p] * 0.4) return true; return false;
  }

  /** The green man. Worked out once per crossing by trying every half second of the cycle. */
  walk(c: CrossingInfo): PedSignalColour {
    if (c.signal < 0) return 'walk';
    const g = this.group(c.signal); if (!g) return 'walk';
    let w = this.walks.get(c.id);
    if (!w) {
      const { busy } = this.plan(c), n = Math.max(8, Math.round(g.cycle * 2)), dt = g.cycle / n, clear = this.clearing(c), free: boolean[] = [];
      for (let i = 0; i < n; i++) { const t = i * dt; free.push(![...busy].some((p) => { const u = (t - g.start[p] + g.cycle) % g.cycle; return u < g.green[p] + g.amber[p] + 3.2 || g.cycle - u <= 2; })); } // the last car has to get out of the junction first
      w = [];
      for (let i = 0; i < n; i++) if (free[i] && !free[(i + n - 1) % n]) { let k = 0; while (k < n && free[(i + k) % n]) k++; if (k * dt >= clear + 2.5) w.push({ open: i * dt, shut: k * dt - clear, until: k * dt }); }
      if (!busy.size) w = [{ open: 0, shut: g.cycle + 1, until: g.cycle + 1 }];
      this.walks.set(c.id, w);
    }
    const ch = g.team.change, at = (t: number): PedSignalColour => { for (const k of w!) { const u = (t - k.open + 2 * g.cycle) % g.cycle; if (u < k.shut) return 'walk'; if (u < k.until) return 'clear'; } return 'stop'; };
    if (ch && this.time < ch.until) { const was = at((ch.from + g.offset) % g.cycle); return was === 'stop' ? 'stop' : was === 'walk' && at((ch.to + g.offset) % g.cycle) === 'walk' ? 'walk' : 'clear'; }
    const now = at(this.at(g)); return now === 'walk' && this.time < g.team.closing ? 'clear' : now;
  }
}
