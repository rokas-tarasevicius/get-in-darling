import { headingOf, wrapAngle, type Crossing, type EdgePos, type GroundHit, type Lane, type LaneLink, type P2, type RoadEdge, type Route, type SimMap } from '../../contracts';
import { MID, STEP, ease, headingAt, kerbed, nearest, newRoom, resample, roomAt, shapePath, type Line, type Path, type Pose, type Room } from './path';

/** Somewhere the driver may have to stop: a junction, people crossing, or a stop line that belongs to another road but lies across ours. Places along the way are indexes into `Survey.line`. */
export interface Mark { kind: 'junction' | 'crossing' | 'line'; /** The stop line. */ at: number; /** Where the junction or crossing begins and ends. */ from: number; to: number; link: LaneLink | null; crossing: Crossing | null; /** Signal group that controls this, or -1, and the phases that let us go. */ signal: number; phases: readonly number[] }
/** A route looked over once before setting off. */
export interface Survey {
  /** The line for the middle of the cab, evenly spaced. */ line: Line; /** Speed limit at each point, and metres from the line to where the other direction of traffic begins, or 99 on a one-way street. */ mph: Float32Array; own: Float32Array; /** Road edge at each point. */ edge: Int32Array;
  marks: Mark[]; humps: { at: number; kind: 'hump' | 'table' | 'cushion' }[]; /** Stretches where the route doubles back on itself. */ backs: { from: number; to: number }[];
}

const crossingsOf = new WeakMap<SimMap, Map<number, Crossing[]>>();
const onEdge = (map: SimMap, edge: number): Crossing[] => {
  let by = crossingsOf.get(map); if (!by) { by = new Map(); for (const c of map.crossings ?? []) by.set(c.edge, [...(by.get(c.edge) ?? []), c]); crossingsOf.set(map, by); }
  return by.get(edge) ?? [];
};
interface StopLine { x: number; y: number; z: number; /** Direction of travel over it. */ heading: number; half: number; signal: number; phases: number[] }
const CELL = 24, linesOf = new WeakMap<SimMap, Map<number, StopLine[]>>(), cell = (x: number, z: number): number => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL);
/** Every stop line at a set of lights, by square: the end of each lane that runs up to one. */
const stopLines = (map: SimMap): Map<number, StopLine[]> => {
  let by = linesOf.get(map); if (by) return by; linesOf.set(map, (by = new Map())); const { edges, lanes } = map.graph;
  for (const l of lanes) {
    const lit = l.links.filter((k) => k.signal >= 0), p = l.line ?? l.pts, n = p.length, e = edges[l.edge]; if (!lit.length) continue;
    const line: StopLine = { x: p[n - 3], /* They are all over town, and the ground there may still be on its way. */ get y() { return l.pts[n - 2]; }, z: p[n - 1], heading: headingOf(p[n - 3] - p[n - 6], p[n - 1] - p[n - 4]), half: e.width / Math.max(1, e.lanesFwd + e.lanesBack) / 2 + 0.5, signal: lit[0].signal, phases: [...new Set(lit.flatMap((k) => k.phases))] }, key = cell(line.x, line.z), at = by.get(key); if (at) at.push(line); else by.set(key, [line]);
  }
  return by;
};
/** The point `t` metres from node a along an edge. */
export const pointOn = (e: RoadEdge, t: number): Pose => {
  const p = e.pts; let left = Math.max(0, t);
  for (let i = 3; ; i += 3) { const dx = p[i] - p[i - 3], dz = p[i + 2] - p[i - 1], l = Math.hypot(dx, dz) || 1e-9; if (left <= l || i + 3 >= p.length) { const f = Math.min(1, left / l); return { x: p[i - 3] + dx * f, z: p[i - 1] + dz * f, heading: headingOf(dx, dz) }; } left -= l; }
};
/** Roughly how high the road is there. */
const heightOn = (e: RoadEdge, t: number): number => e.pts[1 + 3 * Math.round((t / Math.max(1, e.length)) * (e.pts.length / 3 - 1))];
/** Metres from node a to the point of an edge nearest (x, z). */
const alongEdge = (e: RoadEdge, x: number, z: number): number => {
  const p = e.pts; let best = Infinity, t = 0, run = 0;
  for (let i = 3; i < p.length; i += 3) { const dx = p[i] - p[i - 3], dz = p[i + 2] - p[i - 1], l = Math.hypot(dx, dz) || 1e-9, f = Math.max(0, Math.min(1, ((x - p[i - 3]) * dx + (z - p[i - 1]) * dz) / (l * l))), d = Math.hypot(x - p[i - 3] - dx * f, z - p[i - 1] - dz * f); if (d < best) { best = d; t = run + f * l; } run += l; }
  return t;
};
/** Which road the cab is on. The nearest centre line is the wrong answer beside a wide road, on a bridge and at a corner, so this goes by lanes and which way the cab points. */
export function whereIs(map: SimMap, x: number, y: number, z: number, heading: number, under: number): EdgePos | null {
  const { graph } = map, near = graph.nearestEdge(x, z, { hintY: y, profile: 'cab' }), some = new Set<number>(); if (under >= 0) some.add(under); if (near) some.add(near.edge);
  for (const id of [...some]) for (const n of [graph.nodes[graph.edges[id].a], graph.nodes[graph.edges[id].b]]) if (Math.hypot(n.x - x, n.z - z) < 25) for (const k of n.edges) some.add(k);
  let best: EdgePos | null = near ? { edge: near.edge, t: near.t } : null, score = Infinity;
  for (const id of some) { const e = graph.edges[id]; for (const l of e.lanes) {
    const { pts, dir } = graph.lanes[l]; if (!(dir === 1 ? e.cab : e.cabBack)) continue;
    for (let i = 3; i < pts.length; i += 3) { const dx = pts[i] - pts[i - 3], dz = pts[i + 2] - pts[i - 1], q = dx * dx + dz * dz || 1, f = Math.max(0, Math.min(1, ((x - pts[i - 3]) * dx + (z - pts[i - 1]) * dz) / q)), d = Math.hypot(x - pts[i - 3] - dx * f, z - pts[i - 1] - dz * f) + 3 * (1 - Math.cos(headingOf(dx, dz) - heading)) + Math.max(0, Math.abs(pts[i - 2] - y) - 2) * 5; if (d < score) { score = d; best = { edge: id, t: alongEdge(e, x, z) }; } }
  } }
  return best;
}

/** The nearest road to our right that runs the other way, such as the far side of a dual carriageway. */
export function otherSide(map: SimMap, x: number, y: number, z: number, heading: number): EdgePos | null {
  for (const d of [4, 8, 12, 16]) { const n = map.graph.nearestEdge(x + Math.cos(heading) * d, z + Math.sin(heading) * d, { hintY: y, profile: 'cab' }); if (!n) continue; const e = map.graph.edges[n.edge], along = Math.cos(pointOn(e, n.t).heading - heading); if (along < -0.7 ? e.cab : along > 0.7 && e.cabBack) return { edge: n.edge, t: n.t }; }
  return null;
}
/** Whether a road touches the straight fence from a to b, or comes within `CLOSE` metres of it. */
const meets = (p: ArrayLike<number>, a: P2, b: P2): boolean => {
  const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1; let t0 = 0, s0 = 0;
  for (let i = 0; i < p.length; i += 3) {
    const ex = p[i] - a.x, ez = p[i + 2] - a.z, t = (ex * dx + ez * dz) / l, s = (ez * dx - ex * dz) / l; if (Math.abs(s) < CLOSE && t > -CLOSE && t < l + CLOSE) return true;
    if (i && s * s0 < 0) { const u = t0 + ((t - t0) * s0) / (s0 - s); if (u > 0 && u < l) return true; } t0 = t; s0 = s;
  }
  return false;
};
const CLOSE = 1.5, outside = new WeakMap<SimMap, ReadonlySet<number>>();
/** Roads that run off the edge of the playable world, or too close to it for a cab. */
export const offMap = (map: SimMap): ReadonlySet<number> => {
  let out = outside.get(map); if (out) return out; const f = map.playable, set = new Set<number>(); outside.set(map, (out = set)); if (f.length < 3) return out;
  // Asked for the first time in the middle of a drive, and there are tens of thousands of roads: the fence is sorted into bands from north to south, and a road looks only at those it lies in.
  const BAND = 64, bands = new Map<number, number[]>(), bandOf = (z: number): number => Math.floor(z / BAND);
  for (let i = 0, k = f.length - 1; i < f.length; k = i++) for (let q = bandOf(Math.min(f[k].z, f[i].z) - CLOSE), to = bandOf(Math.max(f[k].z, f[i].z) + CLOSE); q <= to; q++) { const l = bands.get(q); if (l) l.push(i); else bands.set(q, [i]); }
  for (const e of map.graph.edges) {
    const { id } = e, p = e.line ?? e.pts; let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, inside = false, close = false; for (let i = 0; i < p.length; i += 3) { const x = p[i], z = p[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    for (const i of bands.get(bandOf(p[2])) ?? []) { const a = f[i ? i - 1 : f.length - 1], b = f[i]; if (b.z > p[2] !== a.z > p[2] && p[0] < ((a.x - b.x) * (p[2] - b.z)) / (a.z - b.z) + b.x) inside = !inside; }
    if (inside) for (let q = bandOf(z0), to = bandOf(z1); q <= to && !close; q++) for (const i of bands.get(q) ?? []) {
      const a = f[i ? i - 1 : f.length - 1], b = f[i];
      if ((a.x > x0 - CLOSE || b.x > x0 - CLOSE) && (a.x < x1 + CLOSE || b.x < x1 + CLOSE) && (a.z > z0 - CLOSE || b.z > z0 - CLOSE) && (a.z < z1 + CLOSE || b.z < z1 + CLOSE) && meets(p, a, b)) { close = true; break; }
    }
    if (!inside || close) set.add(id);
  }
  return out;
};

/** Seconds a U-turn at the end of a trip costs, all told: go round the block instead if that is quicker. */
const ABOUT_TURN = 14;
/**
 * A route that arrives travelling in direction `dir` along the last edge, so the cab pulls up with its near side to the right kerb. The router
 * only knows about places on roads, so this asks for each way in from the far end and compares them with turning round at the end.
 */
export function routeFacing(map: SimMap, from: EdgePos, to: EdgePos, dir: 1 | -1 | 0, heading: number, avoid?: Set<number>): Route | null {
  const { graph } = map, e = graph.edges[to.edge], plain = graph.route(from, to, 'cab', { heading, avoid }), end = plain?.steps[plain.steps.length - 1]; if (plain && (!dir || end?.dir === dir)) return plain;
  let best = plain, seconds = plain ? plain.seconds + ABOUT_TURN : Infinity; if (!dir || !(dir === 1 ? e.cab : e.cabBack)) return plain;
  for (const id of graph.nodes[dir === 1 ? e.a : e.b].edges) for (const l of graph.edges[id].lanes) for (const k of graph.lanes[l].links) {
    const t = graph.lanes[k.to], f = graph.edges[id], d = graph.lanes[l].dir; if (id === e.id || t.edge !== e.id || t.dir !== dir || !k.cab) continue;
    const r = graph.route(from, { edge: id, t: d === 1 ? f.length - 0.5 : 0.5 }, 'cab', { heading, avoid }), last = r?.steps[r.steps.length - 1]; if (!r || last?.edge !== id || last.dir !== d) continue;
    const far = dir === 1 ? to.t : e.length - to.t, s = r.seconds + 3 + far / (e.limitMph * 0.36); if (s >= seconds) continue; seconds = s;
    const pts = [...r.pts], goal = pointOn(e, to.t); for (let i = 0; i < k.pts.length; i++) pts.push(k.pts[i]); let near = 0, q = Infinity; for (let i = 0; i < t.pts.length; i += 3) { const g = Math.hypot(t.pts[i] - goal.x, t.pts[i + 2] - goal.z); if (g < q) { q = g; near = i; } }
    for (let i = 3; i <= Math.max(near, 3); i++) if (i < t.pts.length) pts.push(t.pts[i]); while (pts.length % 3) pts.pop(); const clean = tidy(pts), name = graph.names[e.name];
    best = { ...r, steps: [...r.steps, { edge: e.id, dir }], pts: clean, length: planLength(clean), seconds: s, streets: [...r.streets, { name, from: r.length, to: planLength(clean) }], turns: [...r.turns, { at: r.length, turn: k.turn, onto: name }] };
  }
  return best;
}
const planLength = (p: ArrayLike<number>): number => { let l = 0; for (let i = 3; i < p.length; i += 3) l += Math.hypot(p[i] - p[i - 3], p[i + 2] - p[i - 1]); return l; };
/** Drops points on top of one another. */
const tidy = (p: number[]): Float32Array => { const out: number[] = []; for (let i = 0; i < p.length; i += 3) { const n = out.length; if (!n || Math.hypot(p[i] - out[n - 3], p[i + 2] - out[n - 1]) > 0.05) out.push(p[i], p[i + 1], p[i + 2]); } return Float32Array.from(out); };

const hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, edge: -1 };
const room: Room = newRoom();
/** Whether the cab can stand at a pose without touching anything solid, with `slack` to roll forward and back, having come in from `swing` metres further out. */
const standable = (map: SimMap, p: Pose, y: number, least: number, slack: number, swing: number): boolean => {
  const s = Math.sin(p.heading), c = Math.cos(p.heading), free = (along: number, out: number): boolean => roomAt(map, p.x + s * (along - MID) + c * out, y, p.z - c * (along - MID) + s * out, p.heading, room, 'solids').solid > least;
  return free(0, 0) && (!slack || (free(slack, 0) && free(-2 * slack, swing)));
};
/** Whether a stop somebody else has chosen really has room for the cab. */
export const roomFor = (map: SimMap, stop: Pose & EdgePos): boolean => standable(map, stop, heightOn(map.graph.edges[stop.edge], stop.t), 0.03, 0, 0);
/**
 * Where to pull in on an edge: near side to the kerb, clear of the corners at either end, off any crossing, and in the nearest gap between
 * parked cars. If there is none, alongside them, at the nearest place where that is comfortable.
 */
export function kerbside(map: SimMap, edge: number, t: number, dir: 1 | -1): Pose & { t: number } {
  const e = map.graph.edges[edge], keep = Math.min(e.length / 2, 14), near = Math.max(keep, Math.min(e.length - keep, t)), across = onEdge(map, edge), spots: (Pose & { t: number; y: number })[] = [];
  const beside = (at: number): Pose & { t: number; y: number } => {
    const on = pointOn(e, at), heading = dir === 1 ? on.heading : wrapAngle(on.heading + Math.PI), lx = -Math.cos(heading), lz = -Math.sin(heading), y = heightOn(e, at); let off = e.width / 2;
    for (let d = 0.5; d < e.width; d += 0.1) if (kerbed(map.ground(on.x + lx * d, on.z + lz * d, y, hit).surface)) { off = d; break; }
    return { x: on.x + lx * (off - 1.25), z: on.z + lz * (off - 1.25), heading, t: at, y };
  };
  for (let k = 0; k < 24; k++) { const at = near + (k & 1 ? -1 : 1) * ((k + 1) >> 1) * 2; if (at < keep || at > e.length - keep || across.some((c) => Math.abs(c.t - at) < 7)) continue; const p = beside(at); if (standable(map, p, p.y, 0.15, 1.5, 0.9)) return p; spots.push(p); }
  if (!spots.length) spots.push(beside(near));
  for (const [least, slack] of [[0.3, 1.5], [0.1, 1], [0.05, 0]]) for (const p of spots) for (let out = 0.1; out < 3.4; out += 0.15) { const q = { ...p, x: p.x + Math.cos(p.heading) * out, z: p.z + Math.sin(p.heading) * out }; if (standable(map, q, p.y, least, slack, 0)) return q; }
  return spots[0];
}
const gap = (l: Line, i: number, p: ArrayLike<number>, k: number): number => Math.hypot(l.x[i] - p[k], l.z[i] - p[k + 2]);

/**
 * Cuts out spurs. Where several short roads meet in one junction the drawn line can run past a corner, come back and run past the next, which
 * nobody would drive. Each spur is replaced by the straight line across it that needs the least steering. `keep` are places where the route
 * really does turn back.
 */
function trimSpurs(l: Line, keep: readonly { x: number; z: number }[]): Line {
  const n = l.n, way = (i: number, j: number): number => headingOf(l.x[j] - l.x[i], l.z[j] - l.z[i]), tips: [number, number][] = [];
  for (let i = 2; i < n - 2; i++) if (Math.abs(wrapAngle(way(i, i + 2) - way(i - 2, i))) > 1.7 && !keep.some((k) => Math.hypot(k.x - l.x[i], k.z - l.z[i]) < 14)) { const t = tips[tips.length - 1]; if (t && i - t[1] < 40) t[1] = i; else tips.push([i, i]); }
  if (!tips.length) return l; const drop = new Uint8Array(n);
  for (const [t0, t1] of tips) {
    let best = Infinity, a = t0, b = t1; for (let i = Math.max(3, t0 - 44); i <= t0; i += 2) for (let j = t1; j <= Math.min(n - 4, t1 + 44); j += 2) { const h = way(i, j), turn = Math.abs(wrapAngle(h - way(i - 3, i))) ** 2 + Math.abs(wrapAngle(way(j, j + 3) - h)) ** 2, c = 6 * turn + 0.05 * (t0 - i + j - t1) + 0.12 * Math.hypot(l.x[j] - l.x[i], l.z[j] - l.z[i]); if (c < best) { best = c; a = i; b = j; } }
    drop.fill(1, a + 1, b);
  }
  const p: number[] = []; for (let i = 0; i < n; i++) if (!drop[i]) p.push(l.x[i], l.y[i], l.z[i]); return resample(p);
}

/** How far past a stop on the other side of the road to go before turning back for it. */
const PAST = 15;

export function survey(map: SimMap, route: Route, stop: Pose): Survey {
  const last = route.pts.length, about = Math.cos(stop.heading - headingOf(route.pts[last - 3] - route.pts[last - 6], route.pts[last - 1] - route.pts[last - 4])) < 0, body = trimSpurs(resample(about ? onwards(map, route, PAST) : route.pts), turnings(map, route)), line = about ? withTail(body, stop) : body, n = line.n, { graph } = map, mph = new Float32Array(n), own = new Float32Array(n).fill(99), edge = new Int32Array(n), marks: Mark[] = [], humps: Survey['humps'] = [], backs: Survey['backs'] = [];
  let at = 0;
  route.steps.forEach((step, i) => {
    const e = graph.edges[step.edge], next = route.steps[i + 1], reach = Math.ceil((e.length + 40) / STEP); let from = next ? Math.min(body.n - 1, at + reach) : body.n - 1, to = from, link: LaneLink | null = null, best = 25;
    if (next) for (const id of e.lanes) { const l = graph.lanes[id]; if (l.dir === step.dir) for (const k of l.links) {
      const t = graph.lanes[k.to]; if (t.edge !== next.edge || t.dir !== next.dir || !k.cab) continue;
      const a = nearest(line, k.pts[0], k.pts[2], at, at + reach, 6), b = nearest(line, k.pts[k.pts.length - 3], k.pts[k.pts.length - 1], a, a + Math.ceil((k.length + 8) / STEP)), off = gap(line, a, k.pts, 0) + gap(line, b, k.pts, k.pts.length - 3); if (off < best) { best = off; link = k; from = a; to = b; }
    } }
    if (next && !link) { const j = graph.nodes[step.dir === 1 ? e.b : e.a]; from = to = nearest(line, j.x, j.z, at, at + reach, 6); }
    const other = next ? graph.edges[next.edge].limitMph : e.limitMph; for (let k = at; k <= to; k++) { mph[k] = k < from ? e.limitMph : Math.min(e.limitMph, other); edge[k] = step.edge; }
    // How far to the right our side of the road goes.
    if (!e.oneway) { const mine = ((step.dir === 1 ? e.lanesFwd : e.lanesBack) * e.width) / Math.max(1, e.lanesFwd + e.lanesBack); for (let k = at; k < from; k += 4) { const right = offCentre(e, line.x[k], line.z[k]) * step.dir, d = mine - e.width / 2 - right; own.fill(d, k, Math.min(from, k + 4)); } }
    for (const h of e.humps ?? []) { const p = pointOn(e, h.t), k = nearest(line, p.x, p.z, at, from, 6); if (Math.hypot(line.x[k] - p.x, line.z[k] - p.z) < e.width) humps.push({ at: k, kind: h.kind }); }
    // Crossings. One close to the junction at the far end is part of that junction; one we have just turned across is only a place where people may be.
    let stopAt = from; const signal = (link as LaneLink | null)?.signal ?? -1;
    for (const c of onEdge(map, e.id)) {
      const mx = (c.ax + c.bx) / 2, mz = (c.az + c.bz) / 2, k = nearest(line, mx, mz, at, next ? to : body.n - 1, 6); if (Math.hypot(line.x[k] - mx, line.z[k] - mz) > e.width / 2 + 1 || (k === at && i === 0)) continue;
      const atEnd = !!next && k > from - 14 / STEP, half = Math.round(2 / STEP), controls = c.signal >= 0 && !e.lanes.some((l) => graph.lanes[l].links.some((q) => q.signal === c.signal)) ? c.signal : -1;
      if (atEnd && k - half < stopAt) stopAt = Math.max(at, k - half); marks.push({ kind: 'crossing', at: Math.max(0, k - half), from: k - half, to: k + half, link: null, crossing: c, signal: controls, phases: [] });
    }
    if (link) { const k: LaneLink = link; marks.push({ kind: 'junction', at: stopAt, from, to, link: k, crossing: null, signal, phases: k.phases }); if (k.turn === 'uturn') backs.push({ from, to }); }
    at = to;
  });
  // Stop lines we would drive over: our own lane's, but also that of the lane beside us, which may be metres nearer, or of a road drawn over ours.
  const lines = stopLines(map), seen = new Set<StopLine>(); if (lines.size) for (let i = 0; i < body.n; i += 20) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const l of lines.get(cell(line.x[i] + a * CELL, line.z[i] + b * CELL)) ?? []) {
    if (seen.has(l)) continue; const k = nearest(line, l.x, l.z, i - 60, i + 60, 4), dx = l.x - line.x[k], dz = l.z - line.z[k], s = Math.sin(l.heading), c = Math.cos(l.heading); if (Math.abs(dx * s - dz * c) > 1 || Math.abs(dx * c + dz * s) > l.half || Math.abs(line.y[k] - l.y) > 2.5 || Math.cos(headingAt(line, k) - l.heading) < 0.8) continue;
    seen.add(l); if (!marks.some((m) => m.signal === l.signal && m.kind !== 'crossing' && Math.abs(m.at - k) < 3)) marks.push({ kind: 'line', at: k, from: k, to: k + 4, link: null, crossing: null, signal: l.signal, phases: l.phases });
  }
  for (let i = 0; i + 20 < body.n; i++) { // hairpins that the map does not call U-turns
    if (Math.abs(wrapAngle(headingAt(line, i + 20) - headingAt(line, i))) < 2.6 || backs.some((b) => i + 20 >= b.from && i <= b.to)) continue;
    let a = i, b = i + 20; const h0 = headingAt(line, i), h1 = headingAt(line, b); while (a < b - 2 && Math.abs(wrapAngle(headingAt(line, a + 1) - h0)) < 0.2) a++; while (b > a + 2 && Math.abs(wrapAngle(headingAt(line, b - 1) - h1)) < 0.2) b--;
    backs.push({ from: a, to: b }); i = b;
  }
  if (about) { mph.fill(20, body.n); edge.fill(edge[body.n - 1], body.n); for (let i = backs.length - 1; i >= 0; i--) if (backs[i].to >= body.n - 1) backs.splice(i, 1); backs.push({ from: body.n - 1, to: body.n }); }
  marks.sort((p, q) => p.at - q.at || p.to - q.to); backs.sort((p, q) => p.from - q.from);
  return { line, mph, own, edge, marks, humps, backs };
}
/** Metres to shift sideways, nearest first, when looking for a way past something. */
const ASIDE = [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2, 3, -3];
/** How far to the right of a point of a line the cab must keep to fit past it, up to `half` a road's width to either side, or NaN if it does not fit at all. */
const wayPast = (map: SimMap, l: Line, i: number, half: number): number => {
  const h = headingAt(l, i), s = Math.sin(h), c = Math.cos(h); for (const o of ASIDE) { if (Math.abs(o) > half) break; if (roomAt(map, l.x[i] - s * MID + c * o, l.y[i], l.z[i] + c * MID + s * o, h, room, 'solids').solid > 0.04) return o; } return NaN;
};
/** Rises a wheel cannot climb and drops the cab should not take, metres within one `STEP`: places where the road surface has a break in it. */
export const isCliff = (rise: number): boolean => rise > 0.4 || rise < -1.2;
/**
 * Walks a route in advance. Returns the roads no cab can get through: something solid right across them, cars parked too close on both sides,
 * or a step in the surface. Better to know before setting off than at the last turning. Where it takes keeping to one side to get through, the
 * line is moved over. Corners are left out, because there a cab may swing wide. If it is the first or the last road that is blocked, the answer
 * is its neighbour, so that a new route comes at it from the other end, or -1 if there is no neighbour to avoid.
 */
export function inspect(map: SimMap, road: Survey): number[] {
  const { line, edge } = road, n = line.n, out: number[] = [], over = new Float64Array(n), look = Math.round(4 / STEP), tall = (i: number): number => map.ground(line.x[i], line.z[i], line.y[i], hit).y; let k = 0, moved = false; // the cab is longer than 4 m, so nothing slips between two looks
  const cliff = (i: number): boolean => { if (Math.abs(tall(i) - tall(i - look)) < 0.35) return false; for (let j = i - look + 1; j <= i; j++) if (isCliff(tall(j) - tall(j - 1))) return true; return false; };
  const past = (i: number): number => wayPast(map, line, i, map.graph.edges[edge[i]].width / 2), shut = (i: number): boolean => Number.isNaN(past(i));
  const corner = (m: Mark): boolean => m.kind === 'junction' && Math.abs(wrapAngle(headingAt(line, Math.min(n - 2, m.to + look)) - headingAt(line, Math.max(1, m.from - look)))) > 0.3, skip = [...road.marks.filter(corner), ...road.backs].sort((p, q) => p.from - q.from);
  for (let i = look; i < n - look; i += look) {
    while (k < skip.length && skip[k].to + look < i) k++; const broken = cliff(i), side = broken || (k < skip.length && i > skip[k].from - look) ? 0 : past(i);
    if (side) { moved = true; for (let j = Math.max(0, i - 18); j <= Math.min(n - 1, i + 18); j++) { const o = side * ease((18 - Math.abs(j - i)) / 12); if (Math.abs(o) > Math.abs(over[j])) over[j] = o; } } if (!broken && !Number.isNaN(side)) continue;
    let a = i, b = i; if (!broken) { while (a > 1 && i - a < 16 && shut(a - 1)) a--; while (b < n - 2 && b - i < 16 && shut(b + 1)) b++; if (b - a < 2) continue; }
    const e = [(a + b) >> 1, Math.min(n - 1, b + look), Math.max(0, a - look)].map((j) => edge[j]).find((q) => q !== edge[0] && q !== edge[n - 1]) ?? -1; if (!out.includes(e)) out.push(e); i = b;
  }
  if (moved) { const h = Float64Array.from(over, (_, i) => headingAt(line, i)); for (let i = 0; i < n; i++) { line.x[i] += Math.cos(h[i]) * over[i]; line.z[i] += Math.sin(h[i]) * over[i]; } }
  return out;
}
/** Junctions where a route turns back along the road it came by. */
const turnings = (map: SimMap, route: Route): { x: number; z: number }[] => route.steps.flatMap((s, i) => { const next = route.steps[i + 1], e = map.graph.edges[s.edge]; return next && next.edge === s.edge && next.dir !== s.dir ? [map.graph.nodes[s.dir === 1 ? e.b : e.a]] : []; });
/** The route's line carried on along its last lane, and straight on through the next junction if that comes too soon. */
function onwards(map: SimMap, route: Route, metres: number): number[] {
  const { graph } = map, step = route.steps[route.steps.length - 1], p = [...route.pts], x = p[p.length - 3], z = p[p.length - 1]; let lane: Lane | null = null, from = 0, best = Infinity, left = metres;
  for (const id of graph.edges[step.edge].lanes) { const l = graph.lanes[id]; if (l.dir === step.dir) for (let i = 0; i < l.pts.length; i += 3) { const d = Math.hypot(l.pts[i] - x, l.pts[i + 2] - z); if (d < best) { best = d; lane = l; from = i; } } }
  const add = (q: ArrayLike<number>, i0: number): void => { for (let i = i0; i < q.length && left > 0; i += 3) { const n = p.length, ax = p[n - 3], az = p[n - 1], dx = q[i] - ax, dz = q[i + 2] - az, d = Math.hypot(dx, dz); if (d < 0.05) continue; const f = Math.min(1, left / d); p.push(ax + dx * f, p[n - 2] + (q[i + 1] - p[n - 2]) * f, az + dz * f); left -= d; } };
  for (let k = 0; lane && left > 0 && k < 3; k++) { const l: Lane = lane; add(l.pts, k ? 0 : from + 3); const on: LaneLink | undefined = l.links.find((q) => q.cab && q.turn === 'straight'); if (left <= 0 || !on || offMap(map).has(graph.lanes[on.to].edge)) break; add(on.pts, 0); lane = graph.lanes[on.to]; }
  return p;
}
/** Adds a short run along the kerb that ends at the stop, facing the other way from the line it follows. */
function withTail(body: Line, stop: Pose): Line {
  const m = Math.round((PAST + 6) / STEP), n = body.n + m + 1, join = (a: Float64Array, tail: (k: number) => number): Float64Array => { const o = new Float64Array(n); o.set(a); for (let k = 0; k <= m; k++) o[body.n + k] = tail((m - k) * STEP); return o; }, y = body.y[body.n - 1];
  return { n, x: join(body.x, (d) => stop.x - Math.sin(stop.heading) * d), y: join(body.y, () => y), z: join(body.z, (d) => stop.z + Math.cos(stop.heading) * d) };
}
/** Carries a survey straight on past its end, for a stop a little further along the same kerb. */
export function lengthen(road: Survey, metres: number, heading: number): void {
  const { line: l } = road, m = Math.ceil(metres / STEP), n = l.n + m, e = l.n - 1, on = (a: Float64Array, step: number): Float64Array => { const o = new Float64Array(n); o.set(a); for (let i = 1; i <= m; i++) o[e + i] = a[e] + step * i; return o; };
  const same = <T extends Float32Array | Int32Array>(a: T, make: (n: number) => T): T => { const o = make(n); o.set(a); o.fill(a[e], l.n); return o; };
  road.line = { n, x: on(l.x, Math.sin(heading) * STEP), y: on(l.y, 0), z: on(l.z, -Math.cos(heading) * STEP) }; road.mph = same(road.mph, (k) => new Float32Array(k)); road.own = same(road.own, (k) => new Float32Array(k)); road.edge = same(road.edge, (k) => new Int32Array(k));
}
/** Metres to the right of an edge's centre line, looking from a to b. */
function offCentre(e: RoadEdge, x: number, z: number): number {
  const p = e.pts; let best = Infinity, off = 0;
  for (let i = 3; i < p.length; i += 3) { const dx = p[i] - p[i - 3], dz = p[i + 2] - p[i - 1], q = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - p[i - 3]) * dx + (z - p[i - 1]) * dz) / q)), ex = x - p[i - 3] - dx * t, ez = z - p[i - 1] - dz * t, d = ex * ex + ez * ez; if (d < best) { best = d; off = (ez * dx - ex * dz) / Math.sqrt(q); } }
  return off;
}

/** A smooth curve from one pose to another as x,z pairs about `STEP` apart, and the sharpest bend in it. */
export function sweep(a: Pose, b: Pose, out: number[]): number {
  const d = Math.hypot(b.x - a.x, b.z - a.z), arm = d * 0.4, n = Math.max(4, Math.ceil(d / STEP)), ax = a.x + Math.sin(a.heading) * arm, az = a.z - Math.cos(a.heading) * arm, bx = b.x - Math.sin(b.heading) * arm, bz = b.z + Math.cos(b.heading) * arm; let most = 0; out.length = 0;
  for (let k = 0; k <= n; k++) {
    const u = k / n, v = 1 - u, c0 = v * v * v, c1 = 3 * v * v * u, c2 = 3 * v * u * u, c3 = u * u * u; out.push(c0 * a.x + c1 * ax + c2 * bx + c3 * b.x, c0 * a.z + c1 * az + c2 * bz + c3 * b.z);
    if (k < 2) continue; const i = out.length, h0 = headingOf(out[i - 4] - out[i - 6], out[i - 3] - out[i - 5]), h1 = headingOf(out[i - 2] - out[i - 4], out[i - 1] - out[i - 3]); most = Math.max(most, Math.abs(wrapAngle(h1 - h0)) / (Math.hypot(out[i - 2] - out[i - 4], out[i - 1] - out[i - 3]) || 1));
  }
  return most;
}

/** A shaped path with, for every point, the index on the surveyed line beside it. */
export interface Leg { path: Path; on: Int32Array; /** Where the middle of the back axle should finish. */ end: number; /** Come to rest there. */ stop: boolean; /** Index on the surveyed line this goes up to, when there is more of the same to add before the cab gets there, or -1. */ more: number }
export const poseOn = (l: Line, i: number): Pose => ({ x: l.x[i], z: l.z[i], heading: headingAt(l, i) });
const spare: number[] = [];

/**
 * Finds how to get from where the cab stands onto the line between two indexes: how far along to join it, or -1 if that takes more than
 * turning the wheel. `bend` is the sharpest curve allowed, `least` the shortest run-in.
 */
export function joinAt(line: Line, from: number, to: number, cab: Pose, bend: number, least: number): number {
  const i0 = nearest(line, cab.x, cab.z, from, Math.min(to, from + 120)); if (Math.hypot(line.x[i0] - cab.x, line.z[i0] - cab.z) > 25) return -1;
  for (let run = least; run < least + 34; run = run * 1.25 + 1) {
    const j = Math.min(to, i0 + Math.round(run / STEP)), b = poseOn(line, j), dx = b.x - cab.x, dz = b.z - cab.z; if (dx * Math.sin(cab.heading) - dz * Math.cos(cab.heading) < 1.5 || Math.abs(wrapAngle(b.heading - cab.heading)) > 1.4) { if (j === to) break; continue; }
    if (sweep(cab, b, spare) <= bend) return j; if (j === to) break;
  }
  return -1;
}

/** Metres of path to shape at a time, and how close to the end of it the cab may get before more is added. Shaping a whole trip at once would take a noticeable moment. */
const SPAN = 260;
export const TOP_UP = 150;
/** Length over which corners are rounded off, metres. */
const ROUND = 1.8;

/** Adds the next stretch to a leg. What is already there stays exactly as it is, so the cab feels nothing. */
export function extendLeg(map: SimMap, line: Line, leg: Leg, to: number, stop: Pose | null): Leg {
  const { path } = leg; let c = path.n - 1 - Math.round(24 / STEP); const least = c - Math.round(30 / STEP); while (c > least && Math.abs(path.k[c]) > 0.01) c--; if (Math.abs(path.k[c]) > 0.01) c = least + Math.round(30 / STEP); // carry on from somewhere straight if there is such a place
  const from: Pose = { x: path.x[c] + Math.sin(path.h[c]) * MID, z: path.z[c] - Math.cos(path.h[c]) * MID, heading: path.h[c] }, next = buildLeg(map, line, leg.on[Math.max(0, c - 8)], Math.min(to, leg.on[c] + Math.round(8 / STEP)), to, from, stop), n = c + next.path.n, twist = path.h[c] - next.path.h[0], turn = Math.round(twist / (2 * Math.PI)) * 2 * Math.PI;
  const glue = (a: Float64Array, b: Float64Array, add = 0): Float64Array => { const o = new Float64Array(n); o.set(a.subarray(0, c)); for (let i = 0; i < b.length; i++) o[c + i] = b[i] + add; return o; }, q = next.path, on = new Int32Array(n); on.set(leg.on.subarray(0, c)); on.set(next.on, c);
  return { path: { n, x: glue(path.x, q.x), y: glue(path.y, q.y), z: glue(path.z, q.z), h: glue(path.h, q.h, turn), k: glue(path.k, q.k), room: glue(path.room, q.room) }, on, end: c * STEP + next.end, stop: next.stop, more: next.more };
}

/** Builds the path from the cab, onto the line at `join`, along it to `last`, and into the kerb if there is a `rest`. Long ones are cut short, to be extended later. `first` is where this part of the route begins: before that it may have come down the same street the other way. */
export function buildLeg(map: SimMap, line: Line, first: number, join: number, last: number, cab: Pose, rest: Pose | null): Leg {
  const cut = last - join > (SPAN * 1.3) / STEP, to = cut ? join + Math.round(SPAN / STEP) : last, stop = cut ? null : rest;
  const px: number[] = [], pz: number[] = [], py: number[] = [], add = (x: number, z: number, y: number): void => { const n = px.length; if (n && Math.hypot(x - px[n - 1], z - pz[n - 1]) < 0.12) return; px.push(x); pz.push(z); py.push(y); };
  const curve = (a: Pose, b: Pose, y: number): void => { sweep(a, b, spare); for (let i = 0; i < spare.length; i += 2) add(spare[i], spare[i + 1], y); };
  const run = (p: Pose, m: number, y: number): void => { for (let d = STEP; d <= m; d += STEP) add(p.x + Math.sin(p.heading) * d, p.z - Math.cos(p.heading) * d, y); };
  const lead = stop ? back(stop, 4) : null; let off = to; // the last few metres are straight along the kerb
  if (stop && lead) { let i = nearest(line, lead.x, lead.z, join, to), k = Math.max(join, i - Math.round(Math.max(10, 9 * Math.abs(across(stop, poseOn(line, i)))) / STEP)); if (i - k < 8) k = Math.max(join, i - 8); off = k; }
  const direct = !!lead && off <= join; if (!direct) { curve(cab, poseOn(line, join), line.y[join]); for (let i = join; i <= off; i++) add(line.x[i], line.z[i], line.y[i]); }
  if (stop && lead) { curve(direct ? cab : poseOn(line, off), lead, line.y[to]); run(lead, 4, line.y[to]); run(stop, 7, line.y[to]); } else run({ x: line.x[off], z: line.z[off], heading: headingAt(line, off - 1) }, 7, line.y[off]);
  const pts: number[] = []; for (let i = 0; i < px.length; i++) pts.push(px[i], py[i], pz[i]);
  const mid = resample(pts), path = shapePath(map, mid, cab.heading, { pinStart: 2, pinEnd: stop ? 20 : 2, margin: 0.3, near: stop ? 56 : 0, round: ROUND }), on = new Int32Array(path.n);
  // Walk along both lines together to pair them up. The path is for the back axle, so look at the middle of the cab.
  let k = nearest(line, cab.x, cab.z, Math.max(first, join - 100), join); for (let i = 0; i < path.n; i++) { const mx = path.x[i] + Math.sin(path.h[i]) * MID, mz = path.z[i] - Math.cos(path.h[i]) * MID; let d = (line.x[k] - mx) ** 2 + (line.z[k] - mz) ** 2; for (let j = k + 1; j <= Math.min(to, k + 6); j++) { const q = (line.x[j] - mx) ** 2 + (line.z[j] - mz) ** 2; if (q < d) { d = q; k = j; } } on[i] = k; }
  const goal = stop ?? poseOn(line, off), axle = back(goal, MID), end = nearest(path, axle.x, axle.z, Math.max(0, path.n - 60)); return { path, on, end: end * STEP + along(path, end, axle), stop: !!stop, more: cut ? to : -1 };
}
export const back = (p: Pose, m: number): Pose => ({ x: p.x - Math.sin(p.heading) * m, z: p.z + Math.cos(p.heading) * m, heading: p.heading });
const across = (p: Pose, q: Pose): number => (q.x - p.x) * Math.cos(p.heading) + (q.z - p.z) * Math.sin(p.heading);
const along = (l: Path, i: number, p: Pose): number => (p.x - l.x[i]) * Math.sin(l.h[i]) - (p.z - l.z[i]) * Math.cos(l.h[i]);
