import type { Shopfront } from './front';

export type SignLight = 'none' | 'spot' | 'face' | 'halo' | 'box' | 'neon';
export interface Brand {
  name: string;
  /** A template six metres wide, scaled in x only. Explicit measurements on Shopfront win. */
  shop: Shopfront;
  lit: SignLight;
  blade?: { shape: 'disc' | 'board' | 'oval'; colour: string; lit: SignLight; logo?: string };
  /** 'type' is a lettering substitute, not an exact reproduction of the mark. */ art?: 'redrawn' | 'type' | 'licensed';
  /** Relative to public/. */ logo?: string;
  /** Named Underground station boards, keyed by the name in the map. */ stationBoards?: Record<string, string>;
  /** A pub company or hotel group whose sign must not replace the local name. */ operator?: boolean;
}
export interface BrandFile {
  v: 1; hide: string[]; brands: Record<string, Brand>; aliases: Record<string, string>;
}
export interface SignPicture {
  /** Pixel rectangle from the top left of the tile atlas. */ x: number; y: number; w: number; h: number;
  /** Real size in metres. */ width: number; height: number;
  photos: { id: string; owner: string; date: string }[];
}
export interface SignedShop extends Shopfront {
  lit?: SignLight;
  /** Only where the billing has been verified. */ show?: string;
  /** Which evidence determined the trading name. */ source: 'osm' | 'food' | 'overture' | 'photo';
  /** Month of a sign sighting, when available. */ seen?: string;
}
export interface SignFile {
  v: 1; tile: string;
  fronts: { building: number; edge: number; shops: SignedShop[] }[];
  pictures: Record<string, SignPicture>;
}
