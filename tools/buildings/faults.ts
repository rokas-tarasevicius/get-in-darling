import type { Card, CardFile } from '../../src/contracts/card';
import type { TileData } from '../../src/contracts/tile';
import { applyCards, cardOf } from '../../src/view/city/build/card';
import { buildBuilding, buildPlain, type RoomLib } from '../../src/view/city/build/building';
import { TextPage } from '../../src/view/city/build/shop';
import { Geo } from '../../src/view/city/kit/geo';

/** Triangles a card may cost near, in the middle distance and far away. A tower of fifty floors with balconies all round stays below. */
export const MOST = [160_000, 60_000, 16_000] as const;
/** Near by every part is drawn by itself, and only within some sixty metres: there a part has a limit of its own, and the whole a generous one. */ const NEAR = { part: 200_000, all: 700_000 };
const round = (r: ArrayLike<number>): number => { let l = 0; const n = r.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n; l += Math.hypot(r[j * 2] - r[i * 2], r[j * 2 + 1] - r[i * 2 + 1]); } return l; };
const lib: RoomLib = { byKind: {}, avg: [[.3, .2, .1]] }, area = (r: ArrayLike<number>): number => { let a = 0; const n = r.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n; a += r[i * 2] * r[j * 2 + 1] - r[j * 2] * r[i * 2 + 1]; } return Math.abs(a) / 2; };

/** What is wrong with a card, in words; empty when the game can build it. */
export function cardFaults(c: Card, t: TileData): string[] {
  const out: string[] = [], say = (s: string): void => { out.push(`card ${c.id} (${c.name ?? 'no name'}): ${s}`); }, old = t.buildings.filter((b) => c.of.includes(b.id)); if (!old.length) return [`card ${c.id} (${c.name ?? 'no name'}): none of its pieces ${c.of.slice(0, 4).join(' ')} is in this tile`];
  let x = 0, z = 0; for (const b of old) { x += b.rings[0][0] / old.length; z += b.rings[0][1] / old.length; }
  for (const [k, p] of c.parts.entries()) {
    if (p.piece === undefined && !(p.ring && p.ring.length >= 6 && p.ring.length % 2 === 0)) say(`part ${k} has no outline`); if (p.piece !== undefined && !old.some((b) => b.id === p.piece)) say(`part ${k} is piece ${p.piece}, which is not one of its own`);
    if (p.ring) { if (area(p.ring) < 1) say(`part ${k} has no area`); for (let i = 0; i < p.ring.length; i += 2) if (!(Math.hypot(p.ring[i] - x, p.ring[i + 1] - z) < 700)) { say(`part ${k} lies far from its building`); break; } }
    if (!(p.top > (p.base ?? 0) + 1.5) || p.top > 340) say(`part ${k} goes from ${p.base ?? 0} to ${p.top} m`); for (const l of [p.look, ...Object.values(p.sides ?? {})]) if (l && !c.looks[l]) say(`part ${k}: no face "${l}"`);
  }
  for (const s of c.over ?? []) if (!/^\d+\/\d+$/.test(s) || !c.of.includes(+s.split('/')[0])) say(`over ${s}: that is no front of this building`);
  if (out.length || !c.parts.length) return out; const now = applyCards(t, { v: 1, tile: `${t.i}_${t.j}`, cards: [c] }), own = now.buildings.filter((b) => cardOf(b)?.card === c), page = new TextPage(0); if (own.length !== c.parts.length) say(`${c.parts.length - own.length} of its parts got lost`);
  for (const lod of [0, 1, 2] as const) { const g = new Geo(16384); let part = 0; for (const b of own) { const was = g.ni; buildBuilding(g, lod, b, { ox: t.i * 256, oz: t.j * 256, page, glows: [], lib, slot: 1 }); part = Math.max(part, (g.ni - was) / 3); } let most = lod === 0 ? (part > NEAR.part ? MOST[0] : NEAR.all) : MOST[lod] * Math.max(1, own.length / 6, own.reduce((a, b) => a + round(b.rings[0]), 0) / 400); if (g.ni / 3 > most) { const bare = new Geo(16384); for (const b of old) buildBuilding(bare, lod, b, { ox: t.i * 256, oz: t.j * 256, page, glows: [], lib, slot: 1 }); most = Math.max(most, (bare.ni / 3) * 1.6); /* Somerset House is large with or without a card */ } if (g.ni / 3 > most) say(`${Math.round(g.ni / 3)} triangles at level ${lod}, ${Math.round(most)} are allowed`); if (!g.ni) say('nothing is drawn'); for (let k = 0; k < g.nv * 3; k++) if (!Number.isFinite(g.pos[k])) { say('a corner lies nowhere'); break; } }
  return out;
}
/** A whole file: every card by itself, then all of them together as the far city draws them. */
export function fileFaults(f: CardFile, t: TileData): string[] {
  const seen = new Map<number, number>(), out = f.cards.flatMap((c) => cardFaults(c, t)); for (const c of f.cards) for (const id of c.of) { if (seen.has(id)) out.push(`piece ${id} is on two cards, ${seen.get(id)} and ${c.id}`); seen.set(id, c.id); }
  if (!out.length && !buildPlain(applyCards(t, f)).index.length) out.push('the far city is empty'); return out;
}
