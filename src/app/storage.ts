import { BEFORE, SLUG } from '../contracts/name';
import type { SaveStorage } from '../game';

type Box = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export interface Keeper extends SaveStorage { /** What is written stays after the page closes. */ readonly kept: boolean; /** Nothing is written from now on: the log book belongs to another tab. */ close(): void }

/** Kept by a private window, or by a browser that has storage switched off, for as long as the page is open. */
function memory(): Box { const m = new Map<string, string>(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }; }

/** The browser's storage if it lets us in, and otherwise memory. A full one still throws on `set`, because the game wants to know. */
export function openStorage(find: () => Box | null | undefined = () => globalThis.localStorage): Keeper {
  let box: Box = memory(), kept = false, shut = false;
  try { const real = find(), probe = `${SLUG}.probe`; if (real) { real.getItem(probe); kept = true; box = real; } } catch { /* Not allowed to look. */ }
  // Room is a different matter from permission: a full box is still worth reading.
  return { kept, get: (k) => box.getItem(k), set: (k, v) => { if (!shut) box.setItem(k, v); }, remove: (k) => { if (!shut) box.removeItem(k); }, close: () => { shut = true; } };
}

/**
 * The game had other names once, and what a browser keeps for us carries the name: saves, settings, keys, the radio. Everything moves to the new one, before anybody
 * looks for it, the latest of the old names first. What is there under the new name already stays, and if there is no room nothing is lost: it stays where it was.
 */
export function bringOver(find: () => (Box & Pick<Storage, 'key' | 'length'>) | null | undefined = () => globalThis.localStorage): number {
  let moved = 0;
  try {
    const box = find(); if (!box) return 0; const keys = Array.from({ length: box.length }, (_, i) => box.key(i)).filter((k) => k !== null);
    for (const old of [...BEFORE].reverse()) for (const k of keys) {
      if ((!k.startsWith(`${old}-`) && !k.startsWith(`${old}.`)) || (SLUG.startsWith(old) && k.startsWith(SLUG))) continue; const to = SLUG + k.slice(old.length), v = box.getItem(k); if (v === null || box.getItem(to) !== null) continue;
      try { box.setItem(to, v); box.removeItem(k); moved++; } catch { /* No room for both at once. */ box.removeItem(k); try { box.setItem(to, v); moved++; } catch { box.setItem(k, v); } }
    }
  } catch { /* Not allowed to look. */ }
  return moved;
}

/** Where the cab was last seen, `[x, z, in the rain]`, so that its streets can be fetched first next time. */
export const WHERE = `${SLUG}.where`;

/** It was raining when we last saw the cab: then there are drops on the glass while the street arrives. */
export function leftInRain(): boolean { try { return (JSON.parse(localStorage.getItem(WHERE) ?? '[]') as number[])[2] === 1; } catch { return false; } }

/** A small note to ourselves for after a reload. */
export const note = {
  leave(key: string, value: string): void { try { sessionStorage.setItem(`${SLUG}.${key}`, value); } catch { /* Then the reload starts from the front page. */ } },
  take(key: string): string | null { try { const k = `${SLUG}.${key}`, v = sessionStorage.getItem(k); sessionStorage.removeItem(k); return v; } catch { return null; } },
};
