/**
 * Saves. The page passes in somewhere to keep text (localStorage in a browser, a Map in tests) and this decides what goes there.
 * Two copies are kept, each with a checksum, so a save cut off half way loses minutes and not a year.
 */
import { FOLLOW, hash } from '../story';
import type { Half } from './calendar';
import type { FarePlan, FareState } from './fare';
import { newLife, type Bill, type Life } from './life';
import type { StreetsSave } from './streets';
import { BEFORE, SLUG } from '../contracts/name';

export interface SaveStorage { get(key: string): string | null; set(key: string, value: string): void; remove(key: string): void }
export interface ShiftSave {
  mode: 'story' | 'cruise'; month: number; half: Half; /** Story slots finished. */ slot: number; /** The next booking has been put back to this minute of the shift. */ booked?: number; stage: 'looking' | 'fare' | 'home'; takings: number; tips: number; fares: number; satnavBeaten: number;
  cab: { mirrorUp?: boolean; lightsOff?: boolean; heat?: boolean; x: number; /** Which level, where one road runs below another. Older saves do not say. */ y?: number; z: number; heading: number }; clock: { folded?: boolean; month: number; day: number; weekday: number; minutes: number }; weather: string; fare: FareState | null; /** People at the kerb with an arm up, by the name of what they have to say. */ arms?: { plan: Omit<FarePlan, 'script'>; script: string | null; left: number }[]; seconds: number; learned: number; letters: number; receipts: number;
}
export interface SaveData { ending?: 'credits' | 'january'; version: number; /** Counts up with every save. */ n: number; seed: number; life: Life; streets: StreetsSave; shift: ShiftSave | null; /** Where we are when not driving. */ at: 'title' | 'hut' | 'driving' | 'year-end'; /** The next chapter, once chosen or when only one is left. */ month: number; settings: Record<string, string | number | boolean>; /** The day it was written, where the player is. */ when: string; /** The hut as it was left. */ rest: { before?: Half; scene?: { id: string; saved: string }; clock: ShiftSave['clock']; weather: string; bills: Bill[]; /** Eaten, and sat down with. */ had: string[] } | null }
export const SAVE_VERSION = 2;
const BROKEN = `${SLUG}-broken`, /** What a log book begins with: the name of the game, and which way it is written. */ prefixOf = (slug: string): string => `${slug.replace(/[^a-z0-9]/gi, '').toUpperCase()}1:`, PREFIX = prefixOf(SLUG);
/** Where saves live. `auto` looks after itself; the rest are the player's to write over. */
export const SLOTS = ['auto', 'a', 'b', 'c'] as const;
export type Slot = string;

/** Brings an older save up to date, one step at a time. `MIGRATE[1]` turns version 1 into version 2. */
const MIGRATE: Record<number, (old: Record<string, unknown>) => Record<string, unknown>> = {
  // The time to beat was called something else, and people at the kerb could be waiting for somebody else. The numbers mean the same.
  1: (old) => {
    const each = (v: unknown, fn: (o: Record<string, unknown>) => void): void => { for (const o of Array.isArray(v) ? v : isObject(v) ? Object.values(v) : []) if (isObject(o)) fn(o); };
    const called = (o: unknown, ending: string): void => { if (!isObject(o)) return; const k = Object.keys(o).find((x) => x.endsWith(ending) && x !== `satnav${ending}`); if (k) { o[`satnav${ending}`] ??= o[k]; delete o[k]; } };
    const { life, shift } = old, fare = isObject(shift) ? shift.fare : null;
    if (isObject(life)) {
      each(life.rides, (r) => called(r, 'Seconds')); each(life.runs, (r) => called(r, 'Seconds')); each(life.chapters, (c) => called(c, 'Beaten')); called(life.stats, 'Beaten');
      const known: object = newLife(); for (const k of Object.keys(life)) if (Array.isArray(life[k]) && !(k in known)) delete life[k];
    }
    called(shift, 'Beaten');
    if (isObject(fare)) {
      fare.said = isObject(fare.said) ? fare.said : Object.values(fare).find((v) => isObject(v) && 'metres' in v && 'seconds' in v && Object.keys(v).length === 2) ?? { seconds: null, metres: 0 };
      each(fare.aims, (g) => { if (typeof g.kind === 'string' && g.kind.startsWith('beat-')) g.kind = 'beat-satnav'; if (g.kind === 'follow' && !FOLLOW.includes(String(g.vehicle))) g.vehicle = 'cab'; });
    }
    return old;
  },
};
export const newSave = (seed: number): SaveData => ({ version: SAVE_VERSION, n: 0, seed, life: newLife(), streets: { map: '', edges: '', names: [] }, shift: null, at: 'title', month: 1, settings: {}, when: '', rest: null });
/** Every cab has a plate, and it never changes. */
export function plateOf(seed: number): string { let n = (Math.imul(seed ^ 0x5bd1e995, 48271) >>> 0) || 1; const L = 'ABCDEFGHJKLMNOPRSTUVWXYZ', pick = (k: number): number => { n = (Math.imul(n, 1103515245) + 12345) >>> 0; return (n >>> 8) % k; }; return `L${L[pick(24)]}${['23', '73', '24', '74', '25', '75', '26', '76'][pick(8)]} ${L[pick(24)]}${L[pick(24)]}${L[pick(24)]}`; }

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
/** Fills holes from a fresh save and drops anything of the wrong type, so nothing after this has to wonder. */
function mend<T>(value: unknown, like: T): T {
  if (Array.isArray(like)) return (Array.isArray(value) ? value : like) as T;
  if (isObject(like)) { if (!isObject(value)) return like; const keys = Object.keys(like); if (!keys.length) return value as T; const out: Record<string, unknown> = { ...value }; for (const k of keys) out[k] = mend(value[k], (like as Record<string, unknown>)[k]); return out as T; }
  if (like === null) return (value ?? null) as T;
  return (typeof value === typeof like && (typeof value !== 'number' || Number.isFinite(value)) ? value : like) as T;
}
const wrap = (d: SaveData): string => { const body = JSON.stringify(d); return `${hash(body)}${body}`; };
/** Reads one copy. Null if it is missing, cut short, tampered with or from a newer game. */
export function open(text: string | null): SaveData | null {
  if (!text || text.length < 20) return null;
  const body = text.slice(7);
  if (hash(body) !== text.slice(0, 7)) return null;
  try {
    let v = JSON.parse(body) as Record<string, unknown>;
    if (!isObject(v) || typeof v.version !== 'number' || v.version > SAVE_VERSION) return null;
    while ((v.version as number) < SAVE_VERSION) { const step = MIGRATE[v.version as number]; if (!step) return null; v = { ...step(v), version: (v.version as number) + 1 }; }
    const d = mend(v, newSave(typeof v.seed === 'number' ? v.seed : 1));
    d.shift = isShift(v.shift) ? (v.shift as unknown as ShiftSave) : null;
    d.month = Math.min(12, Math.max(1, Math.round(d.month)));
    if (d.at === 'driving' && !d.shift) d.at = 'hut';
    if (!isObject(d.rest) || !isObject(d.rest.clock) || !Array.isArray(d.rest.bills) || !Array.isArray(d.rest.had)) d.rest = null;
    return d;
  } catch { return null; }
}
const isShift = (v: unknown): boolean => isObject(v) && typeof v.month === 'number' && (v.half === 'day' || v.half === 'night') && isObject(v.cab) && Number.isFinite((v.cab as Record<string, unknown>).x) && Number.isFinite((v.cab as Record<string, unknown>).z) && isObject(v.clock) && typeof v.slot === 'number';

export interface Loaded { data: SaveData | null; /** What to tell the player: all well, went back to the copy before, or could not be read. */ state: 'new' | 'ok' | 'older' | 'lost' }
export class SaveBox {
  private turn = 0; private readonly a: string; private readonly b: string;
  constructor(private readonly store: SaveStorage, slot: Slot = 'auto') { const base = `${SLUG}-${slot}`; this.a = `${base}-a`; this.b = `${base}-b`; }
  private read(key: string): string | null { try { return this.store.get(key); } catch { return null; } }
  load(): Loaded {
    const ta = this.read(this.a), tb = this.read(this.b), a = open(ta), b = open(tb);
    if (!ta && !tb) return { data: null, state: 'new' };
    const best = a && b ? (a.n >= b.n ? a : b) : a ?? b;
    if (!best) { try { this.store.set(BROKEN, ta ?? tb ?? ''); } catch { /* full */ } return { data: null, state: 'lost' }; }
    this.turn = best === a ? 1 : 0; // write over the other one next
    return { data: best, state: (ta && !a) || (tb && !b) ? 'older' : 'ok' };
  }
  /** False if there is no room or storage is switched off: the game carries on without. */
  save(d: SaveData): boolean { d.n++; try { this.store.set(this.turn ? this.b : this.a, wrap(d)); this.turn ^= 1; return true; } catch { return false; } }
  clear(): void { for (const k of [this.a, this.b]) try { this.store.remove(k); } catch { /* nothing to clear */ } this.turn = 0; }
}

// ---- As text, to paste into another browser

const toBytes = (s: string): Uint8Array => { const out: number[] = []; for (const ch of s) { const c = ch.codePointAt(0)!; if (c < 128) out.push(c); else if (c < 2048) out.push(192 | (c >> 6), 128 | (c & 63)); else if (c < 65536) out.push(224 | (c >> 12), 128 | ((c >> 6) & 63), 128 | (c & 63)); else out.push(240 | (c >> 18), 128 | ((c >> 12) & 63), 128 | ((c >> 6) & 63), 128 | (c & 63)); } return Uint8Array.from(out); };
const fromBytes = (b: Uint8Array): string => { const parts: string[] = []; for (let i = 0; i < b.length; ) { const c = b[i++]; parts.push(String.fromCodePoint(c < 128 ? c : c < 224 ? ((c & 31) << 6) | (b[i++] & 63) : c < 240 ? ((c & 15) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63) : ((c & 7) << 18) | ((b[i++] & 63) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63))); } return parts.join(''); };
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export function exportText(d: SaveData): string { const b = toBytes(wrap(d)), out: string[] = [PREFIX]; for (let i = 0; i < b.length; i += 3) { const n = (b[i] << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0); out.push(ABC[n >> 18], ABC[(n >> 12) & 63]); if (i + 1 < b.length) out.push(ABC[(n >> 6) & 63]); if (i + 2 < b.length) out.push(ABC[n & 63]); } return out.join(''); }
export function importText(text: string): SaveData | null {
  const t = text.replace(/\s+/g, ''); const own = [SLUG, ...BEFORE].map(prefixOf).find((p) => t.startsWith(p)); if (!own) return null;
  const s = t.slice(own.length), out: number[] = [];
  for (let i = 0; i < s.length; i += 4) { const v = [0, 1, 2, 3].map((k) => (i + k < s.length ? ABC.indexOf(s[i + k]) : 0)); if (v.some((x) => x < 0)) return null; const n = (v[0] << 18) | (v[1] << 12) | (v[2] << 6) | v[3], left = Math.min(4, s.length - i); if (left > 1) out.push((n >> 16) & 255); if (left > 2) out.push((n >> 8) & 255); if (left > 3) out.push(n & 255); }
  try { return open(fromBytes(Uint8Array.from(out))); } catch { return null; }
}
