import type { Performance } from '../people/acting';

/** The head and eyes turn by different amounts, both measured relative to
 * the seat. The two front tip-ups face inwards. */
export function lookAngle(x: number, z: number, facing: number, atX: number, atZ: number) {
  const a = Math.atan2(atX - x, atZ - z) - facing;
  return Math.max(-1.36, Math.min(1.36, Math.atan2(Math.sin(a), Math.cos(a))));
}

export function listenerTarget(
  index: number,
  count: number,
  speaker: number,
  performance: Performance,
  time: number,
  pair: ReturnType<typeof company> = 'strangers'
) {
  if (count < 2 || performance.gaze || performance.emotion === 'asleep' || performance.emotion === 'sick') return -1;
  if (pair === 'familiar' && Math.sin(time * 0.56) < 0.48) return -1;
  if (pair === 'close' && index < 2 && Math.sin(time * 0.59) > -0.55) return 1 - index;
  if (speaker >= 0) return index === speaker ? -1 : speaker;
  // In the pause between lines two people can catch one another's eye.
  return count === 2 && Math.sin(time * 0.84) > 0.34 ? 1 - index : -1;
}

/** How often a pair meet one another's eyes while neither is talking.
 * The examiner still checks the road even when Laurie is speaking. */
export function company(ids: readonly string[], month: number) {
  const pair = (a: string, b: string) => ids.includes(a) && ids.includes(b);
  if (pair('laurie', 'prewitt')) return month === 12 ? 'reunited' : 'familiar';
  if (
    pair('dani', 'cal') ||
    pair('ollie', 'hamish') ||
    pair('sylvia', 'walter') ||
    pair('hand-holder-one', 'hand-holder-two') ||
    (pair('jonty', 'bex') && month < 4)
  )
    return 'close';
  if (
    pair('sheila', 'geoff') ||
    pair('deacon', 'marcia') ||
    pair('marseille', 'solange') ||
    pair('jonty', 'bex') ||
    pair('gerald', 'daphne') ||
    pair('rumana', 'yusuf')
  )
    return 'familiar';
  return 'strangers';
}
