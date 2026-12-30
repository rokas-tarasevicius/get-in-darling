import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ShopKind } from '../src/contracts/tile';
import { CONDENSE, layoutSign, paintSign, plateJob, type Measure, type SignJob } from '../src/view/city/signs/paint';
import { F, FONTS, openHours, plateLines, shutterClosed, signStyle } from '../src/view/city/signs/style';

const KINDS: ShopKind[] = ['shop', 'cafe', 'restaurant', 'pub', 'bar', 'club', 'takeaway', 'supermarket', 'pharmacy', 'bank', 'hotel', 'theatre', 'cinema', 'office', 'station', 'salon', 'bookshop', 'fashion', 'offlicence', 'betting', 'empty'];
/** Names of every length and shape, to dress boards with. */
const SOME = ['Snip', 'Marlow & Rye', 'The Copper Kettle', 'GOLDEN HERON', 'Bar 31', 'Royal Fish Bar', 'Dispensing Chemist', 'Q', 'Foyles', 'Maison Bertaux'], some = (seed: number): string => SOME[seed % SOME.length]!;
const SEEDS = Array.from({ length: 200 }, (_, i) => i * 7919 + 13);

describe('sign style', () => {
  it('is the same every time', () => {
    for (const kind of KINDS) for (const seed of SEEDS.slice(0, 20)) {
      const name = some(seed);
      expect(signStyle(kind, name, seed)).toEqual(signStyle(kind, name, seed));
      expect(openHours(kind, seed)).toEqual(openHours(kind, seed));
      expect(shutterClosed(kind, seed)).toBe(shutterClosed(kind, seed));
    }
  });

  it('keeps fonts, colours and spacing in range', () => {
    for (const kind of KINDS) for (const seed of SEEDS) {
      const s = signStyle(kind, seed % 3 ? some(seed) : '', seed);
      expect(FONTS[s.font]).toBeDefined();
      for (const c of [...s.bg, ...s.ink, ...s.glow]) { expect(c).toBeGreaterThanOrEqual(0); expect(c).toBeLessThanOrEqual(1); }
      expect(s.tracking).toBeGreaterThanOrEqual(0);
      expect(s.tracking).toBeLessThan(0.25);
      const light = ([r, g, b]: number[]) => 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      const [hi, lo] = [light(s.bg), light(s.ink)].sort((a, b) => b - a) as [number, number];
      expect((hi + 0.05) / (lo + 0.05), `${kind} ${seed}`).toBeGreaterThan(1.9);
      if (s.lit === 'face') expect(light(s.ink), `${kind} ${seed} glows`).toBeGreaterThan(0.25);
      if (s.lit === 'neon') expect(light(s.bg), `${kind} ${seed} board`).toBeLessThan(0.07);
    }
  });

  it('gives branches of one shop the same look', () => {
    const [a, b] = [signStyle('cafe', 'Lina’s', 1), signStyle('cafe', 'Lina’s', 99)];
    expect([a.font, a.bg, a.ink, a.caps]).toEqual([b.font, b.bg, b.ink, b.caps]);
  });

  it('lights pubs and takeaways more than offices', () => {
    const share = (kind: ShopKind) => SEEDS.filter((s) => signStyle(kind, `${some(s)} ${s}`, s).lit !== 'none').length / SEEDS.length;
    expect(share('pub')).toBeGreaterThan(0.7);
    expect(share('takeaway')).toBeGreaterThan(0.6);
    expect(share('office')).toBeLessThan(0.4);
    expect(share('shop')).toBeLessThan(0.45);
  });
});

describe('names and hours', () => {
  it('makes up no names: a shop nobody knows the name of has a plain board', () => { for (const f of ['src/view/city/signs/style.ts', 'src/view/city/build/shop.ts', 'src/view/city/build/building.ts', 'src/view/city/build/signed.ts']) expect(readFileSync(f, 'utf8'), f).not.toMatch(/inventName|Rook & Raven|Pettifer/); });

  it('opens before it closes', () => {
    for (const kind of KINDS) for (const seed of SEEDS) {
      const [open, close] = openHours(kind, seed);
      expect(open).toBeGreaterThanOrEqual(0);
      expect(close).toBeLessThanOrEqual(30);
      if (kind !== 'empty') expect(close).toBeGreaterThanOrEqual(open + 4);
    }
  });

  it('writes Westminster plates', () => {
    expect(plateLines("St James's Street", 'Westminster', 'SW1A 1HA')).toEqual({ title: 'ST JAMES’S STREET', borough: 'CITY OF WESTMINSTER', code: 'SW1' });
    expect(plateLines('Dean Street', 'City of Westminster', 'W1D 3SE').code).toBe('W1');
    expect(plateLines('Judd Street', 'Camden', '')).toEqual({ title: 'JUDD STREET', borough: 'LONDON BOROUGH OF CAMDEN', code: '' });
  });
});

describe('sign layout', () => {
  /** Stand-in for the browser: every letter 0.6 em wide, capitals 0.7 em high. */
  const measure: Measure = (t) => ({ advance: t.length * 0.6, left: 0, right: t.length * 0.6, ascent: 0.7, descent: /[gjpqy,]/.test(t) ? 0.2 : 0 });
  const boxes = [[900, 90], [400, 100], [120, 120], [60, 300], [260, 40], [80, 60]] as const;
  const names = ['Snip', 'The Crown & Thistle', 'WINES', 'A Very Long Name For A Rather Small Dispensing Chemist And Sons', 'pigeon', '7'];

  it('stays inside its rectangle and never distorts letters', () => {
    for (const kind of ['fascia', 'blade', 'plate', 'number', 'neon'] as const) for (const [w, h] of boxes) for (const text of names) for (const sub of [undefined, 'WINES & SPIRITS', 'W1\nCITY OF WESTMINSTER']) {
      const job: SignJob = { text, sub, font: 0, caps: 'upper', tracking: 0.08, kind, x: 10, y: 20, w, h };
      const placed = layoutSign(job, measure);
      expect(placed.length).toBeGreaterThan(0);
      for (const p of placed) {
        const m = measure(p.text, p.font);
        const long = (m.right + p.tracking * (p.text.length - 1)) * p.size * p.condense;
        const [x0, x1, y0, y1] = p.turn ? [p.x - m.ascent * p.size, p.x, p.y - long, p.y] : [p.x, p.x + long, p.y - m.ascent * p.size, p.y];
        const what = `${kind} ${w}x${h} "${p.text}"`;
        expect(x0, what).toBeGreaterThanOrEqual(10 - 0.01);
        expect(x1, what).toBeLessThanOrEqual(10 + w + 0.01);
        expect(y0, what).toBeGreaterThanOrEqual(20 - 0.01);
        expect(y1, what).toBeLessThanOrEqual(20 + h + 0.01);
        expect(p.condense).toBeGreaterThanOrEqual(CONDENSE - 1e-9);
        expect(p.condense).toBeLessThanOrEqual(1);
      }
    }
  });

  it('paints every letter at the size the layout chose, even the first time a word is seen', () => {
    const drawn: { text: string; font: string }[] = [];
    let font = '';
    const nothing = () => {};
    const ctx = {
      get font() { return font; }, set font(v: string) { font = v; },
      measureText: (t: string) => { const size = Number(/([\d.]+)px/.exec(font)![1]); return { width: t.length * 0.6 * size, actualBoundingBoxLeft: 0, actualBoundingBoxRight: t.length * 0.6 * size, actualBoundingBoxAscent: 0.7 * size, actualBoundingBoxDescent: 0 }; },
      fillText: (text: string) => drawn.push({ text, font }), strokeText: (text: string) => drawn.push({ text, font }),
      save: nothing, restore: nothing, beginPath: nothing, rect: nothing, clip: nothing, translate: nothing, scale: nothing, rotate: nothing,
    } as unknown as CanvasRenderingContext2D;
    paintSign(ctx, { text: 'Spaced Out Lettering', font: 0, caps: 'upper', tracking: 0.1, kind: 'fascia', x: 0, y: 0, w: 900, h: 80 });
    expect(drawn.map((d) => d.text).join('')).toBe('SPACEDOUTLETTERING');
    expect(new Set(drawn.map((d) => d.font)).size).toBe(1);
    expect(drawn[0]!.font).not.toContain('200px');
  });

  it('puts the postcode and borough in the second grey', () => {
    const placed = layoutSign(plateJob(plateLines('Old Compton Street', 'Westminster', 'W1D 5JT'), { x: 0, y: 0, w: 512, h: 160 }), measure);
    expect(placed.filter((p) => p.grey === 1).map((p) => p.text).join(' ')).toBe('OLD COMPTON STREET');
    expect(placed.filter((p) => p.grey < 1).map((p) => p.text)).toEqual(['W1', 'CITY OF WESTMINSTER']);
  });
});

describe('files', () => {
  it('ships the fonts that the code asks for, in the same order', () => {
    const listed = JSON.parse(readFileSync('public/fonts/signs/fonts.json', 'utf8')) as { family: string; file: string; weight: number }[];
    expect(listed.map(({ family, file, weight }) => ({ family, file, weight }))).toEqual(FONTS);
    for (const f of FONTS) expect(existsSync(`public/fonts/signs/${f.file}`)).toBe(true);
    expect(Object.keys(F).length).toBe(FONTS.length);
  });
});
