/**
 * The cab radio. Give it an audio context and somewhere to plug in, call `update` every frame, and wire three buttons to it.
 *
 *   const voice = voiceBank(await (await fetch('audio/voice/index.json')).json());   // leave it out until there is one: then the stations play music
 *   const radio = await createRadio({ ctx, out: master, voice, save, lite: phone });
 *   radio.attach(sim);                                         // hears lightning
 *   radio.update(sim, { speaking, busy, flags });              // every frame
 *   radio.tune('next'); radio.power(); radio.setVolume(0.6);
 *   radio.on('caption', (c) => subtitles.show(c));
 *
 * Nothing plays until the context is running, so resume it on the first touch as usual.
 */
import type { Line, SimWorld } from '../../contracts';
import { createRng } from '../../sim/rng';
import { STATIONS, type StationId } from './format';
import { Player, type Caption, type VoiceBank } from './player';
import type { Heard, Sting, Track } from './programme';
import { Requests, type Fare, type Remarked, type Want } from './requests';
import { DIAL, STATION } from './stations';

export { voiceBank, type Caption, type VoiceBank } from './player';
export type { StationId } from './format';
export type { Fare, Remarked, Want } from './requests';
export { DIAL, STATION } from './stations';

export interface RadioSave { on: boolean; station: StationId; volume: number; /** What this player has heard, so the year's stories are told in order and once. */ heard: Heard }
/** What the dashboard shows. */
export interface RadioDisplay { on: boolean; station: StationId; name: string; mhz: string; /** The scrolling line: who is talking, or what is playing. */ text: string; /** 0 to 1. */ signal: number; tuning: boolean }
export interface RadioMoment {
  /** Somebody in the cab is speaking right now: the radio gets out of the way. */ speaking?: boolean;
  /** Somebody in the cab is in the middle of a story, even between lines. Nobody on the radio starts talking until it is over. */ busy?: boolean;
  /** Story flags. */ flags?: Readonly<Record<string, unknown>>;
}
export interface RadioEvents { caption: Caption; station: RadioDisplay; /** A passenger has asked for something, or has or has not got it. `line` is for them to say. */ remark: Remarked }
export interface RadioOptions {
  ctx: AudioContext | OfflineAudioContext; out: AudioNode; /** Where `public/audio/radio/` ended up. */ base?: string; seed?: number; save?: Partial<RadioSave>;
  /** Recorded lines. Without it the stations play only music, unless `readAlong` is on, which runs the words as captions. */ voice?: VoiceBank; readAlong?: boolean;
  /** Phones: less memory, mono. */ lite?: boolean; /** Swearing turned off. */ clean?: () => boolean; /** For tests: use these records instead of fetching the list. */ library?: Library;
}
export interface Radio {
  readonly state: Readonly<Pick<RadioSave, 'on' | 'station' | 'volume'>>; display(): RadioDisplay;
  power(on?: boolean): void; tune(to: StationId | 'next' | 'previous'): void; setVolume(v: number): void; /** The game is paused. The programme waits. */ hold(paused: boolean): void;
  update(sim: Pick<SimWorld, 'clock' | 'weather' | 'cab'>, m?: RadioMoment): void; attach(sim: Pick<SimWorld, 'on'>): () => void;
  /** Somebody without a story got in or out. Half of them will want something else on. */ boards(who: Fare): void; alights(): void;
  /** A passenger with a story has asked, in their own words. You will hear back as a `remark`. */ asked(want: Want): void;
  on<K extends keyof RadioEvents>(k: K, fn: (e: RadioEvents[K]) => void): () => void;
  save(): RadioSave; /** For tests and the workshop page. */ readonly player: Player; dispose(): void;
}

/** The records and stings there are, as `tools/audio/radio/music/play.py` listed them. */
export interface Library { tracks: readonly Track[]; stings?: readonly Sting[] }
async function library(base: string): Promise<Library> {
  const r = await fetch(`${base}manifest.json`).catch(() => null); if (!r?.ok) { console.warn('Radio: no records', r?.status ?? 'offline'); return { tracks: [] }; }
  return (await r.json()) as Library;
}
const NOBODY: VoiceBank = { seconds: () => null, url: (id) => id };

export async function createRadio(o: RadioOptions): Promise<Radio> {
  const base = o.base ?? 'audio/radio/', { ITEMS, CAST, REMARKS } = await import('./content');
  const { tracks, stings } = o.library ?? (await library(base));
  const heard: Heard = { ...o.save?.heard }, seed = o.seed ?? 1, fns: { [K in keyof RadioEvents]?: Set<(e: RadioEvents[K]) => void> } = {};
  const tell = <K extends keyof RadioEvents>(k: K, e: RadioEvents[K]): void => fns[k]?.forEach((f) => f(e));
  const start = o.save?.station && (STATIONS as readonly string[]).includes(o.save.station) ? o.save.station : 'fullbeam';
  const player = new Player({ ctx: o.ctx, out: o.out, items: ITEMS, tracks, stings, cast: CAST, base, seed, heard, voice: o.voice ?? NOBODY, lite: o.lite, clean: o.clean, readAlong: o.readAlong, onCaption: (c) => tell('caption', c) }, start);
  const requests = new Requests(REMARKS, createRng(seed + 77)); player.volume = o.save?.volume ?? 0.7;
  let shown = '', quietSince = 0, wake = o.save?.on ?? false;
  const dial = (): Pick<RadioSave, 'on' | 'station' | 'volume'> => ({ on: player.on, station: player.station, volume: player.volume });

  const display = (): RadioDisplay => {
    const s = STATION[player.station], { track, talk, signal, tuning } = player.showing;
    return { on: player.on, station: s.id, name: s.name, mhz: s.mhz.toFixed(1), signal, tuning, text: !player.on || tuning ? '' : talk && s.style === 'turns' ? s.presenter : track ? `${track.title} · ${track.by}` : s.presenter };
  };
  return {
    player, display, get state() { return dial(); },
    power: (on = !player.on) => player.power(on),
    tune(to) {
      if (to !== 'next' && to !== 'previous') return player.tune(to);
      if (!player.on) return player.power(true);
      player.tune(DIAL[(DIAL.findIndex((s) => s.id === player.station) + (to === 'next' ? 1 : DIAL.length - 1)) % DIAL.length].id);
    },
    setVolume(v) { player.volume = Math.max(0, Math.min(1, v)); }, hold: (p) => player.hold(p),
    update(sim, m = {}) {
      if (wake) { wake = false; player.power(true); }
      const now = player.time, speaking = !!m.speaking; if (speaking || m.busy) quietSince = now;
      player.update({ clock: sim.clock, weather: sim.weather.preset, flags: m.flags ?? {}, at: sim.cab, speed: Math.abs(sim.cab.speed), busy: !!m.busy, speaking });
      const r = requests.update(dial(), now - quietSince > 1.5, now); if (r) tell('remark', r);
      const d = display(), key = `${d.on}${d.station}${d.text}${d.tuning}`; if (key !== shown) { shown = key; tell('station', d); }
    },
    attach: (sim) => sim.on('thunder', (e) => player.lightning(e.distance)),
    boards: (who) => requests.board(who, player.time), alights: () => requests.alight(), asked: (want) => requests.asked(want, dial(), player.time),
    on(k, fn) { const set = ((fns[k] as Set<typeof fn> | undefined) ??= new Set() as never) as Set<typeof fn>; set.add(fn); return () => void set.delete(fn); },
    save: () => ({ ...dial(), heard: { ...heard } }), dispose: () => player.dispose(),
  };
}
/** Something a passenger says about the radio, for the subtitles and the voice files. */
export type { Line };
