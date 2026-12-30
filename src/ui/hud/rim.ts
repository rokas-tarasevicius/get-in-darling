/** The marks on the rim point at things out of sight. Here they make way for the map, the mirror, the buttons and the words, and for each other. */
export interface Box { x: number; y: number; w: number; h: number }
export interface Spot { x: number; y: number }
/** How much room a mark takes around the point it stands on, in CSS pixels. */
export interface Room { side: number; up: number; down: number }
const STEP = 12, REACH = 34;
/** Steps away from where a mark would like to be, nearest first. */
const STEPS: readonly (readonly [number, number])[] = (() => { const all: [number, number][] = []; for (let i = -REACH; i <= REACH; i++) for (let j = -REACH; j <= REACH; j++) all.push([i * STEP, j * STEP]); return all.sort((a, b) => Math.hypot(...a) - Math.hypot(...b)); })();

/**
 * Places marks one after the other, the most important first. Each goes to the nearest free spot, along the rim rather than away from it. `was` is where a mark stood
 * a moment ago: it stays there as long as that is about as good, so nothing hops to and fro.
 */
export function settle(marks: readonly Spot[], was: readonly (Spot | undefined)[], boxes: readonly Box[], room: Room, width: number, height: number): Spot[] {
  const taken: Box[] = [], hits = (x: number, y: number): boolean => { const l = x - room.side, r = x + room.side, t = y - room.up, b = y + room.down; const over = (o: Box): boolean => l < o.x + o.w && r > o.x && t < o.y + o.h && b > o.y; return boxes.some(over) || taken.some(over); };
  const inside = (x: number, y: number): boolean => x >= room.side && x <= width - room.side && y >= room.up && y <= height - room.down;
  return marks.map((m, i) => {
    const x = Math.min(width - room.side, Math.max(room.side, m.x)), y = Math.min(height - room.down, Math.max(room.up, m.y)), beside = Math.min(x, width - x) <= Math.min(y, height - y), cost = (a: number, b: number): number => (beside ? Math.hypot((a - x) * 1.7, b - y) : Math.hypot(a - x, (b - y) * 1.7));
    let best: Spot | null = null, least = Infinity;
    for (const [dx, dy] of STEPS) { if (Math.hypot(dx, dy) > least) break; const a = x + dx, b = y + dy, c = cost(a, b); if (c < least && inside(a, b) && !hits(a, b)) { best = { x: a, y: b }; least = c; } }
    const old = was[i]; if (old && inside(old.x, old.y) && !hits(old.x, old.y) && cost(old.x, old.y) < least + 40) best = { ...old };
    const at = best ?? { x, y }; taken.push({ x: at.x - room.side, y: at.y - room.up, w: room.side * 2, h: room.up + room.down }); return at;
  });
}
