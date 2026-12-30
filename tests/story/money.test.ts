import { describe, expect, it } from 'vitest';
import { StoryRide, type Order } from '../../src/story';
import { PretendDrive } from '../../tools/story/drive';
import { libraryOf, readContent } from '../../tools/story/files';

const lib = libraryOf(readContent());
/** Drives a street fare to its end and gives back what was put on the tip, with the thing they asked for done or not. */
const tips = (id: string, won: boolean, answer: number): string[] => {
  const s = lib.hails.find((h) => h.ride.id === id)!, out: string[] = []; let ride!: StoryRide; const drive = new PretendDrive(s, 'smooth', 3, (t) => ride.trigger(t)); drive.winning = () => won;
  ride = new StoryRide(s, { drive, seed: 3, order: (o: Order) => { if (o.kind === 'tip') out.push(`${o.pounds} ${o.why}`); } });
  for (let i = 0; i < 20 * 900 && !ride.frame.done; i++) { const c = ride.frame.choices; if (c.length) ride.choose(c[Math.min(answer, c.length - 1)].index); drive.step(0.05); ride.tick(0.05); }
  expect(ride.frame.done).toBe(true); return out;
};

describe('nobody tips you for what the same receipt says you did not do', () => {
  it.each([0, 1, 2])('the bike, answer %i', (n) => { expect(tips('follow-that-bike', true, n)).toEqual([`${n === 1 ? 6 : 4} following that bike`]); expect(tips('follow-that-bike', false, n)).toEqual([`${n === 1 ? 4 : 2} getting her there anyway`]); });
  it('eight miles an hour', () => { expect(tips('anything-under-eight', true, 0)).toEqual(['5 nothing over eight, more or less']); expect(tips('anything-under-eight', false, 0)).toEqual(['3 getting the three of them home']); });
});

it('Terry does not ask for a shift at a time from somebody who has paid for the cab', () => {
  const s = lib.scenes.find((x) => x.ride.id === 'same-rent')!;
  const heard = (bought?: string): string => { const r = new StoryRide(s, { drive: new PretendDrive(s, 'smooth', 1, () => {}), flags: bought ? { cab_bought: bought } : {} }); let all = ''; for (let i = 0; i < 9999 && !r.frame.done; i++) { if (r.frame.line) all += r.frame.line.text + '\n'; if (r.frame.choices.length) r.choose(r.frame.choices.at(-1)!.index); r.tick(0.05); } return all; };
  expect(heard('cash')).toContain('Four hundred pound.'); expect(heard('cash')).not.toContain('Twenty pound a shift');
  for (const b of ['terms', undefined]) { expect(heard(b)).toContain('Twenty pound a shift'); expect(heard(b)).not.toContain('Four hundred'); }
});
