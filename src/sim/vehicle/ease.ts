import type { Yard } from './yard';

/** Where the cab stands: its middle, and which way it points. */
export interface Stand { x: number; z: number; h: number }

/** One step of the search: so far to any side, or so far round. Smaller than the thinnest gap that matters, bigger than what anybody would notice. */
const STEP = 0.3, TURN = Math.PI / 12, TURNS = 24;
/** Metres of shifting (a step of turning counts as one step of going) that are worth it. Beyond that it is quicker to be put on the road. */
const FAR = 7.5;
/** Metres of clear way it takes to drive off by itself, and how far off the line of the street that may point. */
const RUN = 4, SLANT = 0.9;
/** Metres more of shifting it is worth to drive off onto the road, and not along the pavement behind the parked cars. */
const ROAD = 3;

/**
 * The shortest way to shift a cab that is held fast, a step to the side or round at a time, to where it can drive off by itself along the street. A lamp post
 * under the bumper takes a step and a bit of a turn, three posts before the corner of a house take a couple of metres. `gear` is 1 when the driver
 * wants to go forwards and -1 for backwards, `along` how the street runs, `ground` says whether a cab may stand on that spot and `road` whether that is road. Null when there is no such way.
 */
export function easeOut(yard: Yard, from: Stand, gear: 1 | -1, along: number | null, ground: (x: number, z: number) => boolean, road: (x: number, z: number) => boolean): Stand[] | null {
  const cost = new Map<number, number>(), back = new Map<number, number>(), heap: [number, number][] = [], most = Math.ceil(FAR / STEP), wide = 2 * most + 1;
  const key = (i: number, k: number, t: number): number => ((i + most) * wide + (k + most)) * TURNS + t, pose = (q: number): Stand => { const t = q % TURNS, r = (q - t) / TURNS, k = r % wide; return { x: from.x + ((r - k) / wide - most) * STEP, z: from.z + (k - most) * STEP, h: from.h + (t > TURNS / 2 ? t - TURNS : t) * TURN }; };
  const push = (c: number, q: number): void => { let i = heap.length; heap.push([c, q]); while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= c) break; heap[i] = heap[p]; i = p; } heap[i] = [c, q]; };
  const pop = (): [number, number] => { const top = heap[0], last = heap.pop()!; if (heap.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++; if (heap[k][0] >= last[0]) break; heap[i] = heap[k]; i = k; } heap[i] = last; } return top; };
  const off = (p: Stand): boolean => {
    if (along !== null && Math.abs(Math.cos(p.h - along)) < Math.cos(SLANT)) return false;
    for (let d = 0.5; d <= RUN; d += 0.5) if (!yard.clear(p.x + Math.sin(p.h) * d * gear, p.z - Math.cos(p.h) * d * gear, p.h, 0.08)) return false; return true;
  };
  const wayTo = (q: number): Stand[] => { const way = [pose(q)]; for (let p = back.get(q); p !== undefined && p !== begin; p = back.get(p)) way.unshift(pose(p)); return way; };
  const begin = key(0, 0, 0); cost.set(begin, 0); push(0, begin); let other = -1, worth = FAR;
  while (heap.length) {
    const [c, q] = pop(); if (c > worth) break; if (c > cost.get(q)! + 1e-9) continue; const at = pose(q);
    if (c > 0) { const onRoad = road(at.x + Math.sin(at.h) * RUN * gear, at.z - Math.cos(at.h) * RUN * gear); if ((onRoad || other < 0) && off(at)) { if (onRoad) return wayTo(q); other = q; worth = Math.min(FAR, c + ROAD); } }
    const t = q % TURNS, r = (q - t) / TURNS, k = r % wide, i = (r - k) / wide, sh = Math.sin(at.h), ch = Math.cos(at.h);
    for (let m = 0; m < 10; m++) {
      const di = m < 8 ? [1, 1, 0, -1, -1, -1, 0, 1][m] : 0, dk = m < 8 ? [0, 1, 1, 1, 0, -1, -1, -1][m] : 0, dt = m < 8 ? 0 : m === 8 ? 1 : TURNS - 1; if (Math.abs(i + di - most) > most || Math.abs(k + dk - most) > most) continue;
      // Rolling is easier than being lifted over by the bumper.
      const n = c + (m < 8 ? STEP * (Math.hypot(di, dk) + 0.7 * Math.abs(di * ch + dk * sh)) : STEP), to = ((i + di) * wide + k + dk) * TURNS + ((t + dt) % TURNS); if (n > FAR || n >= (cost.get(to) ?? Infinity) - 1e-9) continue;
      const p = pose(to); if (!yard.clear(p.x, p.z, p.h, 0.01) || !yard.clear((at.x + p.x) / 2, (at.z + p.z) / 2, at.h + (m < 8 ? 0 : m === 8 ? TURN / 2 : -TURN / 2), 0) || (m < 8 && !ground(p.x, p.z))) continue;
      cost.set(to, n); back.set(to, q); push(n, to);
    }
  }
  return other < 0 ? null : wayTo(other);
}
