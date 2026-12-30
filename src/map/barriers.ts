import list from './barriers.json';

/** What stands on the bridges between the road and the people since 2017: steel crash barriers, ribbed black bollards, or low stone blocks beside the cycle track. And the lamp standards down the middle of the road. */
export type BarrierKind = 'rail' | 'bollards' | 'stones' | 'lamps';
/** `pts` runs x, y, z along the middle of the barrier, y at its foot, with the road on its right; for `lamps`, one point each. Made by `tools/map/barriers/make.ts`. */
export interface Barrier { kind: BarrierKind; bridge: string; pts: number[] }
export const BARRIERS = list as Barrier[];
/** Half as wide as it stands, and how high the cab feels it. */
export const BARRIER_SIZE: Record<BarrierKind, readonly [half: number, high: number]> = { rail: [.22, 1], bollards: [.12, 1], stones: [.24, .4], lamps: [.13, 8] };
/** Straight pieces for the simulation: middle, heading, half length and heights. */
export function barrierParts(): { x: number; z: number; heading: number; l: number; w: number; minY: number; maxY: number }[] {
  return BARRIERS.flatMap(({ kind, pts: p }) => { const [w, h] = BARRIER_SIZE[kind], out = []; if (kind === 'lamps') { for (let i = 0; i < p.length; i += 3) out.push({ x: p[i], z: p[i + 2], heading: 0, l: w, w, minY: p[i + 1] - .4, maxY: p[i + 1] + h }); return out; } for (let i = 0; i + 5 < p.length; i += 3) { const dx = p[i + 3] - p[i], dz = p[i + 5] - p[i + 2]; out.push({ x: (p[i] + p[i + 3]) / 2, z: (p[i + 2] + p[i + 5]) / 2, heading: Math.atan2(dx, -dz), l: Math.hypot(dx, dz) / 2, w, minY: Math.min(p[i + 1], p[i + 4]) - .4, maxY: Math.max(p[i + 1], p[i + 4]) + h }); } return out; });
}
