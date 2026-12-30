/** The tide at London Bridge, in the words of a radio station. The river itself is in `src/sim/river`. */
import type { Clock } from '../../contracts';
import { CYCLE, EBB, hoursSinceHigh } from '../../sim/river/tide';
import type { Tide } from './format';

export { hoursSinceHigh };
export function tideAt(c: Pick<Clock, 'month' | 'day' | 'minutes'>): Tide {
  const h = hoursSinceHigh(c);
  if (h < 0.8 || h > CYCLE - 0.8) return 'high';
  return Math.abs(h - EBB) < 0.9 ? 'low' : h < EBB ? 'ebb' : 'flood';
}
