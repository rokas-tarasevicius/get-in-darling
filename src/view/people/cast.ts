import { childWear, seasonOf, wardrobes, wearFor, type When } from './wardrobe';

/** One downloadable fitted outfit, including its face and hairline. Measurements in metres. */
export const bodies = [
  'f1',
  'f2',
  'f3',
  'f4',
  'f5',
  'f7',
  'f8',
  'f9',
  'f11',
  'f12',
  'f13',
  'f14',
  'f15',
  'f17',
  'm1',
  'm2',
  'm3',
  'm4',
  'm5',
  'm6',
  'm7',
  'm8',
  'm9',
  'm10',
  'm11',
  'm12',
  'm13',
  'm14',
  'm15',
  'm17',
  'm18',
  'm20',
  'bf1',
  'bf2',
  'bf3',
  'bf4',
  'bm1',
  'bm2',
  'bm3',
  'bm4',
  'bm5',
  'bm7',
  'p1',
  'p2',
  'med2',
] as const;
export type Body = (typeof bodies)[number];
export type Prop =
  | 'spectacles'
  | 'bow'
  | 'lobster'
  | 'liner'
  | 'hoops'
  | 'case'
  | 'veil'
  | 'santa'
  | 'collar'
  | 'plant'
  | 'hat'
  | 'towel'
  | 'lanyard'
  | 'holdall'
  | 'cage'
  | 'wings'
  | 'rhino'
  | 'bobble'
  | 'beanie'
  | 'pearls'
  | 'scarf'
  | 'felt'
  | 'stopwatch'
  | 'tape'
  | 'wool'
  | 'strap'
  | 'badge'
  | 'helmet'
  | 'map'
  | 'papers'
  | 'pack'
  | 'tieband'
  | 'clip'
  | 'pen'
  | 'brooch'
  | 'budgie'
  | 'shades'
  | 'flowers'
  | 'envelope'
  | 'hood'
  | 'handbag'
  | 'door'
  | 'keys'
  | 'hijab'
  | 'bump'
  | 'rainhood'
  | 'scrub'
  | 'clipboard'
  | 'beret'
  | 'book'
  | 'briefcase'
  | 'bucket'
  | 'cake'
  | 'cap'
  | 'cardboard'
  | 'carrier'
  | 'chef'
  | 'clock'
  | 'cross'
  | 'crown'
  | 'cycle'
  | 'disc'
  | 'ears'
  | 'hardhat'
  | 'keyboard'
  | 'laptop'
  | 'lens'
  | 'nurse'
  | 'panama'
  | 'peak'
  | 'phones'
  | 'pins'
  | 'cone'
  | 'pole'
  | 'police'
  | 'pork'
  | 'rabbit'
  | 'rose'
  | 'scythe'
  | 'stand'
  | 'stethoscope'
  | 'tabwrap'
  | 'tin'
  | 'topper'
  | 'torch'
  | 'tricorn'
  | 'turban'
  | 'wheels';
export interface Look {
  animal?: import('./animals').Animal;
  name: string;
  body: Body;
  age: number;
  height: number;
  build?: number;
  /** Resting forward shoulder angle in radians. */
  posture?: number;
  face?: 'long' | 'broad' | 'fine';
  /** sRGB colour multipliers for the original skin and wardrobe. */
  skin?: number;
  clothes?: number;
  outfit?:
    | 'hi-vis'
    | 'tabard'
    | 'anorak'
    | 'sheepskin'
    | 'tweed'
    | 'football'
    | 'sequins'
    | 'sari'
    | 'tailored'
    | 'gilet'
    | 'leopard'
    | 'fox'
    | 'floral'
    | 'stripes';
  label?: string;
  style?: 'curls' | 'bun' | 'pony' | 'beard' | 'twists' | 'moustache';
  hair?: 'silver' | 'copper' | 'plum' | 'espresso' | 'fair';
  freckles?: boolean;
  /** Ears that run in the family: 1 is clearly bigger and standing off the head, 0 the figure's own. */
  ears?: number;
  makeup?: 'half' | 'stage' | 'wine' | 'coral';
  tired?: boolean;
  props?: readonly Prop[];
  /** Passers-by: the colours of every piece they have on (`wardrobe.ts`), in place of `clothes`, `outfit` and `hair`. */
  wear?: import('./wardrobe').Wear;
  /** What passers-by carry and have on their heads. */
  gear?: readonly import('./wardrobe').Gear[];
  /** The colour of their umbrella. */
  brolly?: number;
}

function person(name: string, body: Body, age: number, height: number, options: Partial<Look> = {}): Look {
  return { name, body, age, height, ...options };
}

/** Fitted looks, keyed by story speaker. Uncast ids get a repeatable extra. */
// prettier-ignore
export const cast: Record<string, Look> = {
  des: person('Des', 'bm3', 77, 1.65, { outfit: 'tailored', clothes: 0x393a42, posture: 0.19, build: 0.94, hair: 'silver', face: 'long', props: ['holdall', 'bobble'] }),
  'dr-geddes': person('Dr Geddes', 'bf3', 37, 1.72, { style: 'bun', hair: 'espresso', clothes: 0x38363b }),
  feathers: person('Lad in feathers', 'm1', 23, 1.78, { props: ['wings'], skin: 0xffc568, clothes: 0xffc046 }),
  'first-ruth': person('Ruth', 'f3', 49, 1.55, { style: 'curls', freckles: true, build: 1.15, face: 'broad', hair: 'copper', clothes: 0xd16a76 }),
  kyle: person('Kyle', 'm9', 34, 1.87, { props: ['lanyard'], build: 1.18, clothes: 0x6290d2 }),
  malcolm: person('Malcolm', 'm6', 58, 1.76, { build: 0.86, face: 'long', props: ['spectacles'], clothes: 0x8f9196 }),
  merle: person('Merle', 'bf1', 79, 1.57, { style: 'curls', posture: 0.015, hair: 'silver', outfit: 'gilet', clothes: 0xac7c93, props: ['hoops', 'towel'] }),
  'mile-six': person('Mile Six', 'f3', 57, 1.65, { outfit: 'gilet', clothes: 0x97979b, hair: 'copper', build: 1.17, freckles: true, face: 'broad', props: ['rhino'] }),
  nicola: person('Nicola', 'f7', 36, 1.55, { outfit: 'hi-vis', label: 'HEAD HEN', style: 'pony', props: ['lanyard'], hair: 'espresso', makeup: 'stage', clothes: 0xff66a7 }),
  pat: person('Pat', 'f14', 67, 1.57, { outfit: 'hi-vis', label: "GROOM'S MUM", style: 'curls', hair: 'silver', face: 'fine', props: ['pearls'], clothes: 0x333f65 }),
  shaf: person('Shaf', 'm12', 26, 1.88, { outfit: 'anorak', style: 'beard', props: ['lanyard'], hair: 'espresso', clothes: 0x7b8168 }),
  shaz: person('Shazia', 'bf1', 35, 1.78, { outfit: 'hi-vis', label: 'HEN 2', build: 1.24, face: 'broad', makeup: 'wine', props: ['hoops'], clothes: 0xffca50 }),
  verna: person('Miss Verna', 'bf4', 83, 1.56, { posture: 0.01, hair: 'silver', props: ['hat', 'pearls'], clothes: 0x263657 }),
  'woman-in-the-road': person('Woman in the road', 'f12', 44, 1.67, { build: 1.12, clothes: 0x947975 }),
  prewitt: person('Mr Prewitt', 'm3', 79, 1.83, { outfit: 'tailored', clothes: 0x33343b, posture: 0, build: 0.9, face: 'long', hair: 'silver', props: ['spectacles', 'felt', 'stopwatch'] }),
  laurie: person('Laurie Beckford', 'm12', 76, 1.66, { outfit: 'tailored', clothes: 0xbb8050, posture: 0.005, build: 0.9, face: 'fine', hair: 'silver', props: ['tape', 'wool'] }),
  imogen: person('Imogen Sarpong', 'bf1', 39, 1.71, { tired: true, skin: 0xe1c8b9, outfit: 'tailored', clothes: 0x394052, props: ['lanyard', 'hoops', 'strap'] }),
  reet: person('Big Reet', 'f15', 62, 1.63, { outfit: 'tabard', posture: 0.095, build: 1.23, face: 'broad', hair: 'copper', props: ['towel', 'pearls'] }),
  terry: person('Terry Noakes', 'm5', 67, 1.78, { outfit: 'gilet', clothes: 0x54533c, build: 1.2, props: ['spectacles', 'badge'] }),
  yusuf: person('Yusuf', 'm4', 26, 1.82, { outfit: 'hi-vis', clothes: 0x9da79f, props: ['helmet', 'map'] }),
  dave: person('Deep-State Dave', 'm13', 54, 1.71, { outfit: 'anorak', build: 1.1, props: ['beanie', 'papers'] }),
  crystal: person('Crystal Pallas', 'p2', 46, 1.88, { outfit: 'sequins', build: 1.19, hair: 'plum', makeup: 'half', props: ['hoops', 'liner'] }),
  'crystal-dad': person('Crystal’s dad', 'm14', 74, 1.65, { face: 'broad', build: 1.12, hair: 'silver', props: ['spectacles'] }),
  lobster: person('The lobster man', 'bm2', 48, 1.84, { props: ['bow', 'lobster'], face: 'long', clothes: 0xa3a5b3 }),
  hen1: person('Steph', 'p1', 29, 1.66, { makeup: 'stage', props: ['hoops'] }),
  hen2: person('Leonie', 'f3', 32, 1.75, { hair: 'plum', makeup: 'wine' }),
  hen3: person('Ash', 'f8', 28, 1.58, { clothes: 0xf1a2bc, props: ['pearls'] }),
  bride: person('Jess', 'f4', 30, 1.71, { outfit: 'anorak', clothes: 0x6b7847, props: ['pack'] }),
  mags: person('Mags', 'bf4', 46, 1.80, { hair: 'espresso', style: 'bun', outfit: 'tailored', clothes: 0x24212c, props: ['spectacles', 'case'] }),
  kofi: person('Kofi Mensah', 'm12', 31, 1.86, { outfit: 'football', clothes: 0x93abad, face: 'long', build: 0.93, tired: true, props: ['lanyard', 'pack'] }),
  getaway: person('Frankie', 'm7', 38, 1.73, { props: ['beanie'], clothes: 0x746a6e }),
  jonty: person('Jonty Askew', 'm6', 25, 1.84, { face: 'fine', hair: 'fair', style: 'curls', build: 0.88, clothes: 0xdd97a2, props: ['tieband'] }),
  bex: person('Bex Thwaite', 'f4', 24, 1.66, { hair: 'copper', freckles: true, build: 1.09, outfit: 'sequins', props: ['clip','bump'] }),
  coins: person('Jean Catchpole', 'f9', 84, 1.58, { posture: 0, hair: 'silver', props: ['scarf'], clothes: 0x343f5c }),
  santa1: person('Santa from the West End', 'm5', 63, 1.8, { clothes: 0xff4642, props: ['santa'], build: 1.18 }),
  'cab-forty': person('Cab forty', 'm12', 28, 1.76, { style: 'beard', hair: 'espresso', outfit: 'tailored', clothes: 0x2b3140, build: 0.92, face: 'fine' }),
  'cab-nine': person('Cab nine', 'm10', 47, 1.8, { face: 'long', outfit: 'anorak', clothes: 0x565a55, props: ['shades'] }),
  'cab-seventeen': person('Cab seventeen', 'f15', 59, 1.63, { hair: 'silver', build: 1.18, face: 'broad', outfit: 'gilet', clothes: 0x232426, props: ['hoops'] }),
  'cab-three': person('Cab three', 'm11', 63, 1.7, { style: 'moustache', hair: 'silver', build: 1.14, outfit: 'tailored', clothes: 0x222a3c }),
  'carnival-constable': person('A new constable', 'm1', 23, 1.8, { hair: 'copper', freckles: true, outfit: 'gilet', clothes: 0x1a2133, props: ['police'] }),
  'carnival-steward': person('A steward on Westbourne Grove', 'm18', 24, 1.84, { style: 'twists', outfit: 'hi-vis', label: 'STEWARD', build: 0.96 }),
  connie: person('Connie Vaux', 'f12', 35, 1.62, { hair: 'copper', style: 'bun', freckles: true, outfit: 'stripes', clothes: 0x9db2cc }),
  footman: person('A man in a tailcoat', 'm1', 28, 1.84, { hair: 'fair', outfit: 'tailored', clothes: 0x17181c, props: ['bow', 'clipboard'] }),
  'marathon-steward': person('A steward, going home', 'm14', 53, 1.8, { build: 1.16, face: 'broad', tired: true, outfit: 'hi-vis', label: 'MARATHON', props: ['lanyard'] }),
  'the-dame': person('The Dame', 'f2', 81, 1.74, { hair: 'silver', style: 'bun', makeup: 'stage', outfit: 'floral', clothes: 0x7a2a3a }),
  verity: person('Verity', 'f11', 27, 1.68, { hair: 'fair', style: 'bun', outfit: 'stripes', clothes: 0xc0902f, props: ['lanyard', 'tape', 'pen'] }),
  santa2: person('Santa from Stratford', 'm10', 49, 1.69, { props: ['santa'], face: 'broad' }),
  marseille: person('Jean-Marc Olivieri', 'm11', 56, 1.72, { style: 'moustache', outfit: 'stripes', clothes: 0x79a2ce, build: 1.21, props: ['shades'] }),
  priest: person('Father Declan Moy', 'bm7', 68, 1.73, { hair: 'silver', build: 1.17, clothes: 0x292d2c, outfit: 'anorak', props: ['collar'] }),
  gerald: person('Gerald Fanshawe-Pike', 'bm3', 62, 1.87, { build: 1.14, hair: 'silver', outfit: 'gilet', clothes: 0x275642, props: ['spectacles', 'lanyard', 'case'] }),
  adler: person('Mrs Lotte Adler', 'bf2', 88, 1.56, { posture: 0.15, hair: 'silver', face: 'fine', outfit: 'tweed', clothes: 0x697446, props: ['pearls', 'hat'] }),
  barrister: person('Bisi Adeyinka KC', 'bf3', 44, 1.68, { outfit: 'tailored', clothes: 0x1c1c21, props: ['spectacles', 'collar', 'case'] }),
  strike1: person('Jess', 'f15', 22, 1.79, { outfit: 'sari' }),
  strike2: person('Sanjay', 'm8', 37, 1.7, { skin: 0xbc9b85 }),
  strike3: person('Sal', 'm15', 51, 1.74),
  strike4: person('Donna', 'f1', 33, 1.61, { build: 1.1 }),
  strike5: person('Ola', 'm17', 28, 1.88),
  chelsea: person('Flower Show regular', 'f14', 52, 1.59, { props: ['plant'] }),
  mudlark: person('Mudlark', 'm18', 23, 1.81),
  labour: person('Annie', 'f7', 35, 1.67, { build: 1.14, props: ['hoops'] }),
  toby: person('Toby', 'm1', 21, 1.84),
  lil: person('Lil', 'f11', 32, 1.77),
  scout: person('Scout', 'f12', 20, 1.6, { hair: 'copper' }),
  neil: person('Neil', 'm2', 36, 1.73),
  ruth: person('Ruthie', 'f13', 46, 1.64, { props: ['hoops'] }),
  paramedic: person('Huw', 'med2', 33, 1.82),
  hasan: person('Hasan', 'bm5', 39, 1.69),
  lydia: person('Lydia', 'f5', 41, 1.77, { outfit: 'tweed', clothes: 0xfda99c, props: ['cage', 'spectacles'] }),
  miles: person('Miles', 'bm1', 49, 1.86),
  ray: person('Ray', 'm9', 25, 1.7, { build: 1.17 }),
  vincent: person('Vincent', 'm20', 38, 1.83),
  pearl: person('Pearl', 'bf1', 60, 1.64, { hair: 'silver', props: ['spectacles', 'pearls'], face: 'broad', clothes: 0xda8d79 }),
  jean: person('Maureen Purkiss', 'f2', 56, 1.69, { hair: 'copper', props: ['scarf'], clothes: 0x8e6b68 }),
  aj: person('AJ', 'm12', 24, 1.67, { props: ['beanie'], clothes: 0xb67861, build: 1.16 }),
  frank: person('Frank', 'm14', 51, 1.64, { props: ['bow'], face: 'broad', build: 1.21 }),
  liam: person('Liam', 'm8', 30, 1.87, { props: ['scarf'], clothes: 0x979682, face: 'fine' }),
  dora: person('Dora', 'f14', 74, 1.75, { posture: 0, props: ['spectacles'], hair: 'silver', clothes: 0xb17183 }),
  ayla: person('Ayla', 'f9', 31, 1.68, { skin: 0xd3b4a4, props: ['hoops'], makeup: 'wine' }),
  stan: person('Stan', 'm7', 61, 1.68, { hair: 'silver', build: 1.18, clothes: 0xb4858a }),
  celia: person('Celia', 'p1', 37, 1.83, { hair: 'plum', props: ['spectacles'], clothes: 0x825a91 }),
  abel: person('Abel', 'm17', 33, 1.71, { posture: 0.155, props: ['spectacles'], clothes: 0x84667b }),
  del: person('Del', 'm4', 48, 1.76, { props: ['beanie', 'scarf'], face: 'broad' }),
  alice: person('Alice', 'f8', 39, 1.72, { hair: 'espresso', props: ['spectacles'] }),
  mo: person('Mo', 'm2', 58, 1.83, { hair: 'silver', props: ['scarf'], clothes: 0x5e7588 }),
  rosa: person('Rosa', 'f3', 37, 1.62, { hair: 'copper', props: ['hoops'], clothes: 0x7bc4f7 }),
  // Winter
  dougie: person('Dougie Tibbs', 'm7', 29, 1.74, { outfit: 'anorak', clothes: 0x434537, build: 0.92, tired: true, props: ['pen'] }),
  eileen: person('Eileen Tibbs', 'f1', 84, 1.54, { face: 'broad', hair: 'silver', style: 'curls', outfit: 'tailored', clothes: 0x96bdd8, props: ['brooch', 'budgie'] }),
  venetia: person('Venetia Strang', 'f14', 72, 1.70, { face: 'fine', hair: 'silver', makeup: 'wine', outfit: 'tailored', clothes: 0xc58c57, props: ['shades', 'scarf'] }),
  fergal: person('Fergal Dunne', 'm8', 29, 1.83, { hair: 'fair', outfit: 'gilet', clothes: 0x545946, build: 1.12, freckles: true, ears: 1, props: ['flowers'] }),
  jules: person('Jules Fairweather', 'm1', 31, 1.80, { hair: 'fair', outfit: 'gilet', clothes: 0x6592b3, props: ['envelope'] }),
  kez: person('Kez Boateng', 'm12', 19, 1.77, { outfit: 'gilet', clothes: 0x22252c, build: 0.9, props: ['hood', 'lanyard', 'holdall'] }),
  olive: person('Olive Dacres', 'f9', 84, 1.57, { clothes: 0xaf8cab, hair: 'silver', posture: 0, props: ['handbag'] }),
  carl: person('Carl Dacres', 'm10', 52, 1.76, { props: ['door'] }),
  dani: person('Dani Okoye', 'bf3', 27, 1.68, { outfit: 'tailored', clothes: 0x176453, style: 'twists', makeup: 'wine', props: ['hoops'] }),
  cal: person('Cal Whitmore', 'm9', 28, 1.78, { style: 'beard', face: 'broad', build: 1.14, clothes: 0x8ba6bd, props: ['keys'] }),
  roy: person('The Astonishing Roy', 'm11', 52, 1.74, { style: 'moustache', clothes: 0x372d46, props: ['case', 'bow'] }),
  'harley-woman': person('A woman with an envelope', 'f9', 52, 1.67, { outfit: 'tailored', clothes: 0x898892, props: ['envelope'] }),
  desmond: person('Desmond Quayle', 'bm4', 62, 1.80, { hair: 'espresso', clothes: 0x312534, face: 'long', props: ['scarf'] }),
  'sock-man': person('The man with the sock', 'm8', 32, 1.76, { outfit: 'tailored', clothes: 0xf1e9d8, props: ['flowers'] }),
  'starter-woman': person('The woman before the starter', 'f11', 31, 1.69, { style: 'bun', clothes: 0x27222b, tired: true, props: ['hoops'] }),
  'hand-holder-one': person('The top one', 'm20', 32, 1.80, { clothes: 0x4a3251, style: 'beard' }),
  'hand-holder-two': person('The other one', 'f3', 34, 1.68, { hair: 'copper', clothes: 0xaa4e4a, props: ['hoops'] }),
  rumana: person('Rumana Miah', 'f7', 25, 1.60, { skin: 0xd6aa91, face: 'broad', outfit: 'gilet', clothes: 0x88878b, props: ['hijab', 'bump'] }),
  joy: person('Joy Doyle', 'f1', 92, 1.58, { posture: 0.13, hair: 'silver', style: 'curls', makeup: 'coral', outfit: 'tailored', clothes: 0xbc9167, props: ['badge', 'rainhood'] }),
  shelley: person('Shelley Noakes', 'f13', 43, 1.70, { hair: 'fair', outfit: 'gilet', clothes: 0x27364e, props: ['scrub', 'clipboard'] }),
  // Spring
  sheila: person('Sheila Potter', 'f5', 66, 1.60, { hair: 'silver', outfit: 'gilet', clothes: 0x733f75, props: ['spectacles', 'handbag'] }),
  geoff: person('Geoff Potter', 'bm4', 66, 1.75, { outfit: 'anorak', clothes: 0x284d57, props: ['strap'] }),
  doreen: person('Doreen Lovelace', 'bf1', 70, 1.63, { outfit: 'tailored', clothes: 0xf8bd1d, build: 1.17, hair: 'silver', props: ['disc', 'pole'] }),
  helen: person('Helen Farrant', 'f8', 41, 1.66, { hair: 'fair', face: 'fine', outfit: 'tailored', clothes: 0x26314a, props: ['carrier'] }),
  dale: person('Dale Kowalchuk', 'm14', 57, 1.93, { build: 1.28, face: 'broad', freckles: true, outfit: 'tailored', clothes: 0x96928d, props: ['bow'] }),
  beryl: person('Beryl Cope', 'f9', 72, 1.62, { hair: 'silver', build: 1.12, outfit: 'gilet', clothes: 0x24513b, props: ['spectacles', 'handbag'] }),
  glenda: person('Glenda Marsh', 'f2', 69, 1.55, { hair: 'silver', face: 'broad', clothes: 0xf4b4c0 }),
  barrie: person('Barrie Cope', 'bm4', 75, 1.77, { hair: 'silver', outfit: 'gilet', clothes: 0xb69979, props: ['spectacles'] }),
  trev: person('Trev Bassett', 'm9', 36, 1.70, { face: 'broad', build: 1.18, outfit: 'gilet', clothes: 0xb62423, props: ['tieband', 'cardboard'] }),
  draughty: person('The man for Victoria', 'm2', 53, 1.82, { hair: 'silver', outfit: 'tailored', clothes: 0x1d202b, props: ['bow'] }),
  clifford: person('Clifford Penn', 'm6', 43, 1.73, { face: 'fine', outfit: 'gilet', clothes: 0x507388, props: ['bow'] }),
  janet: person('Janet Weller', 'f5', 45, 1.70, { outfit: 'tailored', clothes: 0xbc8d5e, props: ['clip'] }),
  ollie: person('Ollie Marsden', 'm20', 33, 1.77, { style: 'curls', hair: 'espresso', clothes: 0x282546, outfit: 'tailored', props: ['rose'] }),
  hamish: person('Hamish Orr', 'm9', 35, 1.88, { hair: 'fair', build: 1.17, clothes: 0x435441, outfit: 'tweed', props: ['rose'] }),
  maurice: person('Maurice Tranter', 'm3', 78, 1.76, { hair: 'silver', clothes: 0xbfa7d0, outfit: 'tailored', posture: 0, props: ['rose'] }),
  sylvia: person('Sylvia Frome', 'f2', 84, 1.63, { hair: 'fair', style: 'curls', outfit: 'sheepskin', makeup: 'wine', props: ['pearls'] }),
  walter: person('Walter Pym', 'm11', 86, 1.65, { hair: 'silver', outfit: 'tweed', clothes: 0x8b484a, props: ['scarf'] }),
  norman: person('Norman Tate', 'm5', 91, 1.70, { style: 'moustache', hair: 'silver', posture: 0, outfit: 'tailored', clothes: 0xb0bdd1, props: ['map'] }),
  daphne: person('Daphne Fanshawe-Pike', 'f14', 71, 1.60, { hair: 'silver', outfit: 'tweed', clothes: 0x776652, props: ['bobble'] }),
  'nigel-bus-lane': person('Nigel Thripp', 'm2', 63, 1.72, { outfit: 'hi-vis', clothes: 0xf38424, label: 'EVENT', props: ['spectacles', 'hardhat', 'clipboard', 'cone'] }),
  'fergal-sister': person('Bronagh Teale', 'f4', 29, 1.75, { hair: 'fair', outfit: 'gilet', clothes: 0x545946, freckles: true, ears: 0.9, props: ['papers'] }),
  win: person('Win Achebe', 'bf3', 61, 1.70, { hair: 'silver', style: 'twists', outfit: 'gilet', clothes: 0x3b5970, props: ['beanie'] }),
  dumitru: person('Mr Dumitru', 'm2', 63, 1.78, { hair: 'silver', style: 'moustache', outfit: 'tailored', clothes: 0x222637, props: ['bow', 'bucket'] }),
  gareth: person('Gareth Pryce', 'm6', 38, 1.80, { outfit: 'tweed', clothes: 0x65463b }),
  owen: person('Owen Larkin', 'm10', 47, 1.71, { style: 'beard', hair: 'silver', outfit: 'anorak', clothes: 0xaba7a4, props: ['map'] }),
  elsie: person('Elsie Gammon', 'f1', 89, 1.45, { hair: 'silver', clothes: 0xb69775, outfit: 'tailored', props: ['brooch'] }),
  simon: person('Simon Farrant', 'm20', 46, 1.84, { face: 'fine', outfit: 'tailored', clothes: 0x443442, props: ['envelope'] }),
  'savoy-guest': person('A lady from the Savoy', 'f15', 61, 1.70, { hair: 'silver', style: 'bun', outfit: 'tailored', clothes: 0xca9869, props: ['case'] }),
  eric: person('Eric Sayle', 'm5', 78, 1.76, { hair: 'silver', outfit: 'tailored', clothes: 0x273452, build: 0.88, props: ['case'] }),
  nora: person('Nora Sayle', 'f13', 75, 1.61, { hair: 'silver', style: 'bun', outfit: 'gilet', clothes: 0x4f73aa, props: ['case'] }),
  fliss: person('Fliss Harman', 'f11', 34, 1.69, { hair: 'fair', style: 'pony', outfit: 'gilet', clothes: 0x496448, props: ['lanyard'] }),
  julian: person('Julian Vance', 'm8', 49, 1.80, { hair: 'fair', outfit: 'tailored', clothes: 0xe8d2b1, props: ['holdall'] }),
  sandra: person('Sandra Robson', 'f3', 57, 1.65, { outfit: 'leopard', clothes: 0x9b6132, hair: 'copper', build: 1.17, freckles: true, face: 'broad', props: ['holdall'] }),
  emmanuel: person('Pastor Emmanuel Effiong', 'm12', 64, 1.90, { build: 1.28, outfit: 'tailored', clothes: 0xf2ebe0, props: ['spectacles', 'cap'] }),
  grace: person('Grace Effiong', 'bf1', 63, 1.57, { clothes: 0xac92c5, outfit: 'floral', props: ['tabwrap', 'brooch'] }),
  // Summer
  reg: person('Reg Pugh', 'm14', 86, 1.85, { hair: 'silver', style: 'moustache', outfit: 'tailored', clothes: 0x252f4e, props: ['badge'] }),
  josh: person('Josh Timms', 'm1', 29, 1.82, { hair: 'copper', freckles: true, outfit: 'gilet', clothes: 0x848282, props: ['bobble', 'scarf'] }),
  'josh-mum': person('Maggie Timms', 'f13', 64, 1.65, { hair: 'silver', clothes: 0xdbad1a, props: ['cycle'] }),
  'josh-dad': person('Phil Timms', 'm2', 66, 1.80, { hair: 'silver', style: 'beard', clothes: 0x7196a0, props: ['cycle'] }),
  iggy: person('Iggy Bell', 'm5', 71, 1.68, { hair: 'silver', style: 'pony', clothes: 0x613953, outfit: 'tailored', props: ['keyboard'] }),
  rabbi: person('Rabbi Miriam Levy', 'f3', 51, 1.62, { style: 'curls', hair: 'espresso', clothes: 0x262945, props: ['spectacles', 'beret'] }),
  imam: person('Imam Bilal Chowdhury', 'm8', 44, 1.79, { style: 'beard', clothes: 0x878688, outfit: 'tailored', props: ['cap'] }),
  baird: person('PC Shona Baird', 'f8', 29, 1.70, { hair: 'fair', style: 'bun', clothes: 0x172137, outfit: 'gilet', props: ['peak'] }),
  sal: person('Sal Prentice', 'f11', 51, 1.74, { hair: 'fair', style: 'curls', clothes: 0xe78a79, props: ['hoops'] }),
  sanjay: person('Sanjay Rana', 'm8', 37, 1.70, { style: 'beard', outfit: 'tailored', clothes: 0xddd5c1 }),
  donna: person('Donna Pratt', 'f1', 33, 1.61, { clothes: 0xd7788a, props: ['hoops', 'bump'] }),
  gordon: person('Gordon Vance', 'm2', 74, 1.78, { hair: 'silver', clothes: 0xe5ce9b, props: ['pen', 'panama'] }),
  'reading-woman': person('The woman from Reading', 'f4', 42, 1.68, { style: 'pony', outfit: 'tailored', clothes: 0x324165, props: ['case', 'flowers', 'lanyard'] }),
  sidney: person('Sidney "Handy" Marks', 'm14', 76, 1.67, { hair: 'silver', outfit: 'hi-vis', build: 1.16, props: ['pork', 'pen'] }),
  leon: person('Leon Bright', 'm17', 41, 1.78, { style: 'beard', build: 1.18, clothes: 0xac895a, props: ['phones', 'wheels'] }),
  wilf: person('Wilf Garrity', 'm10', 77, 1.72, { hair: 'silver', outfit: 'tailored', clothes: 0xe9d3b4, props: ['shades', 'panama', 'pen'] }),
  peregrine: person('Peregrine Vaux MW', 'm6', 34, 1.86, { face: 'long', clothes: 0x792646, outfit: 'tailored', makeup: 'wine' }),
  una: person('Una Clarke', 'bf1', 78, 1.66, { hair: 'silver', build: 1.16, clothes: 0x715186, outfit: 'floral', props: ['disc'] }),
  superintendent: person('A superintendent', 'bm7', 50, 1.85, { outfit: 'tailored', clothes: 0xdfded8, props: ['peak', 'strap'] }),
  deacon: person('Winston "Deacon" Barrington', 'm12', 68, 1.88, { style: 'beard', hair: 'silver', outfit: 'gilet', clothes: 0xdaad46, build: 1.21, props: ['shades', 'felt'] }),
  marcia: person('Marcia Barrington', 'bf1', 64, 1.65, { hair: 'silver', clothes: 0x3e7b8d, props: ['lanyard', 'clipboard'] }),
  solange: person('Solange Olivieri', 'f9', 54, 1.60, { hair: 'silver', clothes: 0x202d50, posture: 0 }),
  ivor: person('Ivor Pluck', 'm14', 88, 1.62, { face: 'broad', build: 1.2, outfit: 'tailored', clothes: 0x7d5942, props: ['pen', 'clipboard'] }),
  anil: person('Anil Kapadia', 'm4', 47, 1.75, { outfit: 'tailored', clothes: 0x50515c, props: ['clip', 'stethoscope'] }),
  baby: person('Auntie Baby', 'f5', 62, 1.50, { style: 'bun', clothes: 0x263658, build: 1.16, props: ['collar', 'cross'] }),
  luz: person('Luz Navarro', 'f12', 45, 1.58, { hair: 'espresso', clothes: 0x353854, props: ['scarf', 'pen'] }),
  marivic: person('Marivic Cruz', 'f7', 38, 1.63, { clothes: 0x4c81a9, outfit: 'floral', props: ['hoops'] }),
  rosalie: person('Rosalie Dizon', 'f9', 24, 1.57, { tired: true, style: 'bun', clothes: 0x868987, outfit: 'gilet' }),
  rafe: person('Rafe Hartley-Bright', 'm1', 23, 1.85, { hair: 'fair', clothes: 0xee7794, props: ['lanyard'] }),
  faisal: person('Faisal Rahimi', 'm8', 31, 1.77, { clothes: 0xfaf4e6, outfit: 'gilet', props: ['chef'] }),
  paul: person('Paul Avery', 'm5', 42, 1.79, { tired: true, clothes: 0x72869a, props: ['strap'] }),
  edie: person('Edie Avery', 'f4', 9, 1.33, { outfit: 'gilet', clothes: 0x5caaa2, hair: 'fair', props: ['panama', 'book'] }),
  // Autumn
  tobe: person('Dr Tobe Okafor', 'm12', 11, 1.42, { outfit: 'tailored', clothes: 0x707079, face:'broad', style: 'twists', build: 0.88, props: ['spectacles', 'briefcase'] }),
  peake: person('Guardsman Jordan Peake', 'm1', 20, 1.91, { outfit: 'gilet', clothes: 0xbc1e35, props: ['strap'] }),
  jackie: person('Jackie Leggett', 'f11', 53, 1.64, { hair: 'fair', outfit: 'tailored', clothes: 0x22222f, props: ['tin'] }),
  'suitcase-man': person('A man with a suitcase', 'm2', 46, 1.75, { outfit: 'tailored', clothes: 0xccb392, posture: 0.16, props: ['case'] }),
  cicely: person('Dame Cicely Harbord', 'f8', 83, 1.71, { hair: 'silver', style: 'bun', outfit: 'gilet', clothes: 0x574f33, props: ['pearls', 'torch'] }),
  darren: person('Darren Fitch', 'm9', 51, 1.80, { build: 1.15, outfit: 'hi-vis', clothes: 0xed7831, props: ['peak'] }),
  dervla: person('Dervla Quill', 'f9', 75, 1.68, { hair: 'silver', outfit: 'gilet', clothes: 0x373f51, props: ['pins'] }),
  harker: person('Violet Harker', 'f14', 84, 1.59, { hair: 'silver', clothes: 0x7a6452, outfit: 'tweed', props: ['spectacles', 'beret', 'lens'] }),
  ambrose: person('Ambrose Tull', 'm6', 74, 1.91, { face: 'long', hair: 'silver', clothes: 0x222123, outfit: 'tailored', props: ['topper'] }),
  pettifer: person('George Pettifer', 'bm7', 79, 1.80, { hair: 'silver', outfit: 'tailored', clothes: 0x314739, props: ['topper'] }),
  crumpet: person('A man dressed as a crumpet', 'm7', 27, 1.79, { clothes: 0xd1a25a, props: ['cake'] }),
  'party-nurse': person('A nurse, for the evening', 'f5', 31, 1.72, { clothes: 0xe4e0d6, outfit: 'gilet', props: ['nurse'] }),
  reaper: person('A Grim Reaper', 'm6', 34, 1.90, { clothes: 0x242430, props: ['hood', 'scythe'] }),
  pam: person('Pam Hollis', 'bf4', 73, 1.74, { build: 1.18, hair: 'silver', outfit: 'tailored', clothes: 0x404353 }),
  sol: person('Sol Reyes', 'f9', 27, 1.55, { skin: 0xe2c3a8, hair: 'espresso', style: 'pony', outfit: 'tailored', clothes: 0xd43232, props: ['spectacles', 'book'] }),
  ivy: person('Ivy Pell', 'f1', 88, 1.55, { hair: 'silver', style: 'curls', clothes: 0x253858, props: ['rainhood'] }),
  ifeoma: person('Ifeoma Nwosu', 'bf3', 23, 1.73, { style: 'twists', clothes: 0xf0bc34, outfit: 'gilet', props: ['case', 'keys'] }),
  'pizza-lad': person('A lad with four pizzas', 'm8', 21, 1.76, { style: 'moustache', clothes: 0xbc2634, props: ['cycle', 'pack'] }),
  tunde: person('Tunde Bello', 'm18', 19, 1.81, { clothes: 0x354731, outfit: 'gilet', props: ['beanie', 'papers'] }),
  lionel: person('Lionel Frobisher-Mace', 'm3', 70, 1.76, { hair: 'silver', outfit: 'sheepskin', clothes: 0xbb2e31, props: ['tricorn'] }),
  darnell: person('Darnell Weekes', 'm12', 35, 1.96, { outfit: 'tailored', clothes: 0x27252f, build: 1.28, props: ['shades'] }),
  janine: person('Janine Stubbs', 'f3', 39, 1.67, { clothes: 0x8c414c, makeup: 'wine', props: ['bobble', 'lanyard'] }),
  ken: person('Ken Astley', 'm5', 59, 1.85, { style: 'beard', outfit: 'tailored', clothes: 0x243550, props: ['pork'] }),
  imelda: person('Sister Imelda Roche', 'f9', 66, 1.58, { clothes: 0x24232a, props: ['hijab', 'cross'] }),
  'chelsea-constable': person('A constable at Chelsea', 'm1', 26, 1.83, { hair: 'fair', outfit: 'gilet', clothes: 0x171f2e, props: ['police'] }),
  'pilates-girl': person('A girl in leggings', 'f11', 25, 1.70, { style: 'pony', hair: 'fair', clothes: 0x8ba986, props: ['towel', 'clipboard'] }),
  // Christmas and the last night
  vic: person('Vic Sparrow', 'bm4', 65, 1.68, { outfit: 'gilet', clothes: 0x1d2228, props: ['beanie', 'spectacles', 'holdall'] }),
  erin: person('Erin Doolan', 'f7', 8, 1.22, { clothes: 0x759bbc, outfit: 'fox', props: ['ears', 'stand'] }),
  'erin-dad': person('Mick Doolan', 'm7', 38, 1.76, { style: 'beard', tired: true, clothes: 0x8e6553, props: ['lanyard'] }),
  'clock-man': person('The man with the clock', 'm2', 80, 1.82, { hair: 'silver', outfit: 'tweed', clothes: 0x7e5153, props: ['clock'] }),
  doorman: person('A doorman', 'm12', 44, 1.88, { style: 'beard', outfit: 'tailored', clothes: 0x777578, props: ['topper'] }),
  'window-child': person('A child at a window', 'f3', 6, 1.15, { clothes: 0xcd6744, props: ['scarf', 'bobble'] }),
  'square-constable': person('A constable in Parliament Square', 'm6', 41, 1.80, { style: 'moustache', outfit: 'tailored', clothes: 0x272937, props: ['peak'] }),
  'mrs-miah': person('Mrs Miah', 'f7', 58, 1.52, { skin: 0xd6aa91, outfit: 'tailored', clothes: 0x7e5334, props: ['hijab'] }),
  'shaftesbury-sergeant': person('A sergeant at the barrier', 'm11', 48, 1.84, { style: 'moustache', outfit: 'gilet', clothes: 0xf7ce38, props: ['clipboard'] }),
  ears: person('The lad with the ears', 'm1', 18, 1.70, { clothes: 0xb93c72, props: ['rabbit'] }),
  'bookshop-girl': person('A girl with a paper cup', 'f1', 24, 1.66, { outfit: 'tailored', clothes: 0x2c523e, props: ['hoops', 'pins'] }),
  'bridge-master': person('The bridge master', 'bm7', 55, 1.79, { hair: 'silver', clothes: 0x273e56, props: ['clipboard'] }),
  ffion: person('Ffion Pryce', 'f3', 36, 1.63, { tired: true, outfit: 'gilet', clothes: 0x65344d, props: ['bobble'] }),
  carole: person('Carole Dent', 'f11', 58, 1.63, { hair: 'fair', style: 'curls', outfit: 'sequins', props: ['crown'] }),
  dhan: person('Dhan Gurung', 'm8', 49, 1.70, { style: 'moustache', outfit: 'tailored', clothes: 0x252f52, props: ['crown'] }),
  arne: person('Arne Lunde', 'm5', 66, 1.89, { hair: 'silver', style: 'beard', build: 1.19, outfit: 'gilet', clothes: 0x385545 }),
  // Street hails
  'night-man': person('The night man', 'm2', 58, 1.75, { hair: 'silver', clothes: 0x3c4741, props: ['torch', 'bucket'] }),
  sian: person('Siân Prosser', 'f1', 33, 1.60, { hair: 'copper', outfit: 'gilet', clothes: 0xce3430, props: ['pins', 'book'] }),
  tamsin: person('The Rev. Tamsin Yeo', 'f12', 28, 1.64, { outfit: 'gilet', clothes: 0x4c6594, props: ['collar', 'cycle'] }),
  'quiche-her': person('Jan Fennimore', 'f14', 49, 1.62, { clothes: 0x974d61, props: ['scarf', 'tin'] }),
  'quiche-him': person('Martin Fennimore', 'm11', 52, 1.75, { clothes: 0x2f3857, outfit: 'tailored', props: ['brooch'] }),
  dealer: person('Hugo', 'm7', 22, 1.80, { outfit: 'gilet', clothes: 0x38436a, props: ['pen', 'pack'] }),
  blessing: person('Blessing Osei', 'bf1', 50, 1.60, { outfit: 'tabard', props: ['tabwrap', 'lanyard'] }),
  negotiator: person('A very calm man', 'm5', 45, 1.83, { hair: 'silver', outfit: 'tailored', clothes: 0xd7e1eb, props: ['lanyard'] }),
  'phone-woman': person('A woman with a phone', 'f4', 29, 1.70, { outfit: 'gilet', clothes: 0xb1b3c2, props: ['hoops'] }),
  'claydon-man': person('A man for the Heygate', 'm9', 58, 1.72, { outfit: 'tailored', clothes: 0x615261, props: ['envelope'] }),
  'red-trousers': person('Red trousers', 'm14', 48, 1.81, { outfit: 'gilet', clothes: 0x313650, build: 1.16 }),
  croupier: person('A croupier', 'f11', 40, 1.71, { hair: 'fair', style: 'pony', outfit: 'tailored', clothes: 0x88344c, props: ['handbag'] }),
  'followed-woman': person('A woman who doesn’t say where', 'f2', 26, 1.65, { outfit: 'gilet', clothes: 0x6085aa, props: ['keys'] }),
  'peckham-girl': person('A girl with a speech', 'bf3', 23, 1.62, { style: 'twists', outfit: 'sequins', props: ['hoops', 'papers'] }),
  'biryani-woman': person('A woman in a dressing gown', 'f15', 37, 1.66, { clothes: 0xdf8f9b, props: ['turban'] }),
  'circle-back': person('A man on a call', 'm20', 39, 1.80, { outfit: 'tailored', clothes: 0x2f4557, props: ['lanyard', 'laptop'] }),
  'memory-man': person('The memory champion', 'bm3', 45, 1.73, { outfit: 'gilet', clothes: 0x76523a, props: ['badge'] }),
  'card-man': person('The man with the card', 'm8', 36, 1.75, { style: 'beard', outfit: 'tailored', clothes: 0x452246 }),
  'chair-man': person('A man with flowers', 'm6', 33, 1.78, { clothes: 0x98bfd9, tired: true, props: ['flowers'] }),
  'lottery-woman': person('A woman with a ticket', 'f1', 55, 1.60, { outfit: 'tabard', props: ['spectacles', 'lanyard'] }),
  'lights-woman': person('A cleaner in the rain', 'f5', 47, 1.58, { style: 'bun', outfit: 'tabard', props: ['rainhood', 'papers'] }),
  'speed-course': person('Four people in suits', 'm5', 50, 1.75, { outfit: 'tailored', clothes: 0x384a5c, props: ['lanyard'] }),
  'estate-agent': person('An estate agent', 'm1', 26, 1.78, { outfit: 'tailored', clothes: 0x426b9d, props: ['keys'] }),
  asset: person('The Asset','m1',6,.34,{animal:'dachshund'}),
  duchess: person('Duchess','m1',9,.38,{animal:'terrier'}),
  raymond: person('Raymond','m1',30,.12,{animal:'lobster'}),
  gladys: person('Gladys','m1',14,.42,{animal:'raven'}),
};

const WINTER: When = { month: 1, minutes: 720 };
/** Three people nobody ever sees. Between them they wear every kind of material that people do, so whoever draws them once has the shaders of all. */
export const mannequins = (body: Body): Look[] => [
  person('Mannequin', body, 30, 1.7, { clothes: 0x808080, props: ['scarf', 'handbag', 'wool'] }),
  person('Mannequin in stripes', body, 30, 1.7, { clothes: 0x808080, outfit: 'stripes', props: ['spectacles', 'envelope'] }),
  person('Mannequin from the street', body, 30, 1.7, wearFor(1, 3, body, 30, WINTER)),
];

/** In plain clothes and with lashes that move: a woman's body has some ways of being drawn that the two above have not. */
export const plain = (body: Body): Look[] => [person('Mannequin in plain clothes', body, 30, 1.7), person('Mannequin from the street', body, 30, 1.7, wearFor(1, 3, body, 30, WINTER))];

/** Those who have a seated figure of their own (`seats.glb`). Who is about at what time of year is in `wardrobes`. */
export const streetBodies: Body[] = ['m7', 'f9', 'm12', 'f14', 'm4', 'bf1', 'm9', 'f3', 'm17', 'f15', 'm3', 'f8'];
/** The front page waits for these alone. The others come behind it, `nextBodies` before all, and until then one of these stands in. */
export const firstBodies: Body[] = ['m7', 'f9'];
export const nextBodies: Body[] = ['m12', 'bf1'];
export function seedFor(id: string) {
  let n = 17;
  for (let i = 0; i < id.length; i++) n = (Math.imul(n, 31) + id.charCodeAt(i)) >>> 0;
  return n;
}
/** Everybody who is about in any part of the year has to have somebody who sits for them behind the glass of the cab, and there are figures for twelve. */
const SITTERS: Partial<Record<Body, Body>> = { m1: 'm7', m6: 'm7', m8: 'm9', m11: 'm9', bm2: 'm3', f1: 'f8', f5: 'f15', f7: 'f9', f11: 'bf1', f17: 'f8', bf2: 'f14' };
export const sitter = (body: Body): Body => SITTERS[body] ?? body;
export function lookFor(id: string, seed = 0, when: When = WINTER): Look {
  if (Object.hasOwn(cast, id)) return cast[id];
  let n = id ? seedFor(id) : seed >>> 0;
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b) >>> 0;
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b) >>> 0;
  const wardrobe = wardrobes[seasonOf(when.month)], body = wardrobe[n % wardrobe.length];
  const years = 19 + Math.floor((((n >>> 8) % 1000) / 1000) ** 1.7 * 66);
  const age = DARK.has(body) ? Math.min(years, 38 + (years % 11)) : body === 'm3' ? Math.max(years, 54) : years;
  const style = (n >>> 20) % 9;
  const silhouette = (n >>> 11) % 13;
  const palette = (n >>> 24) % 8;
  const { wear, gear } = wearFor(n, (n >>> 7) % 12, body, age, when);
  const tall = ((n >>> 12) % 41) / 40, wide = ((n >>> 16) % 43) / 42;
  return person(id || 'Londoner', body, age, body.includes('f') ? 1.53 + 0.26 * tall : 1.64 + 0.29 * tall, {
    build: 0.87 + 0.38 * wide ** 1.5,
    face: (['fine', 'long', 'broad', undefined] as const)[n >>> 30],
    skin: (FAIR.has(body) ? [0xffffff, 0xfff7ec, 0xfff1e8] : [0xfff7ec, 0xf4e3d7, 0xe2c8b6, 0xffffff, 0xe9d5ca, 0xffffff, 0xffe8dd, 0xf4dad0])[FAIR.has(body) ? palette % 3 : palette],
    style: STUBBLE.has(body) && style === 5 ? 'beard' : undefined,
    clothes: wear.top < 0 ? 0xffffff : wear.top,
    wear,
    gear,
    brolly: BROLLIES[(n >>> 18) % BROLLIES.length],
    props: silhouette < 2 && !gear.some((g) => g.kind === 'shades') ? ['spectacles'] : [],
  });
}

/** Only named children can board. Keep family scenes separate even
 * if a writer adds a passenger part-way through a ride. */
export function familyCast(ids: readonly string[]) {
  const child = ids.find((id) => Object.hasOwn(cast, id) && !cast[id].animal && cast[id].age < 18);
  if (!child) return ids;
  const companion = child === 'edie' ? 'paul' : child === 'erin' ? 'erin-dad' : undefined;
  return ids.filter((id) => id === child || id === companion);
}

/** Only for accompanied pavement walkers marked by the simulation. Draw from
 * clothed street bodies so they keep the same coat and proportions at a distance. */
/** Suits, pencil skirts and grey hair are not for children. */ const GROWN = new Set<Body>(['m3', 'bm2', 'bf1', 'bf2', 'f7', 'f11', 'm17', 'm8', 'm9', 'f3', 'm7']);
/** Hair that is black or fair to the roots, and so is the person: they do not go grey. */ const DARK = new Set<Body>(['m12', 'bf1', 'm4', 'm17', 'f3', 'f5', 'f17', 'f1', 'f8', 'bf2', 'f11']);
/** Most umbrellas are black. */ const BROLLIES = [0x1e2024, 0x1e2024, 0x26324e, 0x1e2024, 0x8e2f33, 0x2a3a4d, 0x1e2024, 0x2f5a4a, 0xb58a35, 0x26324e, 0x6f757a, 0x7a3f63];
/** Fair hair takes on whatever the skin is tinted with. */ const FAIR = new Set<Body>(['f1', 'f17', 'bf2', 'm3']);
/** Faces that a painted beard sits well on. */ const STUBBLE = new Set<Body>(['m7', 'm8', 'm6', 'm11']);
export function walkingChild(seed: number, when: When = WINTER, school = false): Look {
  const n = Math.imul(seed ^ 0x713cf, 0x45d9f3b) >>> 0;
  const height = 1.05 + ((n >>> 7) % 31) / 100;
  const all = wardrobes[seasonOf(when.month)].filter((b) => !GROWN.has(b)), body = all[n % all.length], { wear, gear } = childWear(n, when, school);
  return person('Child', body, Math.round((height - 1.05) * 16) + 4, height, {
    build: 1.07,
    face: 'broad',
    clothes: wear.top,
    wear,
    gear,
  });
}
