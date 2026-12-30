import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { RideTrigger } from '../../src/contracts';
import { StoryRide, type Order, type RideDrive, type RideOptions, type RideScript } from '../../src/story';
import { compileRide } from '../../tools/story/compile';
import { PretendDrive, STYLES, playRide } from '../../tools/story/drive';

const prelude = readFileSync('content/drive.ink', 'utf8');
const HEAD = '# title: T\n# month: 1\n# shift: night\n# order: 1\n# time: 22:00\n# passengers: crystal\n# pickup: a\n# dropoff: b\n# minutes: 3\n';
const make = (body: string, head = ''): RideScript => { const c = compileRide('t', HEAD + head + body, prelude); expect(c.problems.filter((p) => p.level === 'error')).toEqual([]); return c.script!; };
/** A cab that does exactly what the test says. */
class Cab implements RideDrive {
  left = 200; kerb = false; hands = false; standing = false; places = new Set<string>(); coming = new Set<string>(); smooth = 0.9;
  secondsLeft(): number { return this.left; } progress(): number { return 1 - this.left / 200; } atKerb(): boolean { return this.kerb; } waiting(): boolean { return false; } at(p: string): boolean { return this.standing && this.places.has(p); } near(p: string): boolean { return this.places.has(p); } ahead(p: string): boolean { return this.coming.has(p); } secondsTo(p: string): number | null { return this.coming.has(p) ? this.away : null; } away = 60;
  beenPast(): boolean { return false; } onRoad(): boolean { return false; } busy(): boolean { return this.hands; } stopped(): boolean { return this.standing || this.kerb; } stuck(): boolean { return false; } lost(): boolean { return false; } late(): boolean { return false; } mph(): number { return 20; }
  comfort(): number { return this.smooth; } rough(): boolean { return false; } raining(): boolean { return false; } snowing(): boolean { return false; } foggy(): boolean { return false; } hot(): boolean { return false; } dark(): boolean { return true; } satnav(): boolean { return false; } beatingSatnav(): boolean { return true; } month(): number { return 1; } goingTo(): boolean { return false; } aboard(): boolean { return true; } fare(): number { return 9; } winning(): boolean { return true; }
}
function rig(script: RideScript, o: Partial<RideOptions> = {}) {
  const cab = new Cab(), orders: Order[] = [], ride = new StoryRide(script, { drive: cab, seed: 1, order: (x) => orders.push(x), ...o }), log: string[] = []; let last = '', t = 0;
  const run = (seconds: number, until?: () => boolean): void => { for (let i = 0; i < seconds * 20; i++) { t += 0.05; cab.left = Math.max(0, cab.left - 0.05); ride.tick(0.05); const f = ride.frame, now = f.line ? `${f.line.speaker}: ${f.line.text}` : ''; if (now && now !== last) log.push(now); last = now; if (until?.()) return; } };
  return { cab, ride, orders, log, run, get t() { return t; } };
}
const TAIL = '\n-> arriving\n=== arriving ===\nCrystal: Nearly there.\n-> kerb\n=== kerb ===\nCrystal: Bye now.\n-> END\n';

it('says how long each line will be up, so the subtitles can keep time', () => {
  const body = `Crystal: This one is quite a lot longer than the other one, on purpose, so there is something to time.${TAIL}`, one = rig(make(body)), slow = rig(make(body), { slow: 1.4 }), voiced = rig(make(body), { duration: () => 9 }); for (const r of [one, slow, voiced]) r.run(3, () => !!r.ride.frame.line);
  const [a, b, c] = [one, slow, voiced].map((r) => r.ride.frame.line!.duration!); expect(a).toBeGreaterThan(3); expect(b).toBeCloseTo(a * 1.4, 1); expect(c).toBeCloseTo(9.25, 2); const from = one.t; one.run(30, () => !one.ride.frame.line); expect(Math.abs(one.t - from - a)).toBeLessThan(0.15);
});
describe('the shape of a ride', () => {
  it('does not wait for a missed junction once parked at the next stop or award the turn', () => {
    const r = rig(make(`... junction adam-street 75
... turn adam-street 25
{ took("adam-street"): Crystal: You got it. }
... at tunnel 40
Crystal: Lights.${TAIL}`, '# via: tunnel\n'));
    r.run(12);
    expect(r.ride.waitingFor?.kind).toBe('junction');
    Object.assign(r.cab, { atNextStop: () => true, at: (p: string) => p === 'tunnel' });
    r.run(4);
    expect(r.log).toEqual(['crystal: Lights.']);
  });
  it('counts only the approach lines skipped on early arrival', () => {
    const r = rig(make(`Crystal: Hello.${TAIL}`));
    r.cab.kerb = true;
    r.run(30);
    expect(r.ride.skipped.map((line) => line.text)).toEqual(['Nearly there.']);
    expect(r.log).toEqual(['crystal: Hello.', 'crystal: Bye now.']);
  });
  it('waits for the last stretch, then for the kerb', () => {
    const r = rig(make(`Crystal: Hello.${TAIL}`)); r.run(100); expect(r.log).toEqual(['crystal: Hello.']); expect(r.ride.idle).toBe(true);
    r.cab.left = 4; r.run(5); expect(r.log.at(-1)).toBe('crystal: Nearly there.'); r.run(30); expect(r.log).toHaveLength(2); expect(r.ride.part).toBe('arriving');
    r.cab.kerb = true; r.run(6); expect(r.log.at(-1)).toBe('crystal: Bye now.'); expect(r.ride.frame.done).toBe(true);
  });
  it('finishes the story at the kerb when the cab gets there first, and skips what was only for the last stretch', () => {
    const r = rig(make(`Crystal: One.\n... 20\nCrystal: Two.\n... 20\nCrystal: Three.\n~ tip(3, "patience")${TAIL}`)); r.run(3); r.cab.kerb = true; r.cab.left = 0; r.run(60);
    expect(r.log).toEqual(['crystal: One.', 'crystal: Two.', 'crystal: Three.', 'crystal: Bye now.']); expect(r.orders).toEqual([{ kind: 'tip', pounds: 3, why: 'patience' }]); expect(r.t).toBeLessThan(65);
  });
  it('spreads the silences over the road there is', () => {
    const at = (left: number): number => { const r = rig(make(`Crystal: One.\n... 20\nCrystal: Two.${TAIL}`)); r.cab.left = left; r.run(200, () => r.log.length === 2); return r.t; };
    expect(at(28)).toBeLessThan(at(40)); expect(at(40)).toBeLessThan(at(160)); expect(at(28)).toBeGreaterThan(8);
  });
  it('says the spare bits only when there is road for them', () => {
    const s = make(`Crystal: One.\n{ time_for(30): Crystal: Spare. }\nCrystal: Two.${TAIL}`), said = (left: number): boolean => { const r = rig(s); r.cab.left = left; r.run(15); return r.log.includes('crystal: Spare.'); };
    expect(said(120)).toBe(true); expect(said(20)).toBe(false);
  });
  it('gives more time to answer while the driver has no hands for it', () => {
    const time = (haste: number): number => { const r = rig(make(`Crystal: Well?\n* Yes. #3s\n* ... #6s\n- Crystal: Right.${TAIL}`), { haste: () => haste }); r.run(20, () => r.ride.frame.choices.length > 0); const from = r.t; r.run(80, () => !r.ride.frame.choices.length); return r.t - from; };
    expect(time(0.25)).toBeGreaterThan(time(1) * 3);
  });
  it('breaks off and leaves with the last word when they are told to get out', () => {
    const r = rig(make(`Crystal: This is a very long story about a horse, and there is a great deal more of it to come.\nCrystal: Two.${TAIL}=== gives_up ===\nCrystal: Let me out.\n-> DONE\n`)); r.run(2.2); expect(r.ride.frame.line?.text).toMatch(/horse/);
    r.cab.kerb = true; expect(r.ride.putOut()).toBe(true); r.run(6); expect(r.log.at(-1)).toBe('crystal: Let me out.'); expect(r.log.join()).not.toMatch(/Two/); expect(r.ride.frame.done).toBe(true); expect(r.ride.putOut()).toBe(false);
    const dumb = rig(make(`Crystal: One.${TAIL}`)); dumb.run(1); expect(dumb.ride.putOut()).toBe(false);
  });
  it('still ends when they give up on the driver', () => { const r = rig(make(`Crystal: One.\n... at nowhere\nCrystal: Two.${TAIL}=== gives_up ===\nCrystal: Let me out.\n-> DONE\n`)); r.run(20); r.ride.giveUp(); r.run(20); expect(r.log.at(-1)).toBe('crystal: Let me out.'); expect(r.ride.frame.done).toBe(false); r.cab.kerb = true; r.run(2); expect(r.ride.frame.done).toBe(true); });
});

describe('butting in', () => {
  const LONG = 'I was going to be a roofer, you know, like him.';
  const s = make(`Crystal: One.\nCrystal: ${LONG}\nCrystal: Three.${TAIL}=== on_bump ===\nCrystal: Ow.\n-> DONE\n=== on_near_big_ben ===\nCrystal: Look at that.\n-> DONE\n=== resume ===\nCrystal: Anyway.\n-> DONE\n`), bump: RideTrigger = { kind: 'bump' };
  it('lets nobody in between an answer and its reply', () => {
    for (const how of ['* I will.', '* [Nod.]', '* ...']) {
      const q = make(`Crystal: One.\nCrystal: Two.\nCrystal: Three.\nCrystal: Are you coming to the wedding on Saturday?\n${how}\n${how === '* ...' ? '* No.\n' : '* ...\n'}- Crystal: Then I had better buy a hat, had I not.\nCrystal: Four.${TAIL}=== on_bump ===\nCrystal: Ow, my actual head.\n-> DONE\n`), r = rig(q);
      r.run(40, () => r.ride.frame.choices.length > 0 && !r.ride.frame.line); r.ride.choose(r.ride.frame.choices[0].index); r.run(0.1); r.ride.trigger(bump); r.run(3, () => r.log.at(-1)!.includes('hat') || r.log.at(-1)!.includes('Ow')); expect(r.log.at(-1), how).toContain('hat');
    }
  });
  it('cuts a line off once at most, and a handful of words never', () => {
    const r = rig(s); r.run(10, () => !!r.ride.frame.line?.text.startsWith('I was')); for (let i = 0; i < 12; i++) { r.run(0.6); r.ride.trigger(bump); r.ride.trigger({ kind: 'near-miss' }); r.ride.trigger({ kind: 'crash' }); } r.run(20);
    expect(r.log.filter((x) => x.endsWith('—')).length).toBeLessThanOrEqual(1); expect(r.log.filter((x) => x === `crystal: ${LONG}`)).toHaveLength(2);
    const few = rig(make(`Crystal: One.\nCrystal: You are a disgrace.\nCrystal: Three.${TAIL}=== on_bump ===\nCrystal: Ow.\n-> DONE\n`)); few.run(10, () => !!few.ride.frame.line?.text.startsWith('You')); few.run(0.5); few.ride.trigger(bump); few.run(12); expect(few.log.some((x) => x.endsWith('—'))).toBe(false);
  });
  it('says something about the bumping once, until there has been some peace', () => {
    const t = make(`Crystal: One.\n... 90${TAIL}=== on_bump ===\n{ shuffle:\n- Crystal: Ow. #again\n- Crystal: Ouch. #again\n}\n-> DONE\n`), r = rig(t), ows = (): number => r.log.filter((x) => /Ow|Ouch/.test(x)).length; r.run(3); r.ride.trigger(bump); r.run(4); expect(ows()).toBe(1);
    for (let i = 0; i < 15; i++) { r.ride.trigger(bump); r.run(2); } expect(ows()).toBe(1); r.run(8); r.ride.trigger(bump); r.run(4); expect(ows()).toBe(2);
  });
  it('keeps out of the breath inside a joke', () => {
    const r = rig(make(`Crystal: One.\nCrystal: Two.\nCrystal: Three.\nCrystal: I've put cattle feed.\n... 1\nCrystal: I sell it.\nCrystal: Six.${TAIL}=== on_near_big_ben ===\nCrystal: Look at that.\n-> DONE\n=== on_bump ===\nCrystal: Ow.\n-> DONE\n`));
    r.run(20, () => !!r.log.at(-1)?.includes('cattle')); r.ride.trigger({ kind: 'near', place: 'big-ben' }); r.run(20, () => r.ride.waitingFor?.kind === 'seconds'); expect(r.ride.waitingFor).toMatchObject({ seconds: 1 }); r.ride.trigger(bump); r.run(20); const at = r.log.findIndex((x) => x.includes('cattle')); expect(r.log[at + 1]).toBe('crystal: I sell it.');
  });
  it('waits for a place only as long as the cab moves', () => {
    const r = rig(make(`Crystal: One.\n... near big-ben 10\nCrystal: Two.${TAIL}`)); r.cab.coming.add('big-ben'); r.cab.standing = true; r.run(40); expect(r.log).toEqual(['crystal: One.']); r.cab.standing = false; r.run(6); expect(r.log).toHaveLength(1); r.run(6); expect(r.log).toContain('crystal: Two.');
  });
  it('lets nobody into the silence between an answer and its reply, and a knock from before the reply does not cut it off', () => {
    const q = (pause: string): RideScript => make(`Crystal: One.\nCrystal: Two.\nCrystal: Three.\nCrystal: Are you coming to the wedding on Saturday?\n* [Nod.]\n${pause}  Crystal: Then I had better go out and buy a hat, had I not.\n* ...\n  Crystal: No.\n- Crystal: Four.${TAIL}=== on_bump ===\nCrystal: Ow, my actual head.\n-> DONE\n`);
    for (const pause of ['', '  ...\n', '  ... 3\n', '  Crystal: ... 4 #shocked\n', '  ... exactly 4\n']) for (const late of [0.1, 0.8, 1.6, 3]) {
      const r = rig(q(pause)); r.run(40, () => r.ride.frame.choices.length > 0 && !r.ride.frame.line); r.ride.choose(r.ride.frame.choices[0].index); const n = r.log.length;
      r.run(late, () => r.log.length > n); if (r.log.length === n) r.ride.trigger(bump); r.run(20, () => r.log.length > n + 1); expect(r.log[n], pause + late).toContain('hat'); expect(r.log[n + 1], pause + late).toBe('crystal: Four.');
    }
  });
  it('hears the reply out before they have had enough', () => {
    const r = rig(make(`Crystal: One.\nCrystal: Are you coming?\n* I will.\n  Crystal: ... 3 #happy\n  Crystal: Then I had better buy a hat.\n* ...\n- Crystal: Four.${TAIL}=== gives_up ===\nCrystal: Let me out.\n-> DONE\n`));
    r.run(20, () => r.ride.frame.choices.length > 0); r.ride.choose(r.ride.frame.choices[0].index); r.run(0.5); r.ride.giveUp(); r.run(20); expect(r.log.slice(2, 5)).toEqual(['you: I will.', 'crystal: Then I had better buy a hat.', 'crystal: Let me out.']);
  });
  it('answers what the driver did as it answers what they said: first the reply, then the remark about the brakes', () => {
    for (const [wait, deed] of [['savoy', 'savoy'], ['turn strand', 'street-strand']]) {
      const r = rig(make(`Crystal: One.\n... ${wait} 25\nCrystal: Look at that bus queue.\nCrystal: Three.${TAIL}=== on_hard_brake ===\nCrystal: Was that a sign?\n-> DONE\n`)); let n = 0; Object.assign(r.cab, { times: (a: string) => (a === deed ? n : 0), did: () => n > 0 });
      r.run(6); n = 1; r.cab.hands = true; r.run(0.3); r.ride.trigger({ kind: 'hard-brake' }); r.run(0.3); r.cab.hands = false; r.run(12); expect(r.log.slice(0, 3), wait).toEqual(['crystal: One.', 'crystal: Look at that bus queue.', 'crystal: Three.']);
    }
  });
  it('makes one remark about a scrape, whether it is felt as bumps or as crashes, and one more if it gets worse', () => {
    const t = make(`Crystal: One.\n... 90${TAIL}=== on_bump ===\n{ shuffle:\n- Crystal: Ow. #again\n- Crystal: Ouch. #again\n}\n-> DONE\n=== on_crash ===\n{ shuffle:\n- Crystal: Wall. #again\n- Crystal: Bricks. #again\n}\n-> DONE\n`);
    const scrape = (first: RideTrigger, then: RideTrigger[]): string[] => { const r = rig(t); r.cab.left = 900; r.run(3); r.ride.trigger(first); for (let i = 0; i < 24; i++) { r.run(1.5); r.ride.trigger(then[i % then.length]); } return r.log.slice(1).map((x) => (/Ow|Ouch/.test(x) ? 'bump' : 'crash')); };
    expect(scrape({ kind: 'crash' }, [bump, { kind: 'crash' }])).toEqual(['crash']); expect(scrape(bump, [bump, { kind: 'crash' }])).toEqual(['bump', 'crash']);
    // Another wall, a minute later, is another wall.
    const r = rig(t); r.cab.left = 900; r.run(3); r.ride.trigger({ kind: 'crash' }); r.run(60); r.ride.trigger(bump); r.run(5); expect(r.log).toHaveLength(3);
  });
  it('gets back to what was being said without being cut off on the way', () => {
    const t = make(`Crystal: One.\nCrystal: ${LONG}\nCrystal: Three.${TAIL}=== on_bump ===\nCrystal: Ow.\n-> DONE\n=== on_crash ===\nCrystal: Wall.\n-> DONE\n=== resume ===\nCrystal: Now, where had I got to with all that.\n-> DONE\n`), r = rig(t);
    r.run(10, () => !!r.ride.frame.line?.text.startsWith('I was')); r.run(0.8); r.ride.trigger(bump); r.run(5, () => !!r.log.at(-1)?.includes('where had')); r.run(0.5); r.ride.trigger({ kind: 'crash' }); r.run(20); expect(r.log.filter((x) => x.endsWith('—'))).toHaveLength(1); expect(r.log.filter((x) => x === `crystal: ${LONG}`)).toHaveLength(2);
  });
  it('gives a red light no part of the time to find a corner or take it', () => {
    const at = (wait: string): number => { const r = rig(make(`Crystal: One.\n${wait} 10\nCrystal: Two.${TAIL}`)); Object.assign(r.cab, { junction: () => false, times: () => 0, did: () => false }); r.run(2); r.cab.standing = true; r.run(30); expect(r.log, wait).toEqual(['crystal: One.']); r.cab.standing = false; r.run(30, () => r.log.length > 1); return r.t; };
    for (const wait of ['... junction strand', '... turn strand', '... street-strand']) { const t = at(wait); expect(t, wait).toBeGreaterThan(38); expect(t, wait).toBeLessThan(46); }
    // What can be done standing still is asked for in plain seconds, and nobody waits all night for a corner.
    const now = (wait: string): string[] => { const r = rig(make(`Crystal: One.\n${wait} 10\nCrystal: Two.${TAIL}`)); Object.assign(r.cab, { times: () => 0, did: () => false }); r.cab.standing = true; r.run(wait.includes('horn') ? 16 : 70); return r.log; }; expect(now('... horn')).toHaveLength(2); expect(now('... turn strand')).toHaveLength(2);
  });
  it('waits a little longer for a turn on the spot while the cab stands, but not a whole minute, and does not chat meanwhile', () => {
    const asides = '=== on_stuck ===\nCrystal: We could just stay here.\n-> DONE\n=== lull ===\n{ once:\n- Crystal: Small.\n- Crystal: Talk.\n}\n-> DONE\n';
    const wait = (what: string): string[] => { const r = rig(make(`Crystal: One.\nCrystal: Turn round.\n... ${what}\nCrystal: You are not turning.${TAIL}${asides}`)); Object.assign(r.cab, { times: () => 0, did: () => false }); r.cab.left = 900; r.run(4); r.cab.standing = true; r.run(22); r.ride.trigger({ kind: 'stuck' }); r.run(40, () => r.log.includes('crystal: You are not turning.')); if (what.startsWith('savoy')) { expect(r.t).toBeGreaterThan(33); expect(r.t).toBeLessThan(42); } return r.log; };
    expect(wait('savoy 25')).toEqual(['crystal: One.', 'crystal: Turn round.', 'crystal: You are not turning.']);
    // On the way to a street there is time for both.
    expect(wait('street-strand 75')).toEqual(expect.arrayContaining(['crystal: Small.', 'crystal: We could just stay here.']));
  });
  it('cuts a line off, reacts, gets back to it and says it again', () => {
    const r = rig(s); r.run(10, () => !!r.ride.frame.line?.text.startsWith('I was')); r.run(0.8); r.ride.trigger(bump); r.run(20);
    expect(r.log).toEqual(['crystal: One.', `crystal: ${LONG}`, expect.stringMatching(/^crystal: I was .*—$/), 'crystal: Ow.', 'crystal: Anyway.', `crystal: ${LONG}`, 'crystal: Three.']);
  });
  it('does not repeat a line that was nearly all heard', () => { const r = rig(s); r.run(10, () => !!r.ride.frame.line?.text.startsWith('I was')); r.run(2.7); r.ride.trigger(bump); r.run(20); expect(r.log.filter((l) => l === `crystal: ${LONG}`)).toHaveLength(1); expect(r.log.at(-1)).toBe('crystal: Three.'); });
  it('lets a line finish once half of it is over: the remark comes after it, and nothing is told twice', () => {
    for (const share of [0.55, 0.7, 0.9]) {
      const r = rig(s); r.run(10, () => !!r.ride.frame.line?.text.startsWith('I was')); r.run(r.ride.frame.line!.duration! * share); r.ride.trigger(bump); r.run(20);
      expect(r.log, String(share)).toEqual(['crystal: One.', `crystal: ${LONG}`, 'crystal: Ow.', 'crystal: Three.']);
    }
    // However long the rest of it takes.
    const slow = rig(s, { duration: () => 12 }); slow.run(30, () => !!slow.ride.frame.line?.text.startsWith('I was')); slow.run(6.5); slow.ride.trigger(bump); slow.run(20, () => slow.log.includes('crystal: Ow.')); expect(slow.log).toEqual(['crystal: One.', `crystal: ${LONG}`, 'crystal: Ow.']);
  });
  it('never cuts a line marked #hold, or a voice on the phone', () => { for (const tag of ['#hold', '#phone']) { const r = rig(make(`Crystal: ${LONG} ${tag}${TAIL}=== on_bump ===\nCrystal: Ow.\n-> DONE\n`)); r.run(2.5); r.ride.trigger(bump); r.run(10); expect(r.log.some((l) => l.endsWith('—'))).toBe(false); } });
  it('says nothing twice, however many bumps', () => { const r = rig(s); r.cab.left = 900; for (let i = 0; i < 12; i++) { r.run(16); r.ride.trigger(bump); } expect(r.log.filter((l) => l === 'crystal: Ow.')).toHaveLength(1); });
  it('waits for a gap to mention a landmark', () => { const r = rig(s); r.run(1.6); r.cab.places.add('big-ben'); r.ride.trigger({ kind: 'near', place: 'big-ben' }); r.run(30); expect(r.log.some((l) => l.endsWith('—'))).toBe(false); expect(r.log).toContain('crystal: Look at that.'); });
  it('holds the next line while the driver has their hands full, but not for ever', () => { const r = rig(s); r.run(2); r.cab.hands = true; const n = r.log.length; r.run(4); expect(r.log).toHaveLength(n); r.run(4); expect(r.log.length).toBeGreaterThan(n); });
  it('ignores knots the ride does not have', () => { const r = rig(s); r.run(3); for (const kind of ['crash', 'lost', 'late', 'thunder'] as const) r.ride.trigger({ kind }); r.run(1); expect(r.ride.inAside).toBe(false); });
  it('fills a long empty road with small talk, then lets it be', () => { const r = rig(make(`Crystal: One.${TAIL}=== lull ===\n{ once:\n- Crystal: Small.\n- Crystal: Talk.\n}\n-> DONE\n`)); r.cab.left = 400; r.run(300); expect(r.log).toEqual(['crystal: One.', 'crystal: Small.', 'crystal: Talk.']); });
});

describe('choices', () => {
  const s = make(`Crystal: Well?\n* Yes. -> yes\n* No.\n  Crystal: No, then.\n* ... #6s\n  Crystal: Cat got your tongue.\n- Crystal: Right.${TAIL}=== yes ===\nCrystal: Lovely.${TAIL.split('\n=== arriving')[0]}\n`);
  it('can be answered before the question is quite finished, and the answer is shown as yours', () => { const r = rig(s); r.run(20, () => r.ride.frame.choices.length > 0); expect(r.ride.frame.line).not.toBeNull(); expect(r.ride.frame.choices.map((c) => c.text)).toEqual(['Yes.', 'No.', '']); r.ride.choose(r.ride.frame.choices[0].index); expect(r.ride.frame.choices).toEqual([]); r.run(6); expect(r.log).toEqual(['crystal: Well?', 'you: Yes.', 'crystal: Lovely.']); });
  it('time out into silence', () => { const r = rig(s); r.run(3); expect(r.ride.frame.timer).toBeLessThan(6); r.run(12); expect(r.log).toEqual(['crystal: Well?', 'crystal: Cat got your tongue.', 'crystal: Right.']); });
  it('wait for ever for players who ask for that', () => { const r = rig(s, { patient: true }); r.run(100); expect(r.ride.frame.timer).toBeNull(); expect(r.ride.frame.choices).toHaveLength(3); });
  it('ignore nonsense', () => { const r = rig(s); r.ride.choose(5); r.run(3); r.ride.choose(99); r.ride.choose(-1); expect(r.ride.frame.choices).toHaveLength(3); });
});

describe('voices, flags and saves', () => {
  it('goes at the speed of the recording, and a late "done" never skips the next line', () => {
    const r = rig(make(`Crystal: One.\nCrystal: Two.${TAIL}`), { duration: () => 5 }); r.run(3); const id = r.ride.frame.line!.id; r.ride.lineDone(id); r.run(2); expect(r.ride.frame.line!.text).toBe('Two.'); r.ride.lineDone(id); r.run(1); expect(r.ride.frame.line!.text).toBe('Two.');
  });
  it('hands flags on, and only the ones it keeps', () => { const s = make(`VAR crystal_met = 0\nVAR other = 5\n~ crystal_met = crystal_met + 1\nCrystal: Hello.\n{ crystal_met > 1: Crystal: Again. }${TAIL}`, '# keeps: crystal_met\n'), r = rig(s, { flags: { crystal_met: 1, other: 9, nobody: true } }); r.run(8); expect(r.log).toContain('crystal: Again.'); expect(r.ride.flags()).toEqual({ crystal_met: 2 }); });
  it('starts again from the same part when the words have changed, and from the top when the save is damaged', () => {
    const a = make(`Crystal: One.\n-> two\n=== two ===\nCrystal: Two.\n... 60\nCrystal: Three.${TAIL}`), b = { ...make(`Crystal: One, new.\n-> two\n=== two ===\nCrystal: Two, new.${TAIL}`) }, r = rig(a); r.run(9); expect(r.log.at(-1)).toBe('crystal: Two.');
    const saved = r.ride.save(), n = rig(b, { saved }); n.run(4); expect(n.log[0]).toBe('crystal: Two, new.');
    for (const broken of ['', '{', 'null', saved.slice(0, 400), saved.replace(/"ink":"/, '"ink":"x'), '{"v":1,"id":"t"}']) { const d = rig(a, { saved: broken }); d.run(4); expect(d.log[0]).toBe('crystal: One.'); }
  });
});

describe('any driver at all', () => {
  const script = compileRide('pocket-dial', readFileSync('content/rides/pocket-dial.ink', 'utf8'), prelude).script!;
  it('the walker lets them finish at a stop even when everybody has already stepped out', () => {
    const d = new PretendDrive(script, 'jam', 27, () => {});
    d.people.clear(); d.pull = 12;
    for (let i = 0; i < 20; i++) d.step(0.1);
    expect(d.atKerb()).toBe(false);
    d.gaveUp = true; d.step(0.1);
    expect(d.atKerb()).toBe(true);
  });
  it.each(STYLES)('%s driving reaches the ending', (style) => { for (let seed = 1; seed <= 4; seed++) expect(playRide(script, { style, seed, saves: seed % 2 === 0, answers: seed === 3 ? 'nothing' : 'random' }).problems).toEqual([]); });
  it('is the same drive every time for the same seed', () => { const p = () => playRide(script, { style: 'rough', seed: 9 }); expect(p()).toEqual(p()); });
});
