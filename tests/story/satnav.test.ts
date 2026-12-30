import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseGoal, parseHeader } from '../../src/story/format';
import { compileRide } from '../../tools/story/compile';

const prelude = readFileSync('content/drive.ink', 'utf8'), HEAD = '# title: T\n# month: 1\n# shift: night\n# order: 1\n# time: 22:00\n# passengers: crystal\n# pickup: a\n# dropoff: b\n# minutes: 3\n';

describe('what the sat-nav said', () => {
  it('has the last word on the receipt', () => { const { header, problems } = parseHeader('t', `${HEAD}# satnav: By Russell Square.\n`); expect(problems).toEqual([]); expect(header.ride.satnav).toBe('By Russell Square.'); });
  it('is something to beat', () => { expect(parseGoal('beat-satnav He says you never will')).toEqual({ kind: 'beat-satnav', text: 'He says you never will' }); });
  it('is something to ask about on the way, and nothing has to react to anybody else', () => {
    const c = compileRide('t', `${HEAD}Crystal: Are we winning?\n{ beating_satnav():\n    Crystal: We are.\n- else:\n    Crystal: We are not.\n}\n-> arriving\n=== arriving ===\nCrystal: Here.\n-> kerb\n=== kerb ===\nCrystal: Ta.\n-> END\n`, prelude);
    expect(c.problems.filter((p) => p.level === 'error')).toEqual([]);
  });
});
describe('somebody to follow', () => {
  it('is ordinary traffic', () => { expect(parseGoal('follow cab Follow that cab')).toEqual({ kind: 'follow', vehicle: 'cab', text: 'Follow that cab' }); expect(parseGoal('follow bus Follow that bus')).toMatchObject({ vehicle: 'bus' }); });
  it('can be a bus with its number', () => { expect(parseGoal('follow bus-n11 It is on the N11')).toEqual({ kind: 'follow', vehicle: 'bus', number: 'N11', text: 'It is on the N11' }); expect(parseGoal('follow bus-73 Follow that bus')).toMatchObject({ number: '73' }); });
  it('can also be behind us: a car, or whatever it says', () => { expect(parseGoal('lose-tail Lose him, driver')).toEqual({ kind: 'lose-tail', text: 'Lose him, driver' }); expect(parseGoal('lose-tail cab He is still there')).toEqual({ kind: 'lose-tail', vehicle: 'cab', text: 'He is still there' }); });
  it('is something that drives on a road', () => { for (const g of ['follow boat Follow that boat', 'follow cab-11 Follow that cab', 'follow bus']) expect(typeof parseGoal(g)).toBe('string'); });
});
