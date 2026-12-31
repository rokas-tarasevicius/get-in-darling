import { expect, it } from 'vitest';
import { heldBack, nowWords, type PictureNow } from '../../src/ui/picture';
import { mendSettings } from '../../src/ui/settings';

const p = (o: Partial<PictureNow>): PictureNow => ({ level: 'ultra', scale: 1, fps: 60, auto: true, strong: true, suits: 'sharp', ...o });
it('says in one line what is being drawn', () => { expect(nowWords(p({ level: 'high', scale: 0.85, fps: 40.2 }))).toBe('Now: High, 85% sharp, 40 a second'); expect(nowWords(p({ fps: null }))).toBe('Now: Ultra, 100% sharp'); });
it('speaks of saving power only on a strong chip that is far from its best', () => {
  expect(heldBack(p({}))).toBe(false); expect(heldBack(p({ scale: 0.7 }))).toBe(true); expect(heldBack(p({ level: 'high' }))).toBe(true); expect(heldBack(p({ fps: 31 }))).toBe(true); expect(heldBack(p({ fps: null, level: 'high' }))).toBe(false);
  expect(heldBack(p({ level: 'high', auto: false })), 'they asked for high').toBe(false); expect(heldBack(p({ level: 'high', fps: 20, strong: false }))).toBe(false);
});
it('keeps what was saved before there was a choice', () => { expect(mendSettings({ quality: 'high', shake: 0.2 })).toMatchObject({ quality: 'high', shake: 0.2, favour: 'auto' }); expect(mendSettings({ favour: 'smooth' }).favour).toBe('smooth'); expect(mendSettings({ favour: 'cheap' }).favour).toBe('auto'); });
