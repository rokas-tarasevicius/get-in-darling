/** The people in the hut, each a picture of our own figure in their own place (`tools/assets/people/hut.mjs`). */
import places from './hut/places.json';

const PICTURES = import.meta.glob<string>('./hut/*.webp', { eager: true, query: '?url', import: 'default' });
/** From the hatch to the bench beside us, so those in front cover those behind. */
const DEPTH = ['counter', 'seat-5', 'seat-4', 'seat-3', 'seat-2'];
type Place = [seat: string, left: number, top: number, width: number, height: number];
const placeOf = (id: string): Place | undefined => (Object.hasOwn(places, id) ? (places as unknown as Record<string, Place>)[id] : undefined);

export interface Seated { id: string; src: string; style: { left: string; top: string; width: string; height: string } }
/** Whoever talks has their place for certain; after them, first come, first served. */
export function company(room: readonly string[], speaker?: string): Seated[] {
  const taken = new Map<string, string>(); for (const id of [speaker, ...room]) { const p = id && placeOf(id); if (p && !taken.has(p[0])) taken.set(p[0], id); }
  // Somebody who only shares the place of one who is in for the whole scene stays a voice with a photograph, or the two would swap with every line.
  for (const id of room) { const p = placeOf(id); if (p && speaker && !room.includes(speaker) && taken.get(p[0]) === speaker) taken.set(p[0], id); }
  return DEPTH.flatMap((seat) => { const id = taken.get(seat); if (!id) return []; const [, x, y, w, h] = placeOf(id)!; return [{ id, src: PICTURES[`./hut/${id}.webp`], style: { left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` } }]; });
}
/** The small photograph beside what somebody says. */
export const face = (id: string): string | undefined => PICTURES[`./hut/${id}-face.webp`];
