/** What the front page waits for (`FRONT_PIECES` in `src/map/pieces.ts`) is enough for it, and a map that arrives piece by piece gives the same streets as one that was there all along. */
import { beforeAll, describe, expect, it } from 'vitest';
import { NO_INPUT, type SimMap, type SimWorld } from '../../src/contracts';
import { FRONT, GameController } from '../../src/game';
import { tonightsRun } from '../../src/game/run';
import cues from '../../content/setpieces.json';
import { CORE, FRONT_PIECES, LIVELY, measureMap, measurePiece, openMap, Pieces, pieceName, pieceNamed, type PieceMade } from '../../src/map';
import { fileSource } from '../../src/map/node';
import { createPeople } from '../../src/sim/people';
import { createTraffic } from '../../src/sim/traffic';
import { MapEdge } from '../../src/sim/vehicle/edge';
import { createSimWorld } from '../../src/sim/world';
import { libraryOf, readContent } from '../../tools/story/files';

const src = fileSource(), library = libraryOf(readContent()); let squares: PieceMade[];
const core = async (): Promise<Awaited<ReturnType<typeof measureMap>>> => measureMap(await src(CORE));
beforeAll(async () => { const m = await core(), { pieces } = m.head; squares = await Promise.all(Array.from({ length: pieces[2] * pieces[3] }, async (_, k) => measurePiece(await src(pieceName(k, pieces)), k, m.head))); }, 60_000);
/** The game as `src/app/session.ts` puts it together. */
function begin(map: SimMap, seed: number, cab: { x: number; z: number; heading: number } = FRONT, storage = { get: (_: string): string | null => null, set: (_: string, __: string): void => {}, remove: (_: string): void => {} }): { world: SimWorld; game: GameController } {
  const world = createSimWorld({ map, seed, traffic: createTraffic, people: createPeople, cab, density: { traffic: 0, people: 0 } }), game = new GameController({ world, library, seed, storage }); Object.assign(world.density, { traffic: 1, people: 1 }); game.rehearse(); return { world, game };
}
const front = (p: Pieces): Pieces => { for (const n of FRONT_PIECES) p.put(pieceNamed(n), squares[pieceNamed(n)]); return p; };
const look = (w: SimWorld): number[] => [w.cab.x, w.cab.y, w.cab.z, ...w.vehicles.flatMap((v) => [v.id, v.x, v.y, v.z, v.heading]), ...w.peds.flatMap((p) => [p.id, p.x, p.y, p.z])];

describe('the first squares of the map', () => {
  it('are all that the front page asks for, and all that pressing start asks for', async () => {
    // With all of them here: which does anybody look at?
    const m = await core(), asked = new Set<string>(), pieces = new Pieces(m.head.pieces); squares.forEach((q, k) => pieces.put(k, q)); const get = pieces.get.bind(pieces); pieces.get = (k) => { asked.add(pieceName(k, m.head.pieces).slice(4, -4)); return get(k); };
    const { world } = begin(openMap(m, pieces), 7); for (let i = 0; i < 20 * 60; i++) world.step(NO_INPUT); expect([...asked].sort(), 'FRONT_PIECES in src/map/pieces.ts').toEqual([...FRONT_PIECES].sort());
    // With only these: nobody asks for another, which would be fetched with everything standing still, nor when the drive begins. Who waits at the other end of town stands at the kerb by the map of the streets alone.
    for (const seed of [7, 8]) { const few = front(new Pieces((await core()).head.pieces)), { game } = begin(openMap(await core(), few), seed); game.newGame(seed); for (let i = 0; i < 40 * 60; i++) game.tick(NO_INPUT); expect(few.missed).toBe(0); expect(game.view.state.phase).toBe('driving'); expect(game.inside.waiting!.peds).toHaveLength(game.inside.waiting!.people.length); }
  }, 60_000);

  it('are enough to carry on anywhere in town, once those within 900 m are here', async () => {
    const whole = new Pieces((await core()).head.pieces); squares.forEach((q, k) => whole.put(k, q)); const town = openMap(await core(), whole); let far = 0;
    for (const id of ['brick-lane', 'churton-street', 'grosvenor-square']) {
      const box = new Map<string, string>(), storage = { get: (k: string) => box.get(k) ?? null, set: (k: string, v: string) => void box.set(k, v), remove: (k: string) => void box.delete(k) }, { stop } = town.place(id), at = { x: stop.x, z: stop.z, heading: stop.heading };
      const a = begin(town, 5, FRONT, storage); a.game.newGame(5); a.world.placeCab(at.x, at.z, at.heading); for (let i = 0; i < 60; i++) a.game.tick(NO_INPUT); a.game.save();
      const m = await core(), p = new Pieces(m.head.pieces); for (const k of p.round(at.x, at.z, LIVELY)) p.put(k, squares[k]); const b = begin(openMap(m, p), 5, at, storage); expect(b.game.resume()).not.toBe(false); for (let i = 0; i < 600; i++) b.game.tick(NO_INPUT); expect(p.missed, id).toBe(0);
      const way = b.game.view.state.nav.route; if (way && !p.under(way)) far++;
    }
    expect(far).toBeGreaterThan(0); // the way to the booking leads over ground that is not here
  }, 60_000);

  it('have the heights of a way put right as soon as the ground is here, and about right until then', async () => {
    const m = await core(), few = front(new Pieces(m.head.pieces)), map = openMap(m, few), whole = new Pieces((await core()).head.pieces); squares.forEach((q, k) => whole.put(k, q)); const town = openMap(await core(), whole); let worst = 0;
    const ways = [{ x: -1900, z: -700 }, { x: 2600, z: -1500 }, { x: -700, z: 1500 }].map((to) => ({ few: map.graph.route({ x: 572, z: 334 }, to, 'cab')!, all: town.graph.route({ x: 572, z: 334 }, to, 'cab')! }));
    for (const w of ways) { expect(w.few.length).toBe(w.all.length); w.all.pts.forEach((y, i) => { if (i % 3 === 1) worst = Math.max(worst, Math.abs(y - w.few.pts[i])); else expect(w.few.pts[i]).toBe(y); }); } expect(worst).toBeGreaterThan(0); expect(worst).toBeLessThan(6); expect(few.missed).toBe(0);
    squares.forEach((q, k) => few.put(k, q)); for (const w of ways) expect([...w.few.pts]).toEqual([...w.all.pts]);
  }, 60_000);

  it('do not have to hold the gates at the edge of the map', async () => { 
    // Only the square of the gate itself is looked at, when somebody is there.
    const asked: number[] = [], m = await core(), few = new Pieces(m.head.pieces, (k) => { asked.push(k); return squares[k]; }), map = openMap(m, few), edge = new MapEdge(map, Float64Array.from(map.playable.flatMap((p) => [p.x, p.z]))), p = map.playable[0], find = edge as unknown as { find(): { x: number; y: number; z: number }[] }, gates = find.find(); expect(gates.length).toBeGreaterThan(20); expect(asked).toEqual([]);
    const g = gates.find((q) => few.of(q.x, q.z) >= 0)!; expect(Number.isFinite(g.y)).toBe(true); expect(asked.length).toBeLessThan(4); expect(asked).toContain(few.of(g.x, g.z)); edge.brake(p.x + 2000, 0, p.z + 2000, 0, 12, 0); expect(asked.length).toBeLessThan(4);
  }, 60_000);

  it('give the same streets while the rest is still arriving', async () => {
    const whole = new Pieces((await core()).head.pieces); squares.forEach((q, k) => whole.put(k, q)); const m = await core(), late = front(new Pieces(m.head.pieces)); // and nothing is fetched on the spot: whoever asks for a square that is not here throws
    /** Everybody but those who wait for us at the other end of town: they find the pavement when its square is here. */ const about = ({ world, game }: typeof a): number[] => { const far = new Set(game.inside.waiting?.peds); return look({ ...world, cab: world.cab, vehicles: world.vehicles, peds: world.peds.filter((p) => !far.has(p.id)) } as SimWorld); };
    const a = begin(openMap(await core(), whole), 11), b = begin(openMap(m, late), 11); expect(look(b.world)).toEqual(look(a.world)); let next = 0;
    for (let i = 0; i < 900; i++) { a.world.step(NO_INPUT); b.world.step(NO_INPUT); } expect(look(b.world)).toEqual(look(a.world)); expect(a.world.vehicles.length).toBeGreaterThan(10); expect(a.world.peds.length).toBeGreaterThan(30);
    a.game.newGame(11); b.game.newGame(11); for (let i = 0; i < 60 * 60; i++) { const go = { ...NO_INPUT, throttle: 0.6, steer: Math.sin(i / 300) * 0.05 }; a.game.tick(go); b.game.tick(go); if (i % 20 === 0 && next < late.count) late.put(next, squares[next++]); if (i % 600 === 0) expect(about(b)).toEqual(about(a)); }
    expect(look(b.world)).toEqual(look(a.world)); const x = a.world.map.graph, y = b.world.map.graph; for (const l of [0, 9000, 40_000, 61_000]) expect([...y.links[l].pts]).toEqual([...x.links[l].pts]);
  }, 60_000);

  it('are enough to say what Tonight’s Run is, on any day: nobody looks at the ground for it', async () => {
    const m = await core(), few = openMap(m, new Pieces(m.head.pieces)), all = new Pieces(m.head.pieces); squares.forEach((q, k) => all.put(k, q)); const whole = openMap(await core(), all); // without a single square
    for (const day of ['2026-12-25', '2027-01-01', '2027-02-14', '2027-07-30']) expect(tonightsRun(few, day)).toEqual(tonightsRun(whole, day));
    const { graph } = whole, a = { x: 572, z: 334 }, b = { x: -1900, z: -700 }, plain = graph.route(a, b, 'cab')!, flat = few.graph.route(a, b, 'cab', { flat: true })!, over = (p: Float32Array): number[] => [...p].filter((_, i) => i % 3 !== 1);
    expect({ ...flat, pts: over(flat.pts) }).toEqual({ ...plain, pts: over(plain.pts) }); expect(plain.length).toBeGreaterThan(2000);
  }, 60_000);

  it('say how high a road sign or a stall stands as soon as the ground is here as far as `reach`', async () => {
    const m = await core(), pieces = new Pieces(m.head.pieces, (k) => squares[k]), asked = new Set<number>(), get = pieces.get.bind(pieces); pieces.get = (k) => { asked.add(k); return get(k); };
    const world = createSimWorld({ map: openMap(m, pieces) }), streets = world.streets!; for (const c of cues) streets.set(c.id, true); let far = 0;
    for (const p of streets.active) { world.map.terrain(-5000, -4000); asked.clear(); expect(Number.isFinite(p.y)).toBe(true); const near = pieces.round(p.x, p.z, Math.max(12, p.reach!)); for (const k of asked) expect(near, p.id).toContain(k); if (asked.size && !pieces.round(p.x, p.z, 12).includes([...asked].at(-1)!)) far++; } expect(far).toBeGreaterThan(0);
  }, 60_000);

  it('are known to be here or not', async () => {
    const m = await core(), p = new Pieces(m.head.pieces), { x, z } = FRONT; expect(p.here(x, z, 10)).toBe(false); expect(p.whole).toBe(false); let came = false; const near = p.near(x, z, 640).then(() => { came = true; });
    for (const n of FRONT_PIECES.slice(1)) p.put(pieceNamed(n), squares[pieceNamed(n)]); await Promise.resolve(); expect(came).toBe(false); expect(p.here(x, z, 640)).toBe(false); p.put(pieceNamed(FRONT_PIECES[0]), squares[pieceNamed(FRONT_PIECES[0])]); await near; expect(p.here(x, z, 640)).toBe(true); expect(p.here(-2000, 0, 5)).toBe(false);
    expect(p.round(x, z, 640).every((k) => p.has(k))).toBe(true); expect(() => p.get(0)).toThrow('not here yet'); expect(p.of(x, z)).toBe(pieceNamed('8_6')); expect(p.of(1e5, 0)).toBe(-1); squares.forEach((q, k) => p.put(k, q)); expect(p.whole).toBe(true); await p.near(0, 0);
  });
});
