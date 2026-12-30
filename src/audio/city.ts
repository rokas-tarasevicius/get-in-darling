import { wrapAngle, type Place, type SimWorld } from '../contracts';
import type { Around, Front } from './around';
import { Chance } from './chance';
import type { Desk } from './mix';
import { LoopVoice, SILENT, clamp, ease, smooth, type Rig } from './rig';
import * as when from './rhythm';
import { Sky } from './sky';
import type { Space } from './space';
import type { Ears, TrafficSound } from './traffic';
import { Wild } from './wild';

/** A level with a share of it taken away, or nothing at all when hardly any is left. */
const share = (level: number, s: number): number => (s < 0.02 ? SILENT : level + 20 * Math.log10(s));
const hash = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const TUNES = ['club/house', 'club/garage', 'club/jungle', 'club/afro'];
/** Famous places on the map that are loud in their own way. The rest come from `around.json`. */
const NO_MUSIC = new Set(['ronnie-scotts']), SQUARES = new Set(['piccadilly-circus', 'trafalgar-square', 'covent-garden', 'leicester-square']);

interface Source { id: string; sound: string; /** Five metres away, LUFS. */ level: number; x: number; z: number; /** Metres from the ears. */ d: number; /** Music through a wall, not people in the open. */ music: boolean; /** Metres past which it is gone. */ reach: number; /** Heard over the roofs, so buildings do not stop it. */ over?: boolean }
const fall = (s: Source): number => (s.over ? -14 * Math.log10(Math.max(60, s.d) / 60) - s.d / 900 : -17 * Math.log10(Math.max(5, s.d) / 5));

/** One of a few loops that follow whatever is loudest nearby: a pub, a club, a market, a station, a carnival. */
class Spot {
  source: Source | null = null; private readonly loop: LoopVoice; private readonly send: GainNode; private fresh = false; private shut = 0; private raw = 0; private look = 0;
  constructor(rig: Rig, desk: Desk) { const put = rig.ctx.createGain(); this.send = rig.ctx.createGain(); this.send.gain.value = 0.3; put.connect(desk.out.city); put.connect(this.send); this.send.connect(desk.echo.input); this.loop = new LoopVoice(rig, 'crowd/pub', put, { filter: 'lowpass', pan: true, tau: 0.25, q: 0.7 }); }
  get free(): boolean { return !this.source && !this.fresh; }
  take(s: Source): void { this.source = s; this.look = 0; this.shut = this.raw = -1; }
  update(dt: number, ears: Ears, space: Space, soft: number): void {
    const s = this.source; if (!s) { this.loop.set(SILENT); this.fresh = this.loop.on; return; } this.fresh = true; this.loop.name = s.sound;
    const dx = s.x - ears.x, dz = s.z - ears.z, d = (s.d = Math.hypot(dx, dz)), rel = wrapAngle(Math.atan2(dx, -dz) - ears.heading), pan = Math.sin(rel) * smooth(d, 1, 12) * 0.85;
    if ((this.look -= dt) <= 0) { this.look = 0.25; this.raw = d > 10 && !s.over ? space.blocked(ears.x, ears.z, s.x, s.z, ears.y) : 0; } this.shut = this.shut < 0 ? this.raw : ease(this.shut, this.raw, dt, 0.3);
    const fade = 1 - smooth(d, s.reach * 0.75, s.reach);
    if (s.over && s.music) { this.loop.set(share(s.level + fall(s) - 3 * soft, fade), 1, 60 + 900 / (1 + d / 220), pan * 0.6); return; }
    // Through the wall you get the kick and the bass. In front of the door the rest of the record arrives.
    if (s.music) { const door = (1 - smooth(d, 5, 24)) * (1 - 0.8 * this.shut); this.loop.set(share(s.level - 8 + 8 * door - 14 * Math.log10(Math.max(6, d) / 6) - 4 * this.shut, fade), 1, 90 * (4400 / 90) ** (door ** 1.3), pan * (0.35 + 0.65 * door)); return; }
    this.loop.set(share(s.level + fall(s) - 8 * this.shut - 3 * soft, fade), 1, (12000 / (1 + d / (s.over ? 160 : 45))) * (1 - 0.75 * this.shut), pan);
  }
  dispose(): void { this.loop.dispose(); this.send.disconnect(); }
}

/** London going about its business: the hum over the roofs, whoever is on this corner at this hour, and the things that happen once in a while. */
export class CitySound {
  readonly chance: Chance; readonly wild: Wild; readonly sky: Sky; /** Fetched once; until then only the famous places are heard. */ around: Around | null = null;
  private readonly loops: Record<'far' | 'near' | 'people' | 'river' | 'boat' | 'tube' | 'fountain' | 'generator' | 'works' | 'beeper' | 'crossing', LoopVoice>; private readonly spots: Spot[] = [];
  private places: Place[] = []; private fronts: Front[] = []; private binKey = ''; private scan = 0; private cls = '';
  private walkers = 0; private walkerPan = 0; private drunk = 0; private merry = 0; private eating = 0; private beepAt = SILENT; private beepPan = 0; private site: { x: number; z: number; kind: number } | null = null;
  private boatRun: { t: number; from: number } | null = null; private underArch = 0; private rail: { d: number; at: number } | null = null; private door = { d: Infinity, x: 0, z: 0 };

  constructor(rig: Rig, desk: Desk, private readonly space: () => Space | null, private readonly traffic: TrafficSound, small: boolean) {
    this.chance = new Chance(rig, desk); this.wild = new Wild(this.chance); this.sky = new Sky(this.chance);
    const o = desk.out.city, L = (name: string, opt: ConstructorParameters<typeof LoopVoice>[3] = {}): LoopVoice => new LoopVoice(rig, name, o, { tau: 0.4, ...opt }), placed = { pan: true, filter: 'lowpass' } as const;
    this.loops = {
      far: L('city/far', { filter: 'lowpass', tau: 0.8 }), near: L('city/near', { filter: 'lowpass', tau: 0.8 }), people: L('crowd/few', placed), river: L('river/lap', { pan: true }), boat: L('river/boat', placed), tube: L('station/tube', { tau: 1 }),
      fountain: L('water/fountain', placed), generator: L('street/generator', placed), works: L('street/drill', placed), beeper: L('street/reverse', placed), crossing: L('street/crossing', { pan: true, tau: 0.05 }),
    };
    for (let i = 0; i < (small ? 3 : 5); i++) this.spots.push(new Spot(rig, desk));
  }

  update(dt: number, sim: SimWorld, ears: Ears, soft: number): void {
    const space = this.space(); if (!space) return; const { clock: c, weather: w } = sim, v = space.view, { chance: q, loops } = this, hum = when.cityHum(c), under = v.roof, still = (1 - soft) * (1 - 0.6 * clamp(w.rain));
    if ((this.scan -= dt) <= 0) { this.scan = 0.35; this.look(sim, ears, space, w.rain + w.snow); }
    // The hum. Mornings open it, snow and tunnels close it, big roads bring it nearer.
    const road = when.roadHum(c, this.cls), busy = clamp((this.traffic.rest + 34) * 0.35, -4, 7);
    loops.far.set(-44 + 10 * hum + 1.5 * v.open + 2 * v.deck - 6 * under - 7 * soft, 1, (1500 + 5200 * hum) * (1 - 0.75 * soft) * (1 - 0.6 * under));
    loops.near.set(share(-35 + busy - 2 * v.narrow - 6 * under - 9 * soft - 4 * v.green, road ** 1.3 * clamp(sim.density.traffic, 0, 1.4)), 1, 2900 * (1 - 0.7 * soft));
    for (const s of this.spots) s.update(dt, ears, space, soft);
    this.people(dt, sim, soft); this.water(dt, sim, ears, space, soft); this.street(dt, sim, ears, space, soft, still);
    this.sky.update(dt, sim, hum, soft, under); this.wild.update(dt, sim, v, still, 1 - hum); void q;
  }

  // ---------------------------------------------------------------- who is here

  /** Three times a second: who and what is nearby. */
  private look(sim: SimWorld, ears: Ears, space: Space, falling: number): void {
    const { clock: c, weather: w, map } = sim, all: Source[] = [], key = `${Math.round(ears.x / 40)} ${Math.round(ears.z / 40)}`;
    if (key !== this.binKey || !this.fronts.length) { this.binKey = key; this.fronts = this.around?.fronts(ears.x, ears.z).filter((f) => Math.hypot(f.x - ears.x, f.z - ears.z) < 170) ?? []; this.places = map.places.filter((p) => Math.abs(p.x - ears.x) < 320 && Math.abs(p.z - ears.z) < 320); this.rail = this.around?.railway(ears.x, ears.z) ?? null; this.door = this.around?.entrance(ears.x, ears.z) ?? { d: Infinity, x: 0, z: 0 }; this.pickSite(sim, ears); }
    const e = sim.cab.edge; if (e >= 0) this.cls = map.graph.edges[e]?.cls ?? '';
    const at = (id: string, sound: string, level: number, much: number, p: { x: number; z: number }, o: { music?: boolean; reach?: number; over?: boolean } = {}): void => { const d = Math.hypot(p.x - ears.x, p.z - ears.z), reach = o.reach ?? 95; if (much > 0.03 && d < reach) all.push({ id: id + sound, sound, level: level + 20 * Math.log10(much), x: p.x, z: p.z, d, music: !!o.music, reach, over: o.over }); };
    const pub = when.pubCrowd(c, w), club = when.clubNight(c), show = when.theatreCrowd(c);
    // Real fronts on real corners. Half the pubs have nobody outside, and always the same half.
    for (const f of this.fronts) {
      const id = `${f.kind}${f.x},${f.z}`, liked = (f.n % 100) / 100, wide = Math.min(1.15, 0.55 + f.size / 28);
      if (f.kind === 'pub' && liked > 0.42) { const much = pub * (0.3 + 0.75 * liked) * wide; at(id, much > 0.42 ? 'crowd/pub' : 'crowd/few', -26, much, f); }
      else if (f.kind === 'bar' && liked > 0.5) at(id, 'crowd/few', -28, Math.max(pub * 0.6, club * 0.8) * liked * wide, f);
      else if (f.kind === 'club') { at(id, TUNES[f.n % 4], -19, Math.min(1, club * 1.6), f, { music: true, reach: 130 }); if (club > 0.3) at(id, 'crowd/few', -29, club, f); }
      else if (f.kind === 'theatre') at(id, 'crowd/pub', -27, show, f); else if (f.kind === 'cinema') at(id, 'crowd/few', -31, Math.max(show * 0.7, pub * 0.4), f);
    }
    for (const p of this.places) {
      const front = { x: p.x + (p.stop.x - p.x) * 0.6, z: p.z + (p.stop.z - p.z) * 0.6 };
      if (p.kind === 'market') at(p.id, 'crowd/market', -26, when.marketBusy(c, p.id) * (1 - 0.4 * clamp(falling)), front, { reach: 130 }); else if (p.kind === 'station') at(p.id, 'station/concourse', -26, when.stationBusy(c), front, { reach: 130 });
      else if (SQUARES.has(p.id)) at(p.id, 'crowd/big', -29, pub * 0.7 + 0.45 * when.stationBusy(c), p, { reach: 150 });
      else if (p.kind === 'club' && !NO_MUSIC.has(p.id) && !this.fronts.some((f) => f.kind === 'club' && Math.hypot(f.x - p.x, f.z - p.z) < 60)) { const near = { x: p.x + (p.stop.x - p.x) * 0.35, z: p.z + (p.stop.z - p.z) * 0.35 }; at(p.id, TUNES[hash(p.id) % 4], -19, Math.min(1, club * 1.6), near, { music: true, reach: 130 }); if (club > 0.3) at(p.id, 'crowd/few', -29, club, front); }
    }
    // Event levels are already LUFS. Applying another gain here made even the snowbound crowd sound close.
    for (const h of when.happenings(c)) at(h.id, h.sound, h.level, 1, h, { music: h.music, reach: h.reach, over: true });
    const loud = (s: Source): number => s.level + fall(s) + (this.spots.some((k) => k.source?.id === s.id) ? 3 : 0); all.sort((a, b) => loud(b) - loud(a)); const want = all.filter((s) => loud(s) > -58).slice(0, this.spots.length);
    for (const s of this.spots) if (s.source) s.source = want.find((k) => k.id === s.source!.id) ?? null; for (const k of want) if (!this.spots.some((s) => s.source === k)) this.spots.find((s) => s.free)?.take(k);

    // Walkers within earshot: more of them, more talk; the ones who have had a few laugh. And whoever is eating outside.
    let n = 0, side = 0, merry = 0; for (const p of sim.peds) { const dx = p.x - ears.x, dz = p.z - ears.z, d2 = dx * dx + dz * dz; if (d2 > 1600) continue; const g = 1 / (1 + d2 / 120), talk = p.anim === 'talk' || p.anim === 'drunk' || p.anim === 'dance' ? 1 : p.anim === 'sit' || p.anim === 'wait' ? 0.35 : 0.22; n += g * talk; side += g * talk * Math.sin(wrapAngle(Math.atan2(dx, -dz) - ears.heading)); if (p.anim === 'drunk' || p.anim === 'dance') merry += g; }
    this.walkers = n; this.walkerPan = n > 0.05 ? clamp((0.8 * side) / n, -0.7, 0.7) : 0; this.drunk = clamp(merry); this.eating = when.tables(c, w) * (this.around?.tables(ears.x, ears.z) ?? 0); this.merry = Math.max(this.drunk, 0.5 * pub * (this.around?.tables(ears.x, ears.z) ?? 0));
    // A green man within earshot bleeps, by day.
    this.beepAt = SILENT; const h = when.hourOf(c); if (map.crossings && sim.pedSignal && h > 7 && h < 21) for (const k of map.crossings) { if (k.kind !== 'signal') continue; const x = (k.ax + k.bx) / 2, z = (k.az + k.bz) / 2, d = Math.hypot(x - ears.x, z - ears.z); if (d > 34 || sim.pedSignal(k.id) !== 'walk') continue; const l = -40 - 20 * Math.log10(Math.max(6, d) / 6); if (l > this.beepAt) { this.beepAt = l; this.beepPan = 0.8 * Math.sin(wrapAngle(Math.atan2(x - ears.x, -(z - ears.z)) - ears.heading)); } }
  }
  /** People on this pavement, counted, and the ones at the tables. */
  private people(dt: number, sim: SimWorld, soft: number): void {
    const { chance: q, loops } = this, many = this.walkers + 2.2 * this.eating, indoors = 3 * soft; loops.people.set(many > 0.4 ? clamp(-49 + 11 * Math.log10(many + 0.3) + 5 * this.drunk, -57, -29) - indoors : SILENT, 1, 9000, this.walkerPan * (this.walkers / (many + 0.01)));
    if (this.merry > 0.2 && q.due('laugh', dt, 13 / this.merry)) q.say('crowd/laugh', q.between(-39, -33), { d: 18 });
    if (this.eating > 0.25 && q.due('cutlery', dt, 7 / this.eating)) q.say('street/cutlery', q.between(-46, -39), { d: 14 });
    if (when.fireworks(sim.clock).near > 0.6 && q.due('cheer', dt, 7)) q.say('crowd/cheer', q.between(-32, -25), { d: 90, pan: q.between(-0.5, 0.5) }); if (when.happenings(sim.clock).length && this.spots.some((s) => s.source?.over && !s.source.music && s.source.d < 260) && q.due('cheer', dt, 11)) q.say('crowd/cheer', q.between(-34, -27), { d: 60, pan: q.between(-0.6, 0.6) });
  }

  // ---------------------------------------------------------------- water

  private water(dt: number, sim: SimWorld, ears: Ears, space: Space, soft: number): void {
    const { chance: q, loops } = this, v = space.view, d = v.water, pan = 0.7 * Math.sin(wrapAngle(v.waterAt - ears.heading)), close = d < 130 ? 1 - smooth(d, 14, 130) : 0; loops.river.set(share(-36 - 4 * v.deck + 0.25 * Math.min(12, sim.weather.wind), close), 0.94, 19000, pan);
    if (!sim.river && !this.boatRun && close > 0.1 && q.due('boat', dt, 140)) this.boatRun = { t: 0, from: q.between(0, 1) < 0.5 ? -1 : 1 };
    const b = this.boatRun; if (b) { b.t += dt; const u = b.t / 46; if (u >= 1 || close <= 0) { this.boatRun = null; loops.boat.set(SILENT); } else loops.boat.set(share(-37, Math.sin(Math.PI * u) ** 2 * close), 1.03 - 0.05 * u, 1400, clamp(pan + b.from * (1 - 2 * u) * 0.6, -0.9, 0.9)); }
    // Where the river has boats of its own, `river.ts` hears them. Ships in fog; and at midnight on New Year's Eve every boat on the river leans on its horn.
    const party = when.fireworks(sim.clock).near > 0.6 ? 6 : 0; if (!sim.river && close > 0.05 && (sim.weather.fog > 0.45 || party) && q.due('horn', dt, party || 70)) q.say('river/horn', q.between(-36, -32) - 3 * soft, { d: 500, pan: pan * 0.7, top: 900, rate: q.between(0.9, 1.1) + (party ? q.between(0, 0.5) : 0) });
    const g = when.gulls(sim.clock) * (0.12 + close) * (1 - 0.7 * clamp(sim.weather.rain * 1.5)); if (g > 0.05 && q.due('gull', dt, 8 / g)) q.say('bird/gull', q.between(-42, -35), { d: q.between(40, 160), rate: q.between(0.88, 1.1) });
    const f = this.around?.fountain(ears.x, ears.z), on = f && f.d < 90 && sim.weather.temperature > 1 ? 1 - smooth(f.d, 45, 90) : 0; if (f && on) { const p = this.traffic.place(f.x, f.z, ears); loops.fountain.set(share(-29 + p.level, on), 1, p.lowpass, p.pan); } else loops.fountain.set(SILENT);
  }

  // ---------------------------------------------------------------- the street

  /** Under the pavement, over the arches, behind the hoardings, out of the back doors. */
  private street(dt: number, sim: SimWorld, ears: Ears, space: Space, soft: number, still: number): void {
    const { chance: q, loops, door } = this, { clock: c, weather: w } = sim, v = space.view, runs = when.tubeRuns(c), dry = 1 - 0.8 * clamp(w.rain), tables = this.around?.tables(ears.x, ears.z) ?? 0.2; loops.crossing.set(this.beepAt, 1, 19000, this.beepPan);
    // The Tube: felt near a way down, and a warm draught of announcements.
    const main = this.places.reduce((m, p) => (p.kind === 'station' ? Math.min(m, Math.hypot(p.x - ears.x, p.z - ears.z)) : m), 999), close = Math.min(main, door.d); loops.tube.set(share(-44, runs * (1 - smooth(close, 14, 70))));
    if (close < 90 && when.stationBusy(c) > 0.1 && runs && q.due('chime', dt, main < 90 ? 30 : 55)) q.say('station/chime', q.between(-39, -35), { d: close, top: 3400, rate: 1 });
    // Trains, wherever there are arches.
    this.underArch = v.roof > 0.5 && this.rail && this.rail.d < 25 ? this.underArch + dt : 0; if (runs === 1 && this.rail) {
      if (this.underArch > 0.6 ? q.due('train', dt, 13) : q.due('train-by', dt, 40 + this.rail.d / 3)) q.say('station/train', this.underArch > 0.6 ? -24 : -33 - 14 * Math.log10(Math.max(12, this.rail.d) / 12), { d: this.underArch > 0.6 ? 8 : 40 + this.rail.d, pan: this.underArch > 0.6 ? 0 : 0.7 * Math.sin(wrapAngle(this.rail.at - ears.heading)), rate: q.between(0.95, 1.05) });
    }
    // Behind the scaffolding, in working hours.
    const s = this.site, on = s ? when.roadworks(c) * dry : 0; if (s && on > 0.05) { const p = this.traffic.place(s.x, s.z, ears), l = p.level - 2 * soft; loops.generator.set(share(-31 + l, s.kind < 3 ? 1 : 0), 1, p.lowpass, p.pan); loops.works.set(s.kind === 0 ? -24 + l : SILENT, 1, Math.min(p.lowpass, 7500), p.pan); loops.beeper.set(s.kind === 1 ? -28 + l : SILENT, 1, p.lowpass, p.pan); if (p.d < 110 && q.due('poles', dt, s.kind === 3 ? 6 : 15)) q.say('street/poles', q.between(-30, -25) + p.level * 0.7, { d: p.d, pan: p.pan }); } else for (const l of [loops.generator, loops.works, loops.beeper]) l.set(SILENT);
    // The small stuff, each at its hour.
    const once = (name: string, sound: string, much: number, every: number, level: number, o: Parameters<Chance['say']>[2] = {}): void => { if (much * still > 0.04 && q.due(name, dt, every / (much * still))) q.say(sound, level + q.between(-3, 3) - 5 * v.roof, { d: q.between(18, 60), ...o }); };
    once('bottles', 'street/bottles', when.bottles(c) * (0.15 + tables), 34, -36); once('shutter', 'street/shutter', when.shutters(c) * (0.2 + tables), 40, -36); once('cage', 'street/cage', when.deliveries(c) * (0.2 + tables), 38, -38); once('luggage', 'street/suitcase', when.luggage(c) * (close < 220 ? 1 : 0.35), 40, -40, { d: 14 });
    once('heels', 'street/heels', (1 - when.cityHum(c)) * (this.walkers > 0.05 ? 1 : 0.25) * dry, 26, -41, { d: 16 }); once('alarm', 'street/alarm', 0.6, 600, -45, { d: 260, top: 1700, send: 0 });
    if (c.month >= 4 && c.month <= 9 && w.temperature > 15 && w.rain < 0.1 && when.hourOf(c) > 12 && when.hourOf(c) < 19 && q.due('ice-cream', dt, 380)) q.say('street/ice-cream', -39, { d: 170, top: 2600, rate: 1, send: -4 });
  }
  /** Every other scaffolding has somebody on it: a breaker, a dumper, a generator or a lad throwing poles. Always the same ones. */
  private pickSite(sim: SimWorld, ears: Ears): void { const s = this.around?.scaffold(ears.x, ears.z); if (!s || s.d > 130) { this.site = null; return; } const n = hash(`${s.x} ${s.z} ${sim.clock.month >> 1}`); this.site = n % 2 ? null : { x: s.x, z: s.z, kind: (n >> 8) % 4 }; }

  attach(): void { this.places = []; this.fronts = []; this.binKey = ''; this.scan = 0; this.boatRun = null; this.site = null; this.sky.reset(); this.chance.reset(); for (const s of this.spots) s.source = null; }
  dispose(): void { for (const l of Object.values(this.loops)) l.dispose(); for (const s of this.spots) s.dispose(); this.sky.dispose(); }
}
