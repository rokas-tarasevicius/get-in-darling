import { Color } from 'three';
import type { Boat } from '../../contracts/river';

const c = (...h: string[]): Color[] => h.map((x) => new Color(x));
/** What `Boat.variant` picks: the colour each kind leaves open, and the second one. No boat carries a company's name. */
const FIRST: Partial<Record<Boat['kind'], Color[]>> = {
  clipper: c('#3e7d4f', '#8f7cc0', '#c8382a', '#1e8a6a', '#5b3b8c', '#dc6a1c', '#86b0d4', '#a5403a', '#5d9a3a', '#27408f'), cruiser: c('#1d3f9a', '#1d3f9a', '#a02a26', '#1b2a3c', '#24406e'), launch: c('#1f3560', '#9c2b25', '#1f5a44', '#2c62a8', '#2f7f86', '#d8d5ca', '#4a2a6a', '#1c1d22'),
  rib: c('#c21f1c', '#1d1f22', '#2b2d31'), tug: c('#dedbd0', '#dedbd0', '#2b5a9a', '#7a2a22'), eight: c('#152a5e', '#8db9dc', '#a8231c', '#e9e7e0'),
};
const SECOND: Partial<Record<Boat['kind'], Color[]>> = { cruiser: c('#d8452a', '#d8452a', '#e9e6dc', '#1b2a3c', '#e9e6dc'), rib: c('#c21f1c', '#e8b21a', '#d8421c') };
/** Upper floors of houseboats: whatever was left in the tin. */
const HOMES = c('#b9b09a', '#51604f', '#2f3f52', '#8a5a3c', '#23272b', '#7c8b8d', '#6b2f2a', '#c9c3b2', '#5a4632', '#3d5a63', '#9a8a5c', '#44403c');
export const homeOf = (i: number): Color => HOMES[i % HOMES.length];
const white = new Color('#e9e7e0');
export const firstOf = (b: Pick<Boat, 'kind' | 'variant'>): Color => { const l = FIRST[b.kind]; return l ? l[b.variant % l.length] : white; };
export const secondOf = (b: Pick<Boat, 'kind' | 'variant'>): Color => { const l = SECOND[b.kind]; return l ? l[b.variant % l.length] : white; };
