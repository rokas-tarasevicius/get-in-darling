import type { Geo } from './geo';
import type { RGB } from './mats';

/** One kind of street furniture. Built once per variant and level of detail, then instanced. Origin on the ground at the middle of the base; front faces +z, x to its right. */
export interface PropDef {
  variants: number;
  /** Metres beyond which level 1, level 2 and nothing is drawn. */ far: readonly [number, number, number];
  /** 0 seen from 2 m, 1 from 15 m, 2 from 50 m. */ build(g: Geo, lod: 0 | 1 | 2, variant: number): void;
  /** Repeats every this many metres along x to fill `Prop.length` (railings, hoardings). The module spans x = 0 to `module`. */ module?: number;
  /** Paint colours picked per instance for vertices built between `g.paint(true)` and `g.paint(false)`. */ paints?: readonly RGB[];
  /** Too small or thin to matter in the sun's shadow map. */ noShadow?: boolean;
}
export type PropLib = Record<string, PropDef>;
