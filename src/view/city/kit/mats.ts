/** Texture-array layers, in array order. Names match `public/textures/city/{alb,hgt}/<name>.webp`. Pure data: used by workers too. */
export const LAYERS = [
  'plain', 'brick-stock', 'brick-red', 'brick-dark', 'brick-painted', 'brick-modern', 'stucco', 'stone-ashlar', 'stone-smooth', 'terracotta',
  'concrete', 'granite', 'tiles-glazed', 'wood-paint', 'plywood', 'metal-paint', 'metal-shutter', 'metal-panel',
  'slate', 'tile-clay', 'lead', 'roof-felt',
  'asphalt', 'asphalt-old', 'footway-asphalt', 'paving', 'yorkstone', 'setts', 'kerb', 'granite-plaza', 'grass', 'gravel', 'bark',
] as const;
export type LayerName = (typeof LAYERS)[number];
export const LAYER = Object.fromEntries(LAYERS.map((n, i) => [n, i])) as Record<LayerName, number>;

/** Special surface kinds, in the same byte as the layer. */
export const K = {
  /** Upper-floor window: frame drawn by the shader, a room behind it. */ ROOM: 200,
  /** Shop glazing: one shop interior shared by all panes of a unit. */ SHOP: 201,
  /** Dark reflective glass with nothing behind it. */ GLASS: 202,
  /** Letters from the text atlas on a painted board. */ TEXT: 203,
  /** Print atlas (road signs, posters, menus). */ PRINT: 204,
  /** Plain light source. */ EMIT: 205,
  /** Leaves. */ LEAF: 206,
  /** The big screen at Piccadilly Circus. */ SCREEN: 207,
  /** Worn road paint. */ PAINT: 208,
} as const;

/** When a light source is on. */
export const ON = { always: 0, /** Street lamps: dusk to dawn. */ night: 1, /** Opening hours in `aSlot.y`. */ hours: 2, /** Belisha beacon: flashes. */ belisha: 3, /** Slow neon flicker. */ neon: 4, /** Roadworks lamp. */ warn: 5, /** Set per instance (signals). */ inst: 6 } as const;
export type OnClass = keyof typeof ON;

export type RGB = readonly [number, number, number];
/** Average colour of each texture, linear: divide a measured colour by it to get the tint that shows that colour. */
export const MEAN: Record<LayerName, RGB> = { plain: [.755, .755, .746], 'brick-stock': [.209, .167, .114], 'brick-red': [.168, .073, .051], 'brick-dark': [.049, .04, .029], 'brick-painted': [.772, .762, .716], 'brick-modern': [.405, .366, .306], stucco: [.775, .764, .716], 'stone-ashlar': [.534, .503, .433], 'stone-smooth': [.545, .515, .442], terracotta: [.377, .26, .173], concrete: [.299, .278, .232], granite: [.238, .232, .224], 'tiles-glazed': [.758, .742, .686], 'wood-paint': [.772, .762, .718], plywood: [.337, .236, .133], 'metal-paint': [.771, .759, .728], 'metal-shutter': [.266, .274, .271], 'metal-panel': [.74, .742, .724], slate: [.089, .088, .102], 'tile-clay': [.131, .065, .043], lead: [.233, .241, .247], 'roof-felt': [.106, .108, .098], asphalt: [.06, .057, .054], 'asphalt-old': [.11, .105, .095], 'footway-asphalt': [.084, .08, .076], paving: [.188, .179, .158], yorkstone: [.197, .17, .128], setts: [.119, .114, .107], kerb: [.276, .269, .253], 'granite-plaza': [.165, .163, .159], grass: [.072, .076, .035], gravel: [.209, .174, .122], bark: [.236, .217, .145] };
export interface MatDef { layer: LayerName; /** Linear, multiplies the texture. */ tint?: RGB; /** Multiplies the texture's roughness; absolute for `plain`. */ rough?: number; metal?: number; /** 0 to 1: soot, drips and splash. */ dirt?: number }

/** Named materials for props and fittings. Tints are linear. Add freely. */
export const MATS = {
  'iron-black': { layer: 'metal-paint', tint: [.022, .023, .025], rough: .8, dirt: .35 },
  'iron-green': { layer: 'metal-paint', tint: [.012, .045, .03], rough: .8, dirt: .35 },
  'iron-grey': { layer: 'metal-paint', tint: [.16, .17, .175], rough: .9, dirt: .4 },
  'iron-silver': { layer: 'metal-paint', tint: [.42, .43, .44], rough: .85, dirt: .4 },
  'iron-white': { layer: 'metal-paint', tint: [.72, .72, .7], rough: .9, dirt: .4 },
  'gold-leaf': { layer: 'plain', tint: [.83, .56, .2], rough: .32, metal: 1, dirt: .15 },
  brass: { layer: 'plain', tint: [.78, .55, .25], rough: .28, metal: 1, dirt: .2 },
  bronze: { layer: 'metal-paint', tint: [.12, .1, .07], rough: .7, metal: .6, dirt: .4 },
  steel: { layer: 'plain', tint: [.56, .57, .58], rough: .35, metal: 1, dirt: .2 },
  'steel-galv': { layer: 'plain', tint: [.45, .47, .48], rough: .55, metal: .8, dirt: .45 },
  aluminium: { layer: 'metal-panel', tint: [.6, .61, .62], rough: .8, metal: .6, dirt: .25 },
  'red-post': { layer: 'metal-paint', tint: [.5, .012, .012], rough: .55, dirt: .25 },
  'red-plastic': { layer: 'plain', tint: [.55, .02, .015], rough: .45, dirt: .4 },
  'orange-plastic': { layer: 'plain', tint: [.8, .16, .015], rough: .5, dirt: .45 },
  'white-plastic': { layer: 'plain', tint: [.7, .7, .68], rough: .45, dirt: .4 },
  'black-plastic': { layer: 'plain', tint: [.022, .022, .023], rough: .5, dirt: .3 },
  'grey-plastic': { layer: 'plain', tint: [.2, .205, .21], rough: .55, dirt: .35 },
  'black-rubber': { layer: 'plain', tint: [.018, .018, .018], rough: .85, dirt: .5 },
  'bin-bag': { layer: 'plain', tint: [.012, .012, .014], rough: .22, dirt: .1 },
  timber: { layer: 'plywood', tint: [.75, .6, .45], rough: 1, dirt: .5 },
  'timber-dark': { layer: 'wood-paint', tint: [.09, .05, .03], rough: 1, dirt: .4 },
  plywood: { layer: 'plywood', dirt: .4 },
  'wood-gloss': { layer: 'wood-paint', tint: [.6, .6, .6], rough: .8, dirt: .2 },
  granite: { layer: 'granite', rough: 1.4, dirt: .4 },
  stone: { layer: 'stone-smooth', dirt: .5 },
  concrete: { layer: 'concrete', dirt: .5 },
  canvas: { layer: 'plain', tint: [.5, .49, .45], rough: .9, dirt: .4 },
  soil: { layer: 'gravel', tint: [.28, .2, .14], dirt: .3 },
  bark: { layer: 'bark', dirt: .1 },
} as const satisfies Record<string, MatDef>;
export type MatName = keyof typeof MATS;
/** Metres of a kerb stone. The shader cuts kerb strips into stones of this length. */
export const STONE = .915;
