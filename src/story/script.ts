import type { Character, PlaceKind, Ride } from '../contracts';
import { parsePause, splitSpeaker, type Cast, type Header, type PauseUntil, type ScriptKind } from './format';

/**
 * Average seconds of talk and of written silence still to come, up to the next place the story has to wait: a stop on the way or a gate.
 * Everything a writer marked as spare is left out. Keys are knots (from their start), line ids (from the end of that line), `@place`
 * (from when the cab has pulled up there) and the gates. `near` is the same, up to the next landmark the story wants to be at.
 */
export interface Left { talk: number; quiet: number; /** Ends at a stop on the way, not at a gate. */ stop?: boolean; near?: { place: string; talk: number; quiet: number }; /** On `@place`: how many times somebody gets in or out before the story needs the road again. */ doors?: number }
export type Pace = Record<string, Left>;
/** A compiled ride: what the game loads. */
export interface RideScript { kind: ScriptKind; hail?: Header['hail']; scene?: Header['scene']; ride: Ride; keeps: string[]; cast: Cast; about: string; knots: string[]; /** Answers that are something you do, written in square brackets. */ actions: string[]; pace: Pace; /** Changes when the words do. */ hash: string; /** Compiled Ink, as JSON text. */ ink: string }
/** `places`: doors the words need that the map has no name for, from `content/places.json`: easting and northing, and the street to stop on. */
export interface Library { rides: RideScript[]; hails: RideScript[]; scenes: RideScript[]; characters: Record<string, Character>; places?: { id: string; name: string; kind: PlaceKind; area: string; at: [number, number]; street: string }[] }
export const emptyLibrary = (): Library => ({ rides: [], hails: [], scenes: [], characters: {} });
// The same script is scanned for stops, scenery and passenger requests on every reload.
const pauses = new WeakMap<Pick<RideScript, 'ink'>, { ink: string; list: PauseUntil[] }>();
/** Everything the story ever waits for, read out of the compiled words. */
export function waitsIn(s: Pick<RideScript, 'ink'>): PauseUntil[] {
  const old = pauses.get(s); if (old?.ink === s.ink) return old.list;
  const out: PauseUntil[] = [];
  for (const m of s.ink.matchAll(/"\^((?:[^"\\]|\\.)*)"/g)) { const text = m[1].trim(); if (!/\.{3}|…/.test(text)) continue; const p = parsePause(splitSpeaker(text)?.words ?? text); if (p) out.push(p.until); }
  pauses.set(s, { ink: s.ink, list: out }); return out;
}
/** Places on the way where the cab has to pull up. */
export const stopsIn = (s: Pick<RideScript, 'ink'>): string[] => [...new Set(waitsIn(s).flatMap((u) => (u.kind === 'at' ? [u.place] : [])))];
