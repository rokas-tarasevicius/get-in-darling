import type { LayerName } from './kit/mats';

/** What the materials of the landmark models are: colour, layer of the kit, roughness, metal. */
export const palette: Record<string, [number, LayerName?, number?, number?]> = {
  'stone-portland': [0xcfc8b6, 'stone-ashlar'], 'stone-bath': [0xcdb18c, 'stone-ashlar'],
  'stone-dark': [0x8d7f6a, 'stone-smooth'], 'stone-granite': [0x8f8d8b, 'granite'],
  'brick-red': [0x9a4a34, 'brick-red'], 'brick-stock': [0xa58a5c, 'brick-stock'],
  'brick-glazed': [0xe8e6dc, 'tiles-glazed', .2], terracotta: [0xc08a62, 'terracotta'],
  stucco: [0xece6d6, 'stucco'], concrete: [0xa5a29b, 'concrete'], 'concrete-board': [0x9b978f, 'concrete'],
  marble: [0xe9e6df, 'stone-smooth', .35], slate: [0x5a6068, 'slate'], lead: [0x8b9096, 'lead', .55, .25],
  'tile-red': [0x9c5036, 'tile-clay'], 'copper-green': [0x7fb3a0, 'lead', .55], gilt: [0xffcb58, undefined, .38, .68],
  'iron-black': [0x1c1d1f, undefined, .44, .28], 'iron-painted': [0xffffff, undefined, .48, .1],
  steel: [0x9a9ea3, undefined, .35, .75], aluminium: [0xc4c8cb, undefined, .4, .7],
  'glass-window': [0x1a2127, undefined, .085], 'glass-curtain': [0x3c5560, undefined, .09, .33],
  'glass-shop': [0x1c2226, undefined, .09], timber: [0x6b4a2f, 'plywood'], paint: [0xffffff],
  'clock-face': [0xf1eee4], screen: [0x101014], asphalt: [0x3b3c3f, 'asphalt'],
  paving: [0xa19c92, 'paving'], grass: [0x5e7a3c, 'grass'], 'gold-mosaic': [0xc79a3a, undefined, .35, .6],
};
