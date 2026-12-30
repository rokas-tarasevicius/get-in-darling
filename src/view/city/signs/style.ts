/** How a shop sign looks, what an unnamed shop is called and when it is open. Pure and deterministic: runs in a worker. */
import type { ShopKind } from '@/contracts/tile';

type RGB = [number, number, number];

export interface SignStyle {
  /** Index into FONTS. */ font: number;
  caps: 'upper' | 'title' | 'lower';
  /** Extra letter spacing, em. */ tracking: number;
  /** Fascia board colour, linear 0-1. */ bg: RGB;
  /** Letter colour, linear 0-1. */ ink: RGB;
  /** At night: unlit, lamps on the board, glowing letters, light behind letters, whole box glows, neon tube. */
  lit: 'none' | 'spot' | 'face' | 'halo' | 'box' | 'neon';
  /** Light colour for lit signs, linear 0-1. */ glow: RGB;
  /** Small second line, e.g. 'EST. 1928'. */ sub?: string;
}

/** Same order as public/fonts/fonts.json. */
export const FONTS: { family: string; file: string; weight: number }[] = [
  { family: 'BL Roman', file: 'roman.woff2', weight: 400 },
  { family: 'BL Garamond', file: 'garamond.woff2', weight: 700 },
  { family: 'BL Didone', file: 'didone.woff2', weight: 600 },
  { family: 'BL Grotesque', file: 'grotesque.woff2', weight: 800 },
  { family: 'BL Geometric', file: 'geometric.woff2', weight: 400 },
  { family: 'BL Gothic', file: 'gothic.woff2', weight: 400 },
  { family: 'BL Humanist', file: 'humanist.woff2', weight: 600 },
  { family: 'BL Victorian', file: 'victorian.woff2', weight: 900 },
  { family: 'BL Brush', file: 'brush.woff2', weight: 400 },
  { family: 'BL Monoline', file: 'monoline.woff2', weight: 400 },
  { family: 'BL Deco', file: 'deco.woff2', weight: 400 },
  { family: 'BL Slab', file: 'slab.woff2', weight: 700 },
  { family: 'BL Typewriter', file: 'typewriter.woff2', weight: 700 },
  { family: 'BL Handdrawn', file: 'handdrawn.woff2', weight: 700 },
  { family: 'BL Nameplate', file: 'nameplate.woff2', weight: 700 },
];
/** Font numbers by name, for readable tables here and for callers that need one particular face. */
export const F = {
  roman: 0, garamond: 1, didone: 2, grotesque: 3, geometric: 4, gothic: 5, humanist: 6, victorian: 7,
  brush: 8, monoline: 9, deco: 10, slab: 11, typewriter: 12, handdrawn: 13, nameplate: 14,
} as const;
type Face = keyof typeof F;
/** Script faces are illegible in capitals. */
const SCRIPT: ReadonlySet<Face> = new Set(['brush', 'monoline']);

// ---------------------------------------------------------------- deterministic chance

function hash(text: string, seed: number): number {
  let h = 0x811c9dc5 ^ Math.imul(Math.floor(seed) | 0, 0x9e3779b1);
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
type Rng = () => number;
/** mulberry32 */
function rng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = <T>(r: Rng, list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(r() * list.length))]!;
/** Pairs of [thing, weight]. */
function weigh<T>(r: Rng, table: readonly (readonly [T, number])[]): T {
  let at = r() * table.reduce((sum, [, w]) => sum + w, 0);
  for (const [thing, w] of table) if ((at -= w) < 0) return thing;
  return table[table.length - 1]![0];
}

// ---------------------------------------------------------------- paint

function linear(hex: string): RGB {
  const c = (i: number) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return Math.round((v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * 1e4) / 1e4;
  };
  return [c(1), c(3), c(5)];
}
/** Board colours as sRGB hex. The first row is the dark heritage paint that covers half of central London. */
const PAINT = {
  soot: '#1c1d1e', lead: '#2e3336', slate: '#3b4448', bottle: '#1b3329', racing: '#14392c', moss: '#3c4a37', oxblood: '#4a1b1f', claret: '#5c222c',
  aubergine: '#38242f', ink: '#182438', navy: '#1f3049', petrol: '#1e4149', teal: '#2f5f60', tobacco: '#4a3524', walnut: '#33251c',
  cream: '#e4d9bf', bone: '#d8d0bd', stone: '#b9b09c', chalk: '#e8e4d9', putty: '#a39a86', sage: '#8c977f', eggshell: '#a9bcb4', plaster: '#cfab9b', ochre: '#b58a35',
  zinc: '#8a8e8f', charcoal: '#26292b', white: '#efeee8',
  red: '#b3201f', yellow: '#e6b41c', blue: '#1c4a94', green: '#1a6b3c', orange: '#d4601d', purple: '#54296f', sky: '#3c86b8', pink: '#c9527c',
} as const;
type Paint = keyof typeof PAINT;
const INK = { gold: '#c89b48', leaf: '#dcbd7c', cream: '#ece0c2', white: '#f3f1ea', black: '#17181a', soot: '#26282a', claret: '#5c222c', bottle: '#1b3329', navy: '#1f3049', red: '#b3201f', yellow: '#f0c22c', brass: '#a98a55' } as const;
type Ink = keyof typeof INK;
const LIGHT: Record<'candle' | 'warm' | 'neutral' | 'cool' | 'ruby' | 'coral' | 'amber' | 'pink' | 'ice' | 'green' | 'violet', RGB> = {
  candle: [1, 0.62, 0.3], warm: [1, 0.74, 0.46], neutral: [1, 0.88, 0.72], cool: [0.86, 0.94, 1],
  ruby: [1, 0.05, 0.035], coral: [1, 0.17, 0.07], amber: [1, 0.42, 0.06], pink: [1, 0.12, 0.3], ice: [0.38, 0.72, 1], green: [0.12, 0.9, 0.34], violet: [0.42, 0.2, 1],
};
type Light = keyof typeof LIGHT;

/** A board and the inks that a signwriter would put on it. */
type Board = readonly [Paint, readonly Ink[]];
const DARK: readonly Board[] = [
  ['soot', ['gold', 'cream', 'white', 'leaf']], ['lead', ['cream', 'white', 'leaf']], ['slate', ['white', 'cream']], ['bottle', ['gold', 'cream', 'leaf']],
  ['racing', ['gold', 'cream']], ['moss', ['cream', 'leaf']], ['oxblood', ['gold', 'cream']], ['claret', ['cream', 'leaf']], ['aubergine', ['cream', 'leaf']],
  ['ink', ['gold', 'cream', 'white']], ['navy', ['cream', 'white', 'leaf']], ['petrol', ['cream', 'leaf']], ['walnut', ['gold', 'leaf']],
];
const PALE: readonly Board[] = [
  ['cream', ['black', 'claret', 'bottle']], ['bone', ['black', 'navy']], ['stone', ['black', 'navy']], ['chalk', ['black', 'soot', 'navy']], ['putty', ['black', 'white']],
  ['sage', ['black', 'white']], ['eggshell', ['black', 'navy']], ['plaster', ['black', 'claret']], ['ochre', ['black', 'soot']], ['teal', ['cream', 'white']], ['zinc', ['white', 'black']],
];
const PLASTIC: readonly Board[] = [
  ['red', ['white', 'yellow']], ['yellow', ['red', 'black']], ['blue', ['white', 'yellow']], ['green', ['white', 'yellow']], ['white', ['red', 'black', 'navy', 'bottle']],
  ['orange', ['white', 'black']], ['purple', ['white', 'yellow']], ['charcoal', ['yellow', 'white']], ['sky', ['white']],
];
const PLAIN: readonly Board[] = [['charcoal', ['white']], ['soot', ['white']], ['white', ['black', 'soot']], ['chalk', ['black']], ['zinc', ['white', 'black']], ['lead', ['white']]];

// ---------------------------------------------------------------- one recipe per kind of shop

type Weights<T> = readonly (readonly [T, number])[];
interface Recipe {
  boards: Weights<readonly Board[]>;
  faces: Weights<Face>;
  lit: Weights<SignStyle['lit']>;
  glow: readonly Light[];
  /** Chance of a second line, and what it can say. */ sub: readonly [number, readonly string[]];
  /** Share of signs painted in lower or title case instead of capitals. */ mixed: number;
}
const WHITE_LIGHT: readonly Light[] = ['warm', 'warm', 'neutral'];
const RECIPE: Record<ShopKind, Recipe> = {
  shop: {
    boards: [[DARK, 5], [PALE, 4], [PLAIN, 3], [PLASTIC, 1]],
    faces: [['roman', 3], ['humanist', 3], ['geometric', 3], ['grotesque', 3], ['slab', 3], ['garamond', 2], ['gothic', 1], ['brush', 1], ['victorian', 1]],
    lit: [['none', 60], ['spot', 20], ['face', 9], ['halo', 8], ['box', 3]], glow: WHITE_LIGHT,
    sub: [0.22, ['LONDON', 'EST. 1928', 'EST. 1894', 'EST. 1961', 'KEYS CUT · REPAIRS', 'GIFTS & STATIONERY', 'HARDWARE & HOUSEHOLD', 'BY APPOINTMENT']], mixed: 0.4,
  },
  cafe: {
    boards: [[DARK, 4], [PALE, 6], [PLAIN, 1], [PLASTIC, 1]],
    faces: [['geometric', 4], ['typewriter', 3], ['handdrawn', 3], ['brush', 3], ['slab', 2], ['humanist', 2], ['grotesque', 2], ['garamond', 1]],
    lit: [['none', 30], ['spot', 42], ['face', 12], ['halo', 8], ['neon', 8]], glow: ['warm', 'candle', 'coral'],
    sub: [0.3, ['COFFEE', 'ESPRESSO BAR', 'BREAKFAST ALL DAY', 'SANDWICHES', 'TEAS & CAKES', 'EST. 1953']], mixed: 0.55,
  },
  restaurant: {
    boards: [[DARK, 7], [PALE, 3], [PLAIN, 1], [PLASTIC, 1]],
    faces: [['garamond', 4], ['roman', 3], ['didone', 2], ['brush', 3], ['monoline', 2], ['geometric', 2], ['deco', 2], ['humanist', 1], ['gothic', 1]],
    lit: [['none', 14], ['spot', 40], ['halo', 20], ['face', 16], ['neon', 10]], glow: ['warm', 'candle', 'warm', 'coral', 'ruby'],
    sub: [0.24, ['RESTAURANT', 'RESTAURANT & BAR', 'DINING ROOM', 'KITCHEN', 'EST. 1967', 'EST. 1949', 'WINE & SMALL PLATES']], mixed: 0.5,
  },
  pub: {
    boards: [[DARK, 9], [PALE, 1]],
    faces: [['victorian', 6], ['slab', 2], ['gothic', 2], ['roman', 2], ['garamond', 1], ['deco', 1]],
    lit: [['spot', 88], ['none', 4], ['halo', 5], ['face', 3]], glow: ['candle', 'warm'],
    sub: [0.5, ['EST. 1742', 'EST. 1811', 'EST. 1868', 'EST. 1690', 'FREE HOUSE', 'ALES & STOUT', 'DINING ROOM UPSTAIRS', 'WINES · SPIRITS · ALES', 'FINE ALES & PIES', 'PUBLIC HOUSE']], mixed: 0.25,
  },
  bar: {
    boards: [[DARK, 8], [PLAIN, 3]],
    faces: [['deco', 4], ['monoline', 3], ['geometric', 2], ['gothic', 3], ['didone', 2], ['brush', 2], ['grotesque', 1]],
    lit: [['neon', 32], ['none', 8], ['halo', 22], ['spot', 24], ['face', 14]], glow: ['ruby', 'coral', 'coral', 'warm', 'amber', 'warm', 'ruby', 'ice'],
    sub: [0.25, ['COCKTAILS', 'BAR', 'DOWNSTAIRS', 'WINE BAR', 'LATE', 'BAR & BILLIARDS']], mixed: 0.45,
  },
  club: {
    boards: [[DARK, 6], [PLAIN, 5]],
    faces: [['deco', 4], ['grotesque', 3], ['gothic', 3], ['geometric', 2], ['monoline', 1]],
    lit: [['neon', 46], ['none', 8], ['face', 22], ['halo', 24]], glow: ['ruby', 'ruby', 'coral', 'coral', 'pink', 'amber', 'warm', 'violet'],
    sub: [0.3, ['MEMBERS', 'LATE', 'LIVE MUSIC', 'DOWNSTAIRS', 'JAZZ · BLUES · SOUL']], mixed: 0.15,
  },
  takeaway: {
    boards: [[PLASTIC, 9], [DARK, 1]],
    faces: [['gothic', 5], ['grotesque', 5], ['slab', 2], ['brush', 3], ['humanist', 1]],
    lit: [['box', 66], ['face', 22], ['none', 6], ['neon', 6]], glow: ['neutral', 'cool', 'neutral', 'warm'],
    sub: [0.75, ['HOT FOOD TO TAKE AWAY', 'EAT IN OR TAKE AWAY', 'OPEN LATE', 'FREE DELIVERY']], mixed: 0.4,
  },
  supermarket: {
    boards: [[PLASTIC, 7], [PLAIN, 2], [DARK, 1]],
    faces: [['grotesque', 7], ['humanist', 3], ['geometric', 2], ['slab', 1]],
    lit: [['box', 58], ['face', 34], ['none', 8]], glow: ['neutral', 'cool', 'cool'],
    sub: [0.5, ['FOOD & WINE', 'OPEN 7 DAYS', 'FRUIT & VEG · GROCERIES', 'YOUR LOCAL STORE', 'OPEN 24 HOURS']], mixed: 0.6,
  },
  pharmacy: {
    boards: [[[['green', ['white']], ['white', ['bottle', 'navy']], ['blue', ['white']]], 5], [DARK, 3], [PALE, 2]],
    faces: [['humanist', 6], ['geometric', 2], ['grotesque', 2], ['roman', 2]],
    lit: [['none', 25], ['box', 35], ['face', 28], ['neon', 12]], glow: ['cool', 'neutral', 'green'],
    sub: [0.5, ['PHARMACY', 'DISPENSING CHEMIST', 'PRESCRIPTIONS', 'CHEMIST', 'EST. 1887']], mixed: 0.5,
  },
  bank: {
    boards: [[[['ink', ['white', 'leaf']], ['navy', ['white']], ['bottle', ['white', 'leaf']], ['soot', ['white', 'leaf']], ['stone', ['black']]], 1]],
    faces: [['humanist', 3], ['roman', 4], ['geometric', 2], ['garamond', 2]],
    lit: [['none', 50], ['face', 28], ['halo', 22]], glow: ['neutral', 'cool'],
    sub: [0.12, ['ESTABLISHED 1786', 'BANKERS', 'BUREAU DE CHANGE']], mixed: 0.5,
  },
  hotel: {
    boards: [[DARK, 6], [PALE, 4]],
    faces: [['roman', 5], ['garamond', 4], ['didone', 2], ['deco', 2], ['geometric', 1]],
    lit: [['spot', 38], ['halo', 32], ['face', 24], ['none', 6]], glow: ['warm', 'candle', 'neutral'],
    sub: [0.2, ['LONDON', 'ROOMS', 'VACANCIES']], mixed: 0.2,
  },
  theatre: {
    boards: [[[['oxblood', ['leaf', 'cream']], ['soot', ['leaf', 'white', 'cream']], ['claret', ['leaf']], ['cream', ['claret', 'black']], ['ink', ['leaf']]], 1]],
    faces: [['deco', 5], ['victorian', 4], ['roman', 2], ['didone', 1]],
    lit: [['face', 45], ['neon', 20], ['box', 20], ['halo', 10], ['none', 5]], glow: ['warm', 'candle', 'warm', 'ruby'],
    sub: [0, []], mixed: 0,
  },
  cinema: {
    boards: [[[['soot', ['white', 'yellow']], ['oxblood', ['cream']], ['charcoal', ['white']], ['ink', ['white']]], 1]],
    faces: [['deco', 5], ['grotesque', 3], ['geometric', 2], ['gothic', 2]],
    lit: [['face', 40], ['neon', 35], ['box', 20], ['none', 5]], glow: ['warm', 'ruby', 'coral', 'ice', 'neutral'],
    sub: [0.2, ['CINEMA', 'PICTURES', 'BAR & SCREENS']], mixed: 0.2,
  },
  office: {
    boards: [[PLAIN, 6], [DARK, 3], [PALE, 1]],
    faces: [['geometric', 5], ['humanist', 3], ['grotesque', 2], ['roman', 2]],
    lit: [['none', 78], ['halo', 14], ['face', 8]], glow: ['neutral', 'cool'], sub: [0, []], mixed: 0.55,
  },
  station: {
    boards: [[[['navy', ['white']], ['blue', ['white']], ['white', ['navy']], ['cream', ['navy']], ['oxblood', ['cream']]], 1]],
    faces: [['humanist', 8], ['geometric', 1]], lit: [['box', 70], ['face', 25], ['none', 5]], glow: ['neutral', 'cool'], sub: [0, []], mixed: 0.2,
  },
  salon: {
    boards: [[PALE, 5], [PLAIN, 4], [DARK, 3], [[['pink', ['white']]], 1]],
    faces: [['geometric', 4], ['didone', 4], ['brush', 2], ['monoline', 1], ['grotesque', 2], ['roman', 1]],
    lit: [['none', 38], ['spot', 18], ['face', 18], ['halo', 14], ['neon', 7], ['box', 5]], glow: ['neutral', 'warm', 'pink'],
    sub: [0.4, ['HAIR', 'HAIR & BEAUTY', 'BARBERS', 'NAILS · BROWS', 'EST. 1974']], mixed: 0.5,
  },
  bookshop: {
    boards: [[DARK, 8], [PALE, 3]],
    faces: [['garamond', 5], ['roman', 3], ['victorian', 2], ['slab', 2], ['typewriter', 1], ['humanist', 1]],
    lit: [['none', 34], ['spot', 66]], glow: ['warm', 'candle'],
    sub: [0.6, ['BOOKS BOUGHT & SOLD', 'ANTIQUARIAN & SECONDHAND', 'RARE BOOKS & PRINTS', 'NEW & USED BOOKS', 'MAPS · PRINTS · BOOKS', 'EST. 1904']], mixed: 0.4,
  },
  fashion: {
    boards: [[PLAIN, 6], [PALE, 3], [DARK, 4]],
    faces: [['didone', 6], ['geometric', 5], ['roman', 3], ['grotesque', 3], ['garamond', 1]],
    lit: [['none', 24], ['halo', 32], ['face', 26], ['spot', 18]], glow: ['neutral', 'warm', 'cool'],
    sub: [0.14, ['LONDON', 'TAILORS', 'LONDON · MILAN', 'BESPOKE', 'EST. 1906']], mixed: 0.25,
  },
  offlicence: {
    boards: [[PLASTIC, 8], [DARK, 2]],
    faces: [['gothic', 3], ['grotesque', 5], ['slab', 3], ['humanist', 2], ['brush', 1]],
    lit: [['box', 72], ['none', 8], ['neon', 8], ['face', 12]], glow: ['cool', 'neutral', 'neutral'],
    sub: [0.8, ['WINES & SPIRITS', 'OFF LICENCE · GROCERIES', 'BEERS · WINES · SPIRITS', 'NEWS · TOBACCO · LOTTERY', 'FOOD & WINE', 'OPEN LATE']], mixed: 0.35,
  },
  betting: {
    boards: [[[['red', ['white', 'yellow']], ['green', ['white', 'yellow']], ['blue', ['white', 'yellow']], ['charcoal', ['yellow']]], 1]],
    faces: [['grotesque', 5], ['gothic', 4], ['humanist', 1]],
    lit: [['box', 60], ['face', 25], ['none', 15]], glow: ['neutral', 'cool'],
    sub: [0.35, ['BOOKMAKERS', 'TURF ACCOUNTANTS', 'RACING · FOOTBALL · NUMBERS']], mixed: 0.4,
  },
  empty: {
    boards: [[PLAIN, 4], [DARK, 3], [PALE, 2]], faces: [['grotesque', 1], ['humanist', 1]],
    lit: [['none', 1]], glow: ['neutral'], sub: [0, []], mixed: 0.2,
  },
};

/** What a takeaway sells, read off its name. They are not shy of saying it twice. */
const MENU: readonly (readonly [RegExp, string])[] = [
  [/fish|plaice|cod(?!e)|fry\b|chipp/i, 'FISH & CHIPS'], [/pizz|napoli|slice/i, 'PIZZA · PASTA · KEBAB'], [/chick|wing|cluck/i, 'FRIED CHICKEN · BURGERS'], [/burger/i, 'BURGERS · SHAKES · FRIES'],
  [/kebab|grill|istanbul|bosph|sultan|turk/i, 'KEBABS · BURGERS · CHIPS'], [/curry|taj|tandoor|spice/i, 'CURRIES · NAAN · BIRYANI'], [/wok|dragon|noodle|peking|china/i, 'NOODLES · RICE · DUMPLINGS'], [/falafel/i, 'FALAFEL · HUMMUS · WRAPS'],
];
const luminance = ([r, g, b]: RGB): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const words = (text: string): string[] => text.toUpperCase().match(/[A-Z\u00c0-\u00dc]{3,}/g) ?? [];
/** 'Crown Wines' does not need 'WINES & SPIRITS' under it. Plurals count as the same word. */
function repeats(name: string, sub: string): boolean {
  const said = words(name).map((w) => w.replace(/S$/, ''));
  return words(sub).some((w) => said.includes(w.replace(/S$/, '')));
}

/**
 * Deterministic. The look (font, colours, case) hangs on the name when there is one, so two branches of the same shop
 * match each other; the seed decides how that branch is lit.
 */
export function signStyle(kind: ShopKind, name: string, seed: number): SignStyle {
  const recipe = RECIPE[kind];
  const label = name.trim();
  const look = rng(hash(`${kind}|${label.toLowerCase()}`, label ? 0 : seed));
  const here = rng(hash(`${kind}|${label}|lamp`, seed));

  const [paint, inks] = pick(look, weigh(look, recipe.boards));
  let bg = linear(PAINT[paint]);
  let ink = linear(INK[pick(look, inks)]);
  let face = weigh(look, recipe.faces);
  const mixed = look() < recipe.mixed;
  const spacing = look();
  const subChance = look();
  const subPick = look();
  // A script needs lower-case letters, and long names in one are hard to read from a moving cab.
  if (SCRIPT.has(face) && (label.length > 18 || /\d/.test(label))) face = 'garamond';

  // The kind of light goes with the shop; whether it is on tonight goes with this branch.
  const fittings = recipe.lit.filter(([l]) => l !== 'none');
  const off = 1 - fittings.reduce((sum, [, w]) => sum + w, 0) / recipe.lit.reduce((sum, [, w]) => sum + w, 0);
  let fitting: SignStyle['lit'] = fittings.length ? weigh(look, fittings) : 'none';
  if (fitting === 'neon') {
    // Glass tube wants a dark board behind it, and is pale itself when it is off.
    if (luminance(bg) > 0.06) bg = linear(PAINT.soot);
    ink = linear(INK.cream);
  }
  if (fitting === 'box' && luminance(bg) < 0.05) fitting = 'face';
  // Dark letters cannot glow, but they look well with light behind them.
  if (fitting === 'face' && luminance(ink) < 0.3) fitting = 'halo';
  const lit = here() < off ? 'none' : fitting;
  const glowName = pick(look, recipe.glow);
  // Coloured light belongs in a tube. Everything else is a lamp or a white box.
  const whites: readonly Light[] = ['warm', 'neutral', 'cool', 'candle'];
  const glow = fitting === 'neon' || whites.includes(glowName) ? glowName : 'warm';

  const caps: SignStyle['caps'] = SCRIPT.has(face) ? 'title' : face === 'handdrawn' || face === 'victorian' ? (mixed ? 'title' : 'upper')
    : mixed ? (['geometric', 'grotesque', 'typewriter'].includes(face) && spacing < 0.35 ? 'lower' : 'title') : 'upper';
  const wide = caps === 'upper' && ['roman', 'didone', 'geometric', 'garamond', 'humanist'].includes(face);
  const tracking = SCRIPT.has(face) ? 0 : wide ? 0.04 + spacing * 0.14 : face === 'gothic' ? 0.02 + spacing * 0.04 : caps === 'upper' ? spacing * 0.05 : 0;

  const [chance, lines] = recipe.sub;
  const usable = lines.filter((l) => !repeats(label, l));
  const dish = kind === 'takeaway' ? MENU.find(([re]) => re.test(label))?.[1] : undefined;
  const sub = subChance >= chance ? undefined : dish ?? usable[Math.floor(subPick * usable.length)];
  return {
    font: F[face], caps, tracking: Math.round(tracking * 1000) / 1000,
    bg, ink, lit, glow: [...LIGHT[glow]] as RGB,
    ...(sub ? { sub } : {}),
  };
}

// ---------------------------------------------------------------- opening hours

/** Earliest and latest opening, earliest and latest closing, in hours. Rounded to the half hour. */
const HOURS: Record<ShopKind, readonly [number, number, number, number]> = {
  shop: [9, 10.5, 18.5, 21], cafe: [6.5, 8.5, 18.5, 26], restaurant: [11.5, 12.5, 23, 25.5], pub: [11, 12, 23.5, 25], bar: [15, 18, 25, 27.5], club: [21, 22.5, 27, 30], takeaway: [11, 13, 24.5, 28.5],
  supermarket: [6, 8, 23, 26.5], pharmacy: [8, 9.5, 18.5, 23], bank: [9, 10, 16.5, 17.5], hotel: [0, 0, 24, 24], theatre: [10, 11, 23, 24.5], cinema: [10.5, 12.5, 24, 25.5], office: [7.5, 9, 18, 20.5],
  station: [5, 5.5, 24, 25], salon: [9, 10.5, 19, 21.5], bookshop: [9.5, 11, 19, 22.5], fashion: [10, 11, 19, 21], offlicence: [7, 10, 24, 27.5], betting: [8, 9, 21.5, 22.5], empty: [0, 0, 0, 0],
};
/** Hours as decimals; closing may pass 24, so [16, 25.5] is four in the afternoon until half past one. */
export function openHours(kind: ShopKind, seed: number): [number, number] {
  const r = rng(hash(`${kind}|hours`, seed));
  const [open0, open1, close0, close1] = HOURS[kind];
  const half = (a: number, b: number) => Math.round((a + r() * (b - a)) * 2) / 2;
  return [half(open0, open1), half(close0, close1)];
}

const SHUTTERS: Record<ShopKind, number> = {
  shop: 0.14, cafe: 0.1, restaurant: 0.04, pub: 0, bar: 0.06, club: 0.12, takeaway: 0.3, supermarket: 0.2, pharmacy: 0.24, bank: 0, hotel: 0, theatre: 0, cinema: 0, office: 0.02,
  station: 0, salon: 0.12, bookshop: 0.05, fashion: 0.08, offlicence: 0.34, betting: 0.16, empty: 0.3,
};
/** How brightly the window is lit once the shop has shut, against 1 when it is open. Most of the West End leaves the display on. The glass shader has the same sum (`K.SHOP`). `seed` is 0 to 1, in 1/255 steps. */
export const displayLight = (seed: number): number => (seed > 0.12 ? 0.42 + 0.5 * ((seed * 7.3) % 1) : 0.07);
/** When this shop is shut, does a roller shutter come down over it? Rare here: the council does not like them. */
export function shutterClosed(kind: ShopKind, seed: number): boolean {
  return rng(hash(`${kind}|shutter`, seed))() < SHUTTERS[kind];
}

// ---------------------------------------------------------------- street name plates

/** Westminster manner: black name, red postal district, small red borough line. */
export function plateLines(name: string, borough: string, postcode: string): { title: string; borough: string; code: string } {
  const place = borough.trim().replace(/^(city|london borough|royal borough|the royal borough) of /i, '').replace(/ and /gi, ' & ').toUpperCase();
  const line = !place ? ''
    : place === 'WESTMINSTER' ? 'CITY OF WESTMINSTER'
      : place === 'CITY OF LONDON' || place === 'LONDON' || place === 'CITY' ? 'CITY OF LONDON'
        : place.startsWith('KENSINGTON') ? 'THE ROYAL BOROUGH OF KENSINGTON & CHELSEA'
          : `LONDON BOROUGH OF ${place}`;
  // Plates give the old district, 'W1', where the post office now writes 'W1D 5JT'.
  const code = /^\s*([A-Z]{1,2}\d{1,2})/i.exec(postcode)?.[1]?.toUpperCase() ?? '';
  return { title: name.trim().replace(/\s+/g, ' ').replace(/'/g, '’').toUpperCase(), borough: line, code };
}
