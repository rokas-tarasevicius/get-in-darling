import { describe, expect, it } from 'vitest';
import { settle, type Box, type Spot } from '../../src/ui/hud/rim';

const room = { side: 24, up: 42, down: 22 }, W = 844, H = 390, map: Box = { x: 12, y: 5, w: 130, h: 90 }, card: Box = { x: 12, y: 100, w: 190, h: 60 }, mirror: Box = { x: 260, y: 5, w: 320, h: 80 };
const box = (s: Spot): Box => ({ x: s.x - room.side, y: s.y - room.up, w: room.side * 2, h: room.up + room.down }), over = (a: Box, b: Box): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

describe('marks on the rim', () => {
  it('stand apart from each other and off the map, the card and the mirror, however many come from one side', () => {
    const at = settle(Array.from({ length: 5 }, () => ({ x: 46, y: 150 })), [], [map, card, mirror], room, W, H);
    at.forEach((a, i) => { for (const b of [map, card, mirror]) expect(over(box(a), b)).toBe(false); at.slice(i + 1).forEach((b) => expect(over(box(a), box(b))).toBe(false)); expect(a.x).toBeLessThan(W / 2); expect(a.y + room.down).toBeLessThanOrEqual(H); });
  });
  it('stay where they are when nothing is in the way', () => { expect(settle([{ x: 798, y: 200 }], [], [map, card, mirror], room, W, H)).toEqual([{ x: 798, y: 200 }]); });
  it('do not hop to and fro', () => { const one = settle([{ x: 46, y: 150 }], [], [map, card], room, W, H), two = settle([{ x: 46, y: 141 }], one, [map, card], room, W, H); expect(two).toEqual(one); expect(settle([{ x: 798, y: 200 }], one, [map, card], room, W, H)).toEqual([{ x: 798, y: 200 }]); });
  it('are still there when there is no room at all', () => { expect(settle([{ x: 46, y: 150 }], [], [{ x: 0, y: 0, w: W, h: H }], room, W, H)).toEqual([{ x: 46, y: 150 }]); });
});
