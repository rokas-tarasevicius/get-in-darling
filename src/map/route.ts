import { headingOf, wrapAngle, type EdgePos, type Lane, type LaneLink, type P2, type Profile, type RoadClass, type Route, type RouteOptions } from '../contracts';
import type { Graph } from './graph';
import { along, planLength, project } from './line';

/** Share of the limit a car keeps up on an empty road of each class. */
const PACE: Record<RoadClass, number> = { motorway: 0.9, trunk: 0.8, primary: 0.76, secondary: 0.74, tertiary: 0.7, unclassified: 0.62, residential: 0.56, living_street: 0.45, service: 0.4, pedestrian: 0.3 };
const TURN_S = { straight: 0.3, left: 2, right: 4.5, uturn: 26 } as const, SIGNAL_S = 9, YIELD_S = 1.5;
/** What a driver goes by besides time, in seconds: nobody turns round in an alley when there is a way round, nor leaves a main road to win a moment. It counts when a way is chosen and not in how long that way takes. */
const DISLIKE = { turnRound: 50, leaveMain: 13 } as const, MAIN: ReadonlySet<RoadClass> = new Set(['motorway', 'trunk', 'primary', 'secondary']);

/** Everything one profile may do, as flat arrays. A state is an edge and a direction: edge * 2, plus 1 when going from b to a. */
interface Net { head: Int32Array; to: Int32Array; via: Int32Array; cost: Float32Array; /** Seconds of `cost` that nobody loses (`DISLIKE`). */ dislike: Float32Array; time: Float32Array }

class Heap {
  private readonly k: number[] = []; private readonly v: number[] = [];
  get size(): number { return this.k.length; }
  push(key: number, val: number): void { const { k, v } = this; let i = k.length; k.push(key); v.push(val); while (i) { const p = (i - 1) >> 1; if (k[p] <= key) break; k[i] = k[p]; v[i] = v[p]; i = p; } k[i] = key; v[i] = val; }
  pop(): number { const { k, v } = this, out = v[0], key = k.pop()!, val = v.pop()!, n = k.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && k[c + 1] < k[c]) c++; if (k[c] >= key) break; k[i] = k[c]; v[i] = v[c]; i = c; } k[i] = key; v[i] = val; } return out; }
}

export class Router {
  private readonly nets: Partial<Record<Profile, Net>> = {}; private readonly bans = new Map<number, number[]>();
  /** `ban` holds [from edge, middle edge, to edge, cab exempt] for bans that run through a whole street. */
  constructor(private readonly g: Graph, private readonly ban: Int32Array) { for (let i = 0; i < ban.length; i += 4) { const k = ban[i + 1], b = this.bans.get(k); if (b) b.push(i); else this.bans.set(k, [i]); } }

  private net(p: Profile): Net {
    const have = this.nets[p]; if (have) return have;
    const { edges, lanes } = this.g, n = edges.length * 2, time = new Float32Array(n);
    const price = (l: LaneLink): number => TURN_S[l.turn] + (l.signal >= 0 ? SIGNAL_S : l.yieldTo.length ? YIELD_S : 0), dislike = (l: LaneLink): number => { const a = edges[lanes[l.from].edge].cls, b = edges[lanes[l.to].edge].cls; return MAIN.has(a) ? (MAIN.has(b) ? 0 : DISLIKE.leaveMain) : l.turn === 'uturn' ? DISLIKE.turnRound : 0; };
    for (const e of edges) { const s = e.length / (e.limitMph * 0.44704 * PACE[e.cls]) * (this.g.local[e.id] ? (p === 'cab' ? 1.5 : 3) : 1); time[2 * e.id] = time[2 * e.id + 1] = s; }
    // For every state the best link to each of the states after it, as lists that run through three flat arrays: this is made in the middle of a drive, and a map for each of all the edges took ten times as long.
    let most = 0; for (const l of lanes) most += l.links.length; const begin = new Int32Array(n).fill(-1), last = new Int32Array(n), after = new Int32Array(most).fill(-1), onto = new Int32Array(most), best: LaneLink[] = [];
    for (const l of lanes) {
      const s = 2 * l.edge + (l.dir === 1 ? 0 : 1);
      for (const k of l.links) {
        if (!k[p]) continue; const t = lanes[k.to], u = 2 * t.edge + (t.dir === 1 ? 0 : 1); let j = begin[s]; while (j >= 0 && onto[j] !== u) j = after[j];
        if (j >= 0) { if (price(k) < price(best[j])) best[j] = k; continue; }
        j = best.push(k) - 1; onto[j] = u; if (begin[s] < 0) begin[s] = j; else after[last[s]] = j; last[s] = j;
      }
    }
    const head = new Int32Array(n + 1), size = best.length, to = new Int32Array(size), via = new Int32Array(size), cost = new Float32Array(size), extra = new Float32Array(size); let i = 0;
    for (let s = 0; s < n; s++) { for (let j = begin[s]; j >= 0; j = after[j]) { const k = best[j]; to[i] = onto[j]; via[i] = k.id; extra[i] = dislike(k); cost[i] = price(k) + extra[i++]; } head[s + 1] = i; }
    return (this.nets[p] = { head, to, via, cost, dislike: extra, time });
  }

  private open(edge: number, dir: 1 | -1, p: Profile): boolean { const e = this.g.edges[edge]; return p === 'cab' ? (dir === 1 ? e.cab : e.cabBack) : dir === 1 ? e.car : e.carBack; }

  route(from: (P2 & { y?: number }) | EdgePos, to: (P2 & { y?: number }) | EdgePos, profile: Profile, opts: RouteOptions = {}): Route | null {
    const { edges, lanes } = this.g, snap = (q: (P2 & { y?: number }) | EdgePos): EdgePos | null => ('edge' in q ? q : this.g.nearestEdge(q.x, q.z, { profile, hintY: q.y })), A = snap(from), B = snap(to);
    if (!A || !B) return null;
    const net = this.net(profile), n = edges.length * 2, extra = opts.edgeCost, avoid = opts.avoid, time = (s: number): number => net.time[s] * (extra ? extra(s >> 1) : 1);
    const dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n), heap = new Heap(), goal = along(edges[B.edge].line, B.t), FAST = 1 / 19;
    // Straight-line time to the goal from the far end of an edge: never too much, so the first answer is the best one.
    const guess = (s: number): number => { const nd = this.g.nodes[s & 1 ? edges[s >> 1].a : edges[s >> 1].b]; return Math.hypot(nd.x - goal.x, nd.z - goal.z) * FAST; };
    const wrong = [1, -1].map((dir) => (opts.arrive !== undefined && Math.abs(wrapAngle(headingOf(goal.dx * dir, goal.dz * dir) - opts.arrive)) > 2 ? opts.wrongSide ?? 40 : 0));
    const partB = (s: number): number => { const e = edges[B.edge]; return wrong[s & 1] + time(s) * (s & 1 ? e.length - B.t : B.t) / Math.max(e.length, 0.01); };
    let endCost = Infinity, endPrev = -1, endState = -1; const first: number[] = [];
    for (const dir of [1, -1] as const) {
      if (!this.open(A.edge, dir, profile) || avoid?.has(A.edge)) continue;
      const e = edges[A.edge], s = 2 * A.edge + (dir === 1 ? 0 : 1), q = along(e.line, A.t), turnBack = opts.heading !== undefined && Math.abs(wrapAngle(headingOf(q.dx * dir, q.dz * dir) - opts.heading)) > 2 ? 30 : 0;
      if (A.edge === B.edge && (B.t - A.t) * dir >= 0) { const c = turnBack + wrong[s & 1] + time(s) * Math.abs(B.t - A.t) / Math.max(e.length, 0.01); if (c < endCost) { endCost = c; endPrev = -1; endState = s; } }
      dist[s] = turnBack + time(s) * (dir === 1 ? e.length - A.t : A.t) / Math.max(e.length, 0.01); first.push(s); heap.push(dist[s] + guess(s), s);
    }
    while (heap.size) {
      const s = heap.pop(); if (done[s]) continue; done[s] = 1; if (dist[s] >= endCost) { if (dist[s] + 0 >= endCost) continue; }
      const banned = this.bans.get(s >> 1), came = prev[s] >= 0 ? prev[s] >> 1 : -1;
      for (let i = net.head[s]; i < net.head[s + 1]; i++) {
        const u = net.to[i], ue = u >> 1; if (avoid?.has(ue)) continue;
        if (banned && came >= 0 && banned.some((b) => this.ban[b] === came && this.ban[b + 2] === ue && !(profile === 'cab' && this.ban[b + 3]))) continue;
        const c = dist[s] + net.cost[i];
        if (ue === B.edge) { const f = c + partB(u); if (f < endCost) { endCost = f; endPrev = s; endState = u; } }
        const d = c + time(u); if (d < dist[u] && !done[u]) { dist[u] = d; prev[u] = s; heap.push(d + guess(u), u); }
      }
    }
    if (endState < 0) return null;
    const states = [endState]; for (let s = endPrev, guard = 0; s >= 0 && guard < 20000; guard++) { states.unshift(s); s = first.includes(s) && prev[s] < 0 ? -1 : prev[s]; }
    let spent = endCost; for (let k = 1; k < states.length; k++) for (let i = net.head[states[k - 1]]; i < net.head[states[k - 1] + 1]; i++) if (net.to[i] === states[k]) { spent -= net.dislike[i]; break; }
    const made = this.draw(states, A, B, profile, spent, lanes, opts.flat), { late, route } = made;
    // Part of the way may lie where no ground has arrived yet. Nobody waits for it: the heights there are only about right, and put right in the same list as soon as the ground is here.
    if (late.size) this.g.pieces.follow(late, () => { const again = this.draw(states, A, B, profile, spent, lanes); if (again.route.pts.length === route.pts.length) route.pts.set(again.route.pts); return again.late; });
    return route;
  }

  /** Turn a list of edges into a line you can drive: a lane on every edge, the links between them, and easy lane changes. */
  private draw(states: number[], A: EdgePos, B: EdgePos, profile: Profile, seconds: number, lanes: Graph['lanes'], flat = false): { route: Route; /** Squares of the map that its heights still need. */ late: Set<number> } {
    const { edges, names } = this.g, own = (s: number): Graph['lanes'] => edges[s >> 1].lanes.map((l) => lanes[l]).filter((l) => l.dir === (s & 1 ? -1 : 1) && (profile === 'cab' || l.kind === 'all')), late = new Set<number>(), /** Without the heights, nobody asks for the ground under it. */ way = (l: Lane | LaneLink): Float32Array => (flat ? l.line ?? l.pts : this.g.drawn(l, late));
    // Pick the links that need the fewest lane changes; begin and end at the kerb.
    let layer = own(states[0]).slice(0, 1).map((l) => ({ cost: 0, lane: l, link: null as LaneLink | null, prev: null as Pick | null })) as Pick[];
    for (let i = 1; i < states.length; i++) {
      const next = new Map<number, Pick>(), room = Math.max(8, edges[states[i - 1] >> 1].length);
      for (const p of layer) for (const l of own(states[i - 1])) for (const k of l.links) {
        const t = lanes[k.to]; if (!k[profile] || 2 * t.edge + (t.dir === 1 ? 0 : 1) !== states[i]) continue;
        const c = p.cost + Math.abs(l.index - p.lane.index) * (1 + 40 / room) + 0.01 * t.index, b = next.get(t.id); if (!b || c < b.cost) next.set(t.id, { cost: c, lane: t, link: k, prev: p });
      }
      layer = [...next.values()];
    }
    let end = layer[0]; for (const p of layer) if (p.cost + p.lane.index * 1.5 < end.cost + end.lane.index * 1.5) end = p;
    const picks: Pick[] = []; for (let p: Pick | null = end; p; p = p.prev) picks.unshift(p);
    const pts: number[] = [], streets: Route['streets'] = [], turns: Route['turns'] = []; let run = 0;
    const add = (x: number, y: number, z: number): void => { const n = pts.length; if (n) { const d = Math.hypot(x - pts[n - 3], z - pts[n - 1]); if (d < 0.04) return; run += d; } pts.push(x, y, z); };
    picks.forEach((p, i) => {
      const e = edges[states[i] >> 1], next = picks[i + 1]?.link, inLane = p.lane, lastKerb = own(states[i])[0] ?? inLane, outLane = next ? lanes[next.from] : lastKerb, name = names[e.name];
      if (p.link) { if (p.link.turn !== 'straight' || name !== names[edges[states[i - 1] >> 1].name]) turns.push({ at: run, turn: p.link.turn, onto: name }); const q = way(p.link); for (let k = 0; k < q.length; k += 3) add(q[k], q[k + 1], q[k + 2]); }
      const s = streets[streets.length - 1]; if (!s || (name && s.name !== name)) { if (s) s.to = run; streets.push({ name, from: run, to: run }); }
      const mine = way(inLane), theirs = way(outLane), la = planLength(mine), lb = planLength(theirs), on = (t: number): number => { const q = along(e.line, t); return project(mine, q.x, q.z).t; }, from = i === 0 ? on(A.t) : 0, to = i === picks.length - 1 ? Math.max(from, on(B.t)) : la;
      if (inLane === outLane) { // vertices of the lane itself, so the line is exactly the lane
        const a = along(mine, from); add(a.x, a.y, a.z); let u = 0; for (let k = 3; k < mine.length; k += 3) { u += Math.hypot(mine[k] - mine[k - 3], mine[k + 2] - mine[k - 1]); if (u > from + 0.05 && u < to - 0.05) add(mine[k], mine[k + 1], mine[k + 2]); } const b = along(mine, to); add(b.x, b.y, b.z);
      } else {
        const n = Math.max(2, Math.ceil((to - from) / 3)), span = Math.max(0.01, to - from), len = Math.min(0.8, 34 / span), lo = i === picks.length - 1 ? Math.max(0.05, 0.9 - len) : 0.1;
        for (let k = 0; k <= n; k++) { const f = k / n, w = Math.max(0, Math.min(1, (f - lo) / len)), m = w * w * (3 - 2 * w), u = from + span * f, a = along(mine, u), c = along(theirs, (u / Math.max(la, 0.01)) * lb); add(a.x + (c.x - a.x) * m, a.y + (c.y - a.y) * m, a.z + (c.z - a.z) * m); }
      }
    });
    if (streets.length) streets[streets.length - 1].to = run;
    if (pts.length < 6) { const q = along(edges[B.edge].line, B.t), d = states[0] & 1 ? -1 : 1; pts.push(pts[0] + q.dx * 0.1 * d, pts[1], pts[2] + q.dz * 0.1 * d); }
    return { late, route: { profile, steps: states.map((s) => ({ edge: s >> 1, dir: s & 1 ? -1 : 1 })), pts: Float32Array.from(pts), length: run, seconds, streets: tidy(streets), turns } };
  }
}
interface Pick { cost: number; lane: Graph['lanes'][number]; link: LaneLink | null; prev: Pick | null }

/** Drop the few metres of another street you cross inside a junction, and join what is left. */
function tidy(s: Route['streets']): Route['streets'] {
  const out: Route['streets'] = [];
  s.forEach((q, i) => { const p = out[out.length - 1]; if (p && (q.to - q.from < 14 && i < s.length - 1 || p.name === q.name)) p.to = q.to; else out.push({ ...q }); });
  if (out.length > 1 && !out[0].name) { out[1].from = 0; out.shift(); }
  return out.filter((q, i) => { const p = out[i - 1]; if (p && p.name === q.name) { p.to = q.to; return false; } return true; });
}
