import { describe, expect, it } from 'vitest';
import { createPeople } from '../../src/sim/people';
import type { Person } from '../../src/sim/people/person';
import { createTraffic } from '../../src/sim/traffic';
import { createSimWorld } from '../../src/sim/world';
import { gridMap } from '../fixtures/gridMap';

describe('children', () => {
  const map = gridMap(), out = (weekday: number, minutes: number, month = 5): { children: number; alone: number; all: number } => {
    let children = 0, alone = 0, all = 0; for (const seed of [1, 2, 3]) { const w = createSimWorld({ map, seed, cab: map.place('museum').stop, clock: { month, day: 12, weekday, minutes }, density: { traffic: 0.2, people: 1 }, traffic: createTraffic, people: createPeople }); for (let i = 0; i < 30; i++) w.step({ throttle: 0, brake: 1, steer: 0, handbrake: true } as never); for (const p of w.peds as readonly Person[]) { all++; if (p.underTen) { children++; if (!p.lead && p.site < 0) alone++; } } } return { children, alone, all };
  };
  it('are out with somebody on a Saturday afternoon and after school, and in bed at midnight', () => {
    const saturday = out(6, 14 * 60), school = out(2, 16 * 60), lesson = out(2, 11 * 60), night = out(5, 30);
    expect(saturday.children).toBeGreaterThan(8); expect(saturday.children / saturday.all).toBeLessThan(0.25); expect(saturday.alone).toBe(0); expect(school.children).toBeGreaterThan(lesson.children); expect(night.children).toBe(0);
  });
});
