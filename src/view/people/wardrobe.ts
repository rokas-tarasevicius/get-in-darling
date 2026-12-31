import type { Body } from './cast';

/**
 * What passers-by have on: which bodies are about in which part of the year, and the colours of every piece they wear. The bodies come in the clothes they were photographed in, half of them
 * black, so the cloth is dyed piece by piece (`dye.ts`) and not as a whole: a red coat over blue jeans, and not a black coat with a breath of red.
 */
export type Season = 'cold' | 'mild' | 'warm';
export interface When { month: number; minutes: number; weekday?: number; /** 0 to 1. */ rain?: number }
export const seasonOf = (month: number): Season => (month >= 6 && month <= 8 ? 'warm' : month === 4 || month === 5 || month === 9 || month === 10 ? 'mild' : 'cold');

/** As it was photographed. */ export const AS_IS = -1;
export const PLAIN = 0, STRIPES = 1, CHECK = 2, FLOWERS = 3, QUILT = 4, HI_VIS = 5, BLOCK = 6, TEAM = 7;
export interface Wear {
  top: number; /** The second colour of a pattern. */ accent: number; inner: number; legs: number; hair: number; pattern: number; /** Metres that the coat stands off the body. */ bulk: number;
}
export type GearKind = 'pack' | 'scarf' | 'beanie' | 'bobble' | 'cap' | 'sunhat' | 'shades' | 'tote' | 'phone';
export interface Gear { kind: GearKind; colour: number }

/** Twelve bodies a season, in the order of `streetLook`. The four that the front page waits for (`firstBodies`) are among them, or stand in until the others are there. */
export const wardrobes: Record<Season, readonly Body[]> = {
  cold: ['m7', 'f9', 'm12', 'f14', 'm4', 'bf1', 'm3', 'f7', 'm17', 'f5', 'bm2', 'bf2'],
  mild: ['m7', 'f9', 'm12', 'f14', 'm4', 'bf1', 'm8', 'f8', 'm17', 'f5', 'm6', 'f17'],
  warm: ['m8', 'f8', 'm12', 'f11', 'm1', 'bf1', 'm9', 'f3', 'm6', 'f17', 'm11', 'f1'],
};
type Kind = 'coat' | 'sport' | 'suit' | 'knit' | 'tee' | 'shirt' | 'dress';
const KIND: Partial<Record<Body, Kind>> = {
  m7: 'coat', f9: 'coat', m12: 'sport', f14: 'knit', m4: 'sport', bf1: 'suit', m3: 'coat', f7: 'coat', m17: 'sport', f5: 'coat', bm2: 'suit', bf2: 'coat',
  m8: 'shirt', f8: 'tee', m6: 'tee', f17: 'tee', f11: 'dress', m1: 'tee', m9: 'tee', f3: 'tee', m11: 'shirt', f1: 'shirt',
};
// Twelve of each, as many as `streetLook` tells apart. In January a third are dark, because Londoners are; the rest are what one remembers.
const DYES: Record<string, readonly number[]> = {
  coat: [0x24262c, 0xa8835a, 0x263250, 0x9e2f33, 0x8e9092, 0xb98a3a, 0x3f4247, 0x3c5f94, 0x565f42, 0xc4b89f, 0x64283a, 0x2c4f57],
  sport: [0x25282d, 0xbd9130, 0x26385f, 0xa93236, 0x7e868c, 0x2f6e6e, 0xb8622f, 0x426d9e, 0x4f5f42, 0xc6bca6, 0x4a4d53, 0x7597ad],
  suit: [0x232b3f, 0x74787e, 0x2a2c31, 0xa08a6c, 0x37435a, 0x55595f, 0x5c2c38, 0xb3ab9b, 0x34454c, 0x3a3d43, 0x44556f, 0x5d5148],
  knit: [0xc2b59c, 0x94413c, 0x3c5273, 0xb38d42, 0x8b8e91, 0x5f7059, 0xb0777c, 0x2c3247, 0xcfc7b6, 0x673b4b, 0x7b6249, 0x44797a],
  tee: [0xe2dfd8, 0x2d3850, 0xc4705c, 0x93afc4, 0xd2b35a, 0x303338, 0x7f9674, 0xb13d3c, 0xb4b7ba, 0x3f78a8, 0xd3a5ac, 0x54908a],
  shirt: [0xe4e2dc, 0xa3bad2, 0xd3adb0, 0x54749c, 0xd8cdb2, 0x8d9f83, 0x323e58, 0xc9ccd1, 0xb98460, 0x7597a3, 0xe6e3dd, 0xa3595e],
  dress: [0xe2dccf, 0xb84a42, 0x44699c, 0xd4b25a, 0x2e3654, 0xcf8c82, 0x588871, 0xe4dfd5, 0xbd7892, 0x86a9bf, 0x774b6b, 0xc27a4c],
  linen: [0xbfb091, 0xdcd7cb, 0x40506f, 0x98a18a, 0xb1b4b7, 0x8ba3b7, 0xa8835a, 0x5f7490, 0xcfc3ab, 0x54665f, 0xb58f7f, 0x7a7f84],
};
const LEGS = { cold: [AS_IS, 0x24262b, 0x3e4d61, 0x2b3448, AS_IS, 0x505459, 0x927c5c, 0x1f2126, 0x55697f, 0x5c4f43], mild: [AS_IS, 0x3e4d61, 0xa08b69, 0x2b3448, AS_IS, 0x6a8199, 0x2a2c31, 0x747779], warm: [AS_IS, 0x8197ac, 0xd6d1c5, 0xae9a76, AS_IS, 0x566d86, 0x2b3448, 0x838a74, 0x35373c, 0xc4b594] };
const SHIRTS = [0xf1efea, 0xb9d0e8, 0xeef0f2, 0xe7c9c9, 0xc9ccd0, 0x33405e, 0xd9b45a, 0x9c3a40];
const HAIR = [AS_IS, AS_IS, AS_IS, 0x3a281c, 0x4a3324, 0x5c4029, 0x67402a, 0x7d6241, 0x2c211b, AS_IS], GREY = [0x7f7c79, 0x9c9893, 0x625f5c, 0xaaa59e];
const WOOL = [0xa03034, 0xb58a38, 0xcfc7b5, 0x3f659b, 0x7f8286, 0x35666a, 0x26324e, 0xa56a7e, 0x565f42, 0x303238, 0xb0623a, 0x64283a, 0x8a745a, 0x4b4e54], PACKS = [0x26282d, 0x35383e, 0xa03336, 0x35588c, 0xb58a35, 0x4f5a40, 0x6f757a, 0x2f6a69, 0x26324e, 0x26282d], BAGS = [0xb9b2a0, 0xa8946c, 0x26324e, 0x8e2f33, 0x5e412c, 0x2b2c30];
/** Heads with so much hair on them that no hat goes over it. */ const BUSHY = new Set<Body>(['m4', 'm17', 'f5', 'f3', 'm15', 'f1', 'm1', 'm6', 'f9', 'f11', 'f14', 'bf2', 'f8', 'm7', 'm8', 'm11', 'bm2']);

/** Numbers between 0 and 1 out of one seed, always the same ones. */
function dice(seed: number): () => number { let n = seed | 0; return () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = <T>(of: readonly T[], r: number): T => of[Math.floor(r * of.length)]!;

/** Clothes for one passer-by. `slot` is the colour that `streetLook` knows of, `seed` settles all the rest. */
export function wearFor(seed: number, slot: number, body: Body, age: number, when: When): { wear: Wear; gear: Gear[] } {
  const season = seasonOf(when.month), r = dice(seed), kind = KIND[body] ?? 'tee', hour = when.minutes / 60, weekend = when.weekday === 0 || when.weekday === 6, rush = !weekend && ((hour >= 7 && hour < 9.7) || (hour >= 16.8 && hour < 19.2)), day = hour >= 9.5 && hour < 18.5;
  const wear: Wear = { top: pick(DYES[kind === 'coat' || kind === 'suit' ? (season === 'warm' ? 'linen' : kind) : kind]!, slot / 12), accent: 0xf1efea, inner: pick(SHIRTS, r()), legs: pick(LEGS[season], r()), hair: age > 62 ? pick(GREY, r()) : pick(HAIR, r()), pattern: PLAIN, bulk: 0 }, gear: Gear[] = [], p = r(), q = r();
  switch (kind) {
    case 'coat': case 'knit':
      if (body === 'm3' && slot % 6 === 0) wear.top = AS_IS; else if (kind === 'coat' && p > 0.9) { wear.pattern = CHECK; [wear.top, wear.accent] = pick([[0x8a745a, 0x5a4a3a], [0x6b6e72, 0x3f4247], [0x3c4a63, 0x263250], [0x7a3436, 0x3a2226]] as const, q); }
      if (season === 'cold') wear.bulk = kind === 'coat' ? 0.012 : 0.006; break;
    case 'sport':
      if (body === 'm12' && slot % (season === 'cold' ? 4 : 2) === 2 % (season === 'cold' ? 4 : 2)) wear.top = AS_IS; // his denim jacket
      else if (season === 'cold' && body !== 'm17') { wear.pattern = QUILT; wear.bulk = 0.022; } else if (body === 'm17') { wear.inner = pick([0xf1efea, 0x272a30, 0xd9a321, 0x8e979e, 0x24407a, 0xf1efea], q); wear.bulk = 0.008; }
      break;
    case 'suit': if (body === 'bm2' && wear.top === 0x5c2c38) wear.top = 0x343a48; wear.legs = season === 'warm' && p < 0.4 ? 0xf0ebdf : wear.top; wear.inner = pick(SHIRTS.slice(0, 5), q); if (season === 'cold') wear.bulk = 0.004; break;
    case 'tee':
      if (body === 'm1') { if (p < 0.4) { wear.accent = q < 0.5 ? 0x2c3a5e : 0xc9464a; } if (wear.legs === AS_IS || wear.legs === 0x35373c) wear.legs = 0xc3ab80; }
      else if (p < 0.2) { wear.pattern = STRIPES; wear.top = 0xf0ede6; wear.accent = pick([0x2c3a5e, 0xb93a3c, 0x2f3238], q); }
      else if (p < 0.27 && body.startsWith('m')) { wear.pattern = TEAM; wear.top = pick([0xc62f30, 0x2f62ad, 0xf0ede6, 0x7fb0d3], q); wear.accent = wear.top === 0xf0ede6 ? 0x26283a : 0xf0ede6; }
      else if (p > 0.82 && body.startsWith('f')) { wear.pattern = FLOWERS; wear.accent = pick([0xf4efe4, 0xe88f86, 0xf0c550], q); }
      break;
    case 'shirt': if (rush) wear.top = pick([0xf1efea, 0xa9c8e8, 0xc7daee], q); else if (p < 0.3) { wear.pattern = CHECK; wear.accent = pick([0x3a5a86, 0xb5423a, 0xf4f1ec], q); if (wear.top === wear.accent) wear.top = 0xf1efea; } if (rush && p < 0.7) wear.legs = q < 0.5 ? 0x2b3a58 : 0x55595f; break;
    case 'dress': if (p < 0.62) { wear.pattern = FLOWERS; wear.accent = pick([0xf6f1e8, 0xd9473f, 0xf0c550, 0x2b3560], q); if (wear.accent === wear.top) wear.accent = 0xe88f86; } break;
  }
  // Two in five of those on their way to a desk go in something sober.
  if (rush && season !== 'warm' && (kind === 'coat' || kind === 'sport') && r() < 0.4 && wear.top !== AS_IS) { wear.top = pick([0x24262c, 0x26365c, 0x45484f, 0xb98c5a, 0x8e9196], r()); if (wear.pattern === CHECK) wear.pattern = PLAIN; } else r();
  const hat = !BUSHY.has(body) && body !== 'bf1', wet = (when.rain ?? 0) > 0.12, a = r(), b = r(), c = r(), d = r();
  if (season === 'cold') { if (a < 0.36 && kind !== 'sport') gear.push({ kind: 'scarf', colour: pick(WOOL, d) }); if (hat && b < 0.42) gear.push({ kind: b < 0.2 ? 'bobble' : 'beanie', colour: pick(WOOL, r()) }); }
  else if (season === 'mild') { if (a < 0.12 && kind !== 'sport') gear.push({ kind: 'scarf', colour: pick(WOOL, d) }); if (b < 0.1 && day && !wet) gear.push({ kind: 'shades', colour: 0xffffff }); }
  else { if (hat && b < 0.3 && day && !wet) gear.push({ kind: body.startsWith('f') ? 'sunhat' : 'cap', colour: body.startsWith('f') ? pick([0xe6d3a4, 0xf0ebdf, 0xd9b77c], d) : pick(WOOL, d) }); if (a < 0.3 && day && !wet) gear.push({ kind: 'shades', colour: 0xffffff }); }
  if (c < (day ? 0.24 : 0.1)) gear.push({ kind: 'pack', colour: pick(PACKS, r()) }); else if (c < (day ? 0.38 : 0.16)) gear.push({ kind: 'tote', colour: pick(BAGS, r()) });
  return { wear, gear };
}

/** The yellow of a school trip. */ export const VEST = 0xd3e62e;
/** A child on the pavement: bright, because their parents want to find them again. On a school trip everybody wears the same yellow. */
export function childWear(seed: number, when: When, school: boolean): { wear: Wear; gear: Gear[] } {
  const r = dice(seed), season = seasonOf(when.month), top = pick([0xd9a321, 0xc62f30, 0x2f62ad, 0x2f8a86, 0xd86a2c, 0xc56b8a, 0x4b8a43, 0x6d3f93], r()), k = r();
  const wear: Wear = { top: school ? VEST : top, accent: school ? 0xe4e6e4 : 0xf1efea, inner: school ? top : 0xf1efea, legs: school ? 0x3a3f4a : pick([0x3b5478, 0x2b3a58, 0xb79f78, 0x5f8bb8], r()), hair: pick(HAIR, r()), pattern: school ? HI_VIS : season === 'cold' ? QUILT : k < 0.35 ? STRIPES : k < 0.6 ? BLOCK : PLAIN, bulk: season === 'cold' ? 0.02 : school ? 0.008 : 0 }, gear: Gear[] = [];
  if (season === 'cold' && r() < 0.55) gear.push({ kind: 'bobble', colour: pick(WOOL, r()) }); if (school ? r() < 0.6 : r() < 0.3) gear.push({ kind: 'pack', colour: pick(PACKS.slice(1), r()) }); return { wear, gear };
}
