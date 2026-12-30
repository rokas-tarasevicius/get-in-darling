import { CAB, TURNING_CIRCLE } from './spec';

/** Radius the middle of the back axle runs on at Savoy lock. */
export const SAVOY_REAR = Math.sqrt((TURNING_CIRCLE.savoy / 2 - CAB.tyreWidth / 2) ** 2 - CAB.wheelbase ** 2) - CAB.track / 2;
/** With the tail out, the cab swings about a point this far ahead of the back axle and this far to the side of it: under its own floor. It needs 5.6 m between walls, against 7.1 for the real turn. */
export const TAIL = { ahead: 1.6, side: 0.45, /** Radians a second on a dry road. */ rate: 2.7 };
/** Full lock with the tail sliding out. */ export const SLIDE = 2;
/** One piece of a turn: forwards or backwards, how much of Savoy lock (0 straight, 1 full, `SLIDE` with the tail out), and how far the back axle rolls. */
export interface Leg { gear: 1 | -1; lock: 0 | 0.5 | 1 | 2; length: number; /** Heading change, radians, always towards the goal. */ turn: number }

const HALF = 3.3, STEPS = 12, STRAIGHT = 0.45, CHANGE = 0.5, SPEED = 2.8, CELL = 0.3;
/** Each move: gear, lock, seconds. Straight ones go STRAIGHT metres, the others turn a twelfth of the way. */
const MOVES: readonly { gear: 1 | -1; lock: 0 | 0.5 | 1 | 2 }[] = [{ gear: 1, lock: 1 }, { gear: 1, lock: SLIDE }, { gear: -1, lock: 1 }, { gear: 1, lock: 0 }, { gear: -1, lock: 0 }, { gear: 1, lock: 0.5 }, { gear: -1, lock: 0.5 }];

/**
 * The quickest way to turn the cab by `goal` radians (positive) to the `dir` side from where it stands, as an expert would see it: round in
 * one if it fits, with the tail out if that is what it takes, otherwise some mix of shuffling, half lock and rolling on to a gap. A* over
 * positions, a twelfth of the turn at a time. `clear` says whether the cab fits at a centre position and heading. Null if there is no way
 * within `most` looks.
 */
export function planTurn(clear: (x: number, z: number, h: number) => boolean, x: number, z: number, h: number, dir: number, goal: number, most = 700): { legs: Leg[]; seconds: number } | null {
  const bit = goal / STEPS, px: number[] = [], pz: number[] = [], pk: number[] = [], pg: number[] = [], cost: number[] = [], from: number[] = [], move: number[] = [], heap: number[] = [], rank: number[] = [], best = new Map<number, number>(), quick = bit * SAVOY_REAR / SPEED;
  const push = (n: number): void => { let i = heap.length; heap.push(n); while (i) { const p = (i - 1) >> 1; if (rank[heap[p]] <= rank[n]) break; heap[i] = heap[p]; i = p; } heap[i] = n; };
  const pop = (): number => { const top = heap[0], n = heap.pop()!; if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && rank[heap[c + 1]] < rank[heap[c]]) c++; if (rank[heap[c]] >= rank[n]) break; heap[i] = heap[c]; i = c; } heap[i] = n; } return top; };
  const add = (nx: number, nz: number, k: number, g: number, c: number, parent: number, m: number): void => {
    const key = ((Math.round((nx - x) / CELL) + 256) * 512 + Math.round((nz - z) / CELL) + 256) * 32 + k * 2 + (g > 0 ? 1 : 0), old = best.get(key); if (old !== undefined && old <= c + 1e-9) return; best.set(key, c);
    px.push(nx); pz.push(nz); pk.push(k); pg.push(g); cost.push(c); from.push(parent); move.push(m); rank.push(c + (STEPS - k) * quick); push(px.length - 1);
  };
  add(x + Math.sin(h) * CAB.rear, z - Math.cos(h) * CAB.rear, 0, 0, 0, -1, -1);
  for (let looks = 0; heap.length && looks < most; looks++) {
    const n = pop(), k = pk[n];
    if (k >= STEPS) {
      const legs: Leg[] = []; for (let i = n; from[i] >= 0; i = from[i]) { const m = MOVES[move[i]], l = m.lock === SLIDE ? TAIL.side * bit : m.lock === 1 ? SAVOY_REAR * bit : m.lock ? HALF * bit : STRAIGHT, t = m.lock ? bit : 0, was = legs[0]; if (was && was.gear === m.gear && was.lock === m.lock) { was.length += l; was.turn += t; } else legs.unshift({ gear: m.gear, lock: m.lock, length: l, turn: t }); }
      return { legs, seconds: cost[n] };
    }
    const a = h + dir * bit * k, rx = px[n], rz = pz[n];
    for (let m = 0; m < MOVES.length; m++) {
      const { gear, lock } = MOVES[m], R = lock === SLIDE ? TAIL.side : lock === 1 ? SAVOY_REAR : HALF, A = lock === SLIDE ? TAIL.ahead : 0, side = dir * gear; let ok = true, ex = rx, ez = rz, eh = a;
      // The middle of the circle is on the inside of the turn going forwards, on the other side going back.
      const cx = rx + Math.sin(a) * A + Math.cos(a) * R * side, cz = rz - Math.cos(a) * A + Math.sin(a) * R * side, parts = lock ? 3 : 2;
      for (let s = 1; s <= parts && ok; s++) { if (lock) { eh = a + (dir * bit * s) / parts; ex = cx - Math.sin(eh) * A - Math.cos(eh) * R * side; ez = cz + Math.cos(eh) * A - Math.sin(eh) * R * side; } else { ex = rx + (Math.sin(a) * gear * STRAIGHT * s) / parts; ez = rz - (Math.cos(a) * gear * STRAIGHT * s) / parts; } ok = clear(ex - Math.sin(eh) * CAB.rear, ez + Math.cos(eh) * CAB.rear, eh); }
      if (!ok) continue;
      const swap = pg[n] !== 0 && pg[n] !== gear ? CHANGE : pg[n] === 0 && gear < 0 ? 0.25 : 0; // changing direction costs time, and starting off backwards looks odd
      add(ex, ez, lock ? k + 1 : k, gear, cost[n] + swap + (lock === SLIDE ? quick + (from[n] < 0 || MOVES[move[n]].lock !== SLIDE ? 0.3 : 0.03) : lock === 1 ? quick : lock ? (HALF * bit) / SPEED : STRAIGHT / 3.6), n, m);
    }
  }
  return null;
}
