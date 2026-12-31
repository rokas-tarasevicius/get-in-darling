import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Width and height, read out of a JPEG. */
function sizeOf(b: Buffer): [number, number] { for (let i = 2; i < b.length; i += 2 + b.readUInt16BE(i + 2)) if (b[i + 1]! >= 0xc0 && b[i + 1]! <= 0xc2) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; throw new Error('No size in it'); }

describe('the picture beside a link to the game', () => {
  const page = readFileSync('index.html', 'utf8'), meta = (n: string): string => new RegExp(`<meta (?:property|name)="${n}" content="([^"]*)"`).exec(page)?.[1] ?? '', file = `public/${meta('og:image').replace('./', '')}`;
  it('is there, as large as the page says, and light enough for every chat', () => {
    expect(existsSync(file)).toBe(true); const b = readFileSync(file); expect(sizeOf(b)).toEqual([Number(meta('og:image:width')), Number(meta('og:image:height'))]); expect(b.length).toBeLessThan(300_000);
    expect(meta('twitter:image')).toBe(meta('og:image')); expect(meta('og:image:alt').length).toBeGreaterThan(40); expect(meta('twitter:image:alt')).toBe(meta('og:image:alt'));
  });
  it('is the same at the old address, for links that were sent before', () => { expect(readFileSync('public/share.jpg').equals(readFileSync(file))).toBe(true); });
  it('gets a full address when the game is released: scripts/release.mjs knows files of this name', () => { expect(meta('og:image')).toMatch(/^\.\/share[-\w]*\.jpg$/); });
});
