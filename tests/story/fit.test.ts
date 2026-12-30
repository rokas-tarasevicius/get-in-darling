import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { RideTrigger } from '../../src/contracts';
import { StoryRide, speakingTime, stopsIn, type Order, type RideDrive, type RideOptions, type RideScript } from '../../src/story';
import { compileRide } from '../../tools/story/compile';

// Everything here once went wrong.
const prelude = readFileSync('content/drive.ink', 'utf8'), HEAD = '# title: T\n# month: 1\n# shift: night\n# order: 1\n# time: 22:00\n# passengers: crystal, terry\n# pickup: a\n# dropoff: b\n# minutes: 3\n# via: bank\n';
const make = (body: string): RideScript => { const c = compileRide('t', HEAD + body, prelude); expect(c.problems.filter((p) => p.level === 'error')).toEqual([]); return c.script!; };
const no = (): boolean => false;
/** A road of `length` seconds with a stop and a sight on it, driven at exactly the pace it promises. */
class Road {
  t = 0; parked: string | null = null; people = new Set(['crystal', 'terry']);
  constructor(readonly length: number, readonly o: { stop?: [string, number]; sight?: [string, number] } = {}) {}
  get drive(): RideDrive {
    const end = (): number => (this.o.stop && this.stopDone < 1 ? this.o.stop[1] : this.length), at = (): boolean => this.t >= this.length;
    return { secondsLeft: () => Math.max(0, end() - this.t), progress: () => Math.min(1, this.t / this.length), atKerb: at, waiting: no, at: (p) => this.o.stop?.[0] === p && this.t >= this.o.stop[1], near: (p) => this.o.sight?.[0] === p && Math.abs(this.t - this.o.sight[1]) < 6, ahead: (p) => this.o.sight?.[0] === p && this.t < this.o.sight[1], secondsTo: (p) => (this.o.sight?.[0] === p && this.t < this.o.sight[1] ? this.o.sight[1] - this.t : null), beenPast: (p) => this.o.sight?.[0] === p && this.t > this.o.sight[1], onRoad: no, busy: no, stopped: at, stuck: no, lost: no, late: no, mph: () => 20, comfort: () => 0.9, rough: no, raining: no, snowing: no, foggy: no, hot: no, dark: () => true, satnav: no, beatingSatnav: () => true, month: () => 1, goingTo: no, aboard: (w) => this.people.has(w), fare: () => 9, winning: no };
  }
  stopDone = 0;
}
function rig(script: RideScript, road: Road, o: Partial<RideOptions> = {}) {
  const orders: { t: number; o: Order }[] = [], log: { t: number; text: string }[] = []; let last = '';
  const base: RideOptions = { drive: road.drive, seed: 1, order: (x) => { orders.push({ t: road.t, o: x }); if (x.kind === 'gets_in') { road.people.add(x.who); road.stopDone = 1; } if (x.kind === 'gets_out') road.people.delete(x.who); } };
  // Not a spread: settings are getters, and have to stay that way.
  const ride = new StoryRide(script, Object.defineProperties(base, Object.getOwnPropertyDescriptors(o)));
  const run = (seconds: number, until?: () => boolean): void => { for (let i = 0; i < seconds * 20; i++) { road.t += 0.05; ride.tick(0.05); const f = ride.frame, now = f.line ? `${f.line.speaker}: ${f.line.text}` : ''; if (now && now !== last) log.push({ t: +road.t.toFixed(2), text: now }); last = now; if (until?.()) return; } };
  return { ride, road, orders, log, run, texts: () => log.map((l) => l.text), at: (t: string) => log.find((l) => l.text.includes(t))?.t ?? -1 };
}
const TAIL = '\n-> arriving\n=== arriving ===\nCrystal: Nearly there.\n-> kerb\n=== kerb ===\nCrystal: Bye now.\n-> END\n', FIVE = ['One is the first.', 'Two is the second.', 'Three is the third.', 'Four is the fourth.'].map((x) => `Crystal: ${x}\n... 10`).join('\n'), LONG = 'I was going to be a roofer, you know, like him, up on the slates.';

describe('fitting the road', () => {
  it('spreads the words before a stop over the road to the stop, not over the whole ride', () => {
    const body = `${FIVE}\n... at bank\n~ gets_in("terry")\n${FIVE.replace(/Crystal: (\w+)/g, 'Terry: $1 again')}${TAIL}`, r = rig(make(body), new Road(240, { stop: ['bank', 120] })); r.run(119); expect(r.at('Four is')).toBeGreaterThan(55); r.run(150); expect(r.texts().at(-1)).toBe('crystal: Bye now.');
  });
  it('gives spare road away once', () => {
    const spare = (n: number) => `{ time_for(18):\n  Crystal: Spare ${n}, and it goes on for quite some time about nothing much at all, really.\n  Crystal: More of spare ${n}, which is also long and also about nothing that matters to anybody.\n  Crystal: The end of spare ${n}, thank goodness, and not before time if you ask me, which you did not.\n}`, need = (n: number) => `Crystal: The story needs this, number ${n}, or nothing after it will make any sense.`;
    const r = rig(make(`${[1, 2, 3, 4].map((n) => `${need(n * 2)}\n${spare(n)}\n${need(n * 2 + 1)}`).join('\n')}${TAIL}`), new Road(85)); r.run(84.9);
    expect(r.texts().filter((t) => t.includes('Spare')).length).toBeLessThan(3); expect(r.texts().filter((t) => t.includes('The story needs')).length).toBe(8);
  });
  it('gets to the bridge before the cab does', () => {
    const s = make(`Crystal: Vauxhall, my love.\n... 8\nCrystal: Left eye done.\n... 8\nCrystal: Here he is.\n... 12\nCrystal: He is humming.\n... near waterloo-bridge\n{\n- near("waterloo-bridge"):\n  Crystal: Best view in London.\n- else:\n  Crystal: Missed it.\n}${TAIL}`);
    for (const [length, bridge] of [[180, 90], [240, 120], [300, 100]] as const) { const r = rig(s, new Road(length, { sight: ['waterloo-bridge', bridge] })); r.run(length); expect(r.texts(), `${length}s with the bridge at ${bridge}`).toContain('crystal: Best view in London.'); }
  });
  it('waits at a stop that has become the end of the road', () => { const r = rig(make(`Crystal: Bank, please.\n~ reroute("bank")\n... at bank\nTerry: Shove up.${TAIL}`), new Road(30)); r.run(29); expect(r.texts()).not.toContain('terry: Shove up.'); r.run(4); expect(r.texts()).toContain('terry: Shove up.'); });
  it('reads stops however they are typed', () => { expect(stopsIn(make(`Crystal: Hello.\n...  at bank\nCrystal: ... near soho 9\nCrystal: Right.${TAIL}`))).toEqual(['bank']); });
  it('gives lines in any script time to be read', () => { expect(speakingTime('Πού είσαι τώρα, παιδί μου;')).toBeGreaterThan(1.6); expect(speakingTime('今どこにいるの、すぐ帰ってきて')).toBeGreaterThan(2); });
});

describe('giving up', () => {
  const last = `${TAIL}=== gives_up ===\nCrystal: Let me out.\n-> DONE\n`;
  it('ends a story that still needed a place, where they get out', () => { const r = rig(make(`Crystal: To the pub.\n... at bank\nCrystal: Hands up, this is a robbery.${last}`), new Road(300, { stop: ['bank', 200] })); r.run(20); r.ride.giveUp(); r.run(6); expect(r.texts().at(-1)).toBe('crystal: Let me out.'); r.road.t = 300; r.run(3); expect(r.ride.frame.done).toBe(true); expect(r.ride.cutShort).toBe(true); expect(r.texts().some((t) => t.includes('robbery'))).toBe(false); });
  it('finishes one that did not', () => { const r = rig(make(`Crystal: Hello.\n... 20\nCrystal: The point of it all.${last}`), new Road(300)); r.run(6); r.ride.giveUp(); r.run(20); r.road.t = 300; r.run(10); expect(r.texts().slice(-2)).toEqual(['crystal: The point of it all.', 'crystal: Bye now.']); });
});

describe('interruptions', () => {
  const crash: RideTrigger = { kind: 'crash' };
  it('a crash cuts small talk off, but not another crash', () => {
    const r = rig(make(`Crystal: Hello.${TAIL}=== lull ===\nCrystal: You have a very kind back of the head, has anybody ever told you that?\n-> DONE\n=== on_crash ===\nCrystal: Was that a person?\n-> DONE\n`), new Road(200)); r.run(60, () => !!r.ride.frame.line?.text.startsWith('You have')); r.run(1); r.ride.trigger(crash); r.run(4);
    expect(r.texts().slice(-2)).toEqual([expect.stringMatching(/^crystal: You have .*—$/), 'crystal: Was that a person?']);
  });
  it('keeps the silences inside a reaction, at the length they were written', () => {
    const r = rig(make(`Crystal: Hello.${TAIL}=== on_crash ===\n~ sound("eggs-breaking")\n... 4\nCrystal: That was the eggs.\n... 3\nCrystal: All of the eggs.\n-> DONE\n`), new Road(200)); r.run(6); r.ride.trigger(crash); r.run(14); const s = r.orders[0].t; expect(r.at('That was')).toBeGreaterThan(s + 3.9); expect(r.at('That was')).toBeLessThan(s + 5); expect(r.at('All of') - r.at('That was')).toBeLessThan(7);
  });
  it('lets a face be the whole reaction', () => { const r = rig(make(`Crystal: Hello.${TAIL}=== on_crash ===\nTerry: ... 4 #shocked\n-> DONE\n`), new Road(200)); r.run(6); r.ride.trigger(crash); r.run(0.5); expect(r.ride.inAside).toBe(true); expect(r.ride.frame.moods!.terry).toBe('shocked'); });
  it('does not offer the answers to a question nobody has just asked', () => { const r = rig(make(`Crystal: Hello.${TAIL}=== on_bump ===\nCrystal: Was that a hump?\n+ Yes.\n+ ...\n- -> DONE\n`), new Road(400)); r.run(6); r.ride.trigger({ kind: 'bump' }); r.run(30); r.ride.trigger({ kind: 'bump' }); r.run(5); expect(r.ride.frame.choices).toEqual([]); expect(r.texts().filter((t) => t.includes('hump'))).toHaveLength(1); });
  it('keeps an answer given just before a knock', () => { const r = rig(make(`Crystal: ${LONG}\n* Really?\n  Crystal: Yes, really.\n* ...\n- Crystal: Anyhow.${TAIL}=== on_bump ===\nCrystal: Ow.\n-> DONE\n`), new Road(200)); r.run(20, () => r.ride.frame.choices.length > 0); r.ride.choose(r.ride.frame.choices[0].index); r.ride.trigger({ kind: 'bump' }); r.run(12); expect(r.texts().filter((t) => t.includes('roofer'))).toHaveLength(1); expect(r.texts()).toContain('crystal: Yes, really.'); });
  it('tries small talk again later when nobody was there to make it', () => { const road = new Road(300); road.people.delete('terry'); const r = rig(make(`Crystal: Hello.${TAIL}=== lull ===\n{ aboard("terry"): Terry: Forty-one years I have been doing this. }\n-> DONE\n`), road); r.run(40); road.people.add('terry'); r.run(60); expect(r.texts()).toContain('terry: Forty-one years I have been doing this.'); });
  it('asks for a stop from inside a reaction too', () => { const r = rig(make(`Crystal: Hello.${TAIL}=== on_crash ===\nCrystal: Stop the cab.\n... pull over\nCrystal: Better.\n-> DONE\n`), new Road(200)); r.run(6); r.ride.trigger(crash); r.run(4); expect(r.ride.wantsStop).toBe(true); });
  it('remembers across a save whether the last thing said was a question', () => { const s = make(`Crystal: One.\nCrystal: Two.\nCrystal: Is it far?\nCrystal: No.${TAIL}`), r = rig(s, new Road(100)); r.run(20, () => r.texts().some((t) => t.includes('far'))); r.run(1.2); expect(JSON.parse(r.ride.save()).state.last).toBe('Is it far?'); });
});

describe('answers', () => {
  it('are said once, whatever the spacing', () => { const r = rig(make(`Crystal: Well?\n* Go on.  Say  something.\n  Crystal: No.\n* ...\n- Crystal: Right.${TAIL}`), new Road(100)); r.run(4, () => r.ride.frame.choices.length > 0); r.ride.choose(r.ride.frame.choices[0].index); r.run(8); expect(r.texts().slice(1)).toEqual(['you: Go on. Say something.', 'crystal: No.', 'crystal: Right.']); });
  it('follow the settings at once, in the middle of a question', () => { let patient = false, slow = 1; const r = rig(make(`Crystal: Well?\n* Yes.\n* ...\n- Crystal: Right.${TAIL}`), new Road(200), { get patient() { return patient; }, get slow() { return slow; } } as RideOptions); r.run(5); expect(r.ride.frame.timer).toBeGreaterThan(0); patient = true; slow = 1.4; r.run(60); expect(r.ride.frame.choices).toHaveLength(2); expect(r.ride.frame.timer).toBeNull(); });
});
