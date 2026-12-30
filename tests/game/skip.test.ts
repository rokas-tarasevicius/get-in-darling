import { describe, expect, it } from 'vitest';
import { NO_INPUT } from '../../src/contracts';
import { GameController } from '../../src/game';
import { createSimWorld } from '../../src/sim/world';
import { withStandIns } from '../../tools/bot/standins';
import { libraryOf, readContent } from '../../tools/story/files';
import { laterText } from '../../src/ui/format';
import { gridMap } from '../fixtures/gridMap';

const library = withStandIns(libraryOf(readContent()), true), map = gridMap(), box = (): { get(k: string): string | null; set(k: string, v: string): void; remove(k: string): void } => { const m = new Map<string, string>(); return { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v), remove: (k) => void m.delete(k) }; };

describe('from one receipt to the next booking', () => {
  it('knows while the receipt is up where the cab will be put, says so on the card, and names that street', () => {
    const g = new GameController({ world: createSimWorld({ map, seed: 3 }), library, storage: box(), seed: 3, today: () => '2026-12-27' }); g.newGame(1); let jumps = 0;
    for (let shift = 0; shift < 4 && !jumps; shift++) {
      const { cab } = g.world; for (let n = 0; n < 60 * 1200 && !g.view.state.reading; n++) {
        if (n % 120 === 0) { const { fare, waiting } = g.inside, to = fare?.phase === 'riding' && fare.trip ? fare.trip.leg : !fare && waiting ? { x: waiting.plan.from.x + Math.cos(waiting.plan.from.heading) * 2.1, z: waiting.plan.from.z + Math.sin(waiting.plan.from.heading) * 2.1, heading: waiting.plan.from.heading } : null; if (to && Math.hypot(cab.x - to.x, cab.z - to.z) > 6) g.world.placeCab(to.x, to.z, to.heading ?? cab.heading); }
        const c = g.view.state.story?.choices[0]; if (c && n % 60 === 0) g.choose(c.index); g.tick({ ...NO_INPUT, brake: 1, handbrake: true });
      }
      expect(g.view.state.reading).toBe(true); const to = g.ahead, waiting = g.inside.waiting!; let card: { from: string; to: string; line: string; place?: string } | null = null; const off = g.on('jump', (j) => { card = j; }); g.tearReceipt(); off();
      expect(g.ahead, 'only while somebody reads').toBeNull(); if (!to) { expect(card).toBeNull(); continue; }
      jumps++; expect({ x: cab.x, z: cab.z }).toEqual({ x: expect.closeTo(to.x, 3), z: expect.closeTo(to.z, 3) }); expect(card).toMatchObject({ place: waiting.plan.from.name }); const at = map.graph.nearestEdge(cab.x, cab.z)!; expect(g.view.state.nav.street).toBe(map.graph.names[map.graph.edges[at.edge]!.name]);
    } expect(jumps).toBe(1);
  });
  it('says how much later it is as somebody would', () => { expect([3, 10, 15, 22, 30, 45, 60, 90, 120, 203, 700, 1439].map(laterText)).toEqual(['A few minutes later', 'Ten minutes later', 'A quarter of an hour later', 'Twenty minutes later', 'Half an hour later', 'Three quarters of an hour later', 'An hour later', 'An hour and a half later', 'Two hours later', 'Three hours later', 'Twelve hours later', 'Half a day later']); });
});
