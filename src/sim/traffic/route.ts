import type { Lane, LaneLink, RoadClass, SimMap } from '../../contracts';
import type { Rng } from '../rng';
import type { Car } from './car';
import { MPH, type Net } from './net';
import { weighted } from './rng';

/** What sort of way someone likes to go. */
export type Style = 'car' | 'local' | 'cab' | 'big' | 'cycle';
/** How much longer a street feels than it is. Most people stick to main roads; cabbies know better. */
const TASTE: Record<Style, Partial<Record<RoadClass, number>>> = {
  car: { unclassified: 1.9, residential: 2.6, living_street: 7, service: 12 }, local: { unclassified: 1.1, residential: 1.2, living_street: 3, service: 8 },
  cab: { unclassified: 1.05, residential: 1.15, living_street: 2, service: 5 }, big: { tertiary: 1.3, unclassified: 4, residential: 6, living_street: 40, service: 40 },
  cycle: { trunk: 1.6, primary: 1.25, unclassified: 0.9, residential: 0.9, living_street: 0.9, service: 2 },
};
const BACK_STREETS = new Set<RoadClass>(['unclassified', 'residential', 'living_street', 'service']);
export const backStreet = (c: RoadClass): boolean => BACK_STREETS.has(c);

/**
 * Finds ways through the lanes near the cab, changes of lane included, so that a driver is in the right lane well before
 * the turn. Reuses its arrays: a search costs a fraction of a millisecond.
 */
export class Router {
  private readonly best: Float32Array; private readonly from: Int32Array; private readonly mark: Int32Array; private stamp = 0;
  private heap: number[] = []; private keys: number[] = [];
  /** Edges with something wrong in them right now, and how much longer they feel. */ readonly trouble = new Map<number, number>();
  constructor(private readonly map: SimMap, private readonly net: Net) { const n = map.graph.lanes.length; this.best = new Float32Array(n); this.from = new Int32Array(n); this.mark = new Int32Array(n); }

  /** Seconds-ish to drive an edge. Infinity if this kind of driver never would. */
  cost(d: number, style: Style, priv: boolean): number {
    const e = this.net.edgeOf(d); if (!this.net.allows(d, priv) || e.cls === 'pedestrian' || this.map.streetRules?.closed.has(e.id)) return Infinity;
    if (style === 'big' && (e.width < 5.4 || e.cls === 'living_street')) return Infinity;
    const k = TASTE[style][e.cls] ?? 1;
    return (e.length / Math.max(3, e.limitMph * MPH * 0.7)) * k * (this.map.streetRules?.cost(e.id) ?? 1) * (this.trouble.get(e.id) ?? 1);
  }

  /** Is there room to swing round here? Set by the driver model, which knows how a car moves. */ turnable: (k: LaneLink) => boolean = () => true; /** The same as far as anyone knows, for asking about hundreds of them. */ hopeful: (k: LaneLink) => boolean = () => true;
  /** Too tight to get round in one go. */ awkward: (k: LaneLink) => boolean = () => false;
  /** Seconds it is worth to avoid a turn: a right across a stream that never stops, or one that goes back the way it came, in one go or in two rights in a row. That is a U-turn through the middle of the junction. */
  private rash(l: Lane, k: LaneLink, before: number): number { if (k.turn !== 'right') return 0; if (this.net.doubles(k)) return 45; const { lanes } = this.map.graph; return (this.net.exposed(k) ? 40 : 0) + (this.about(l, before) ? 40 : 0); }
  /** Did a right turn lead on to this short piece of road? Then another right makes it a U-turn. */
  private about(l: Lane, before: number): boolean { return l.length < 25 && before >= 0 && this.map.graph.lanes[before].links.some((q) => q.to === l.id && q.turn === 'right'); }
  /** Round the end of an island in one go, where there is no room to: they would only end up against a post. */
  private stuck(k: LaneLink, style: Style): boolean { return style !== 'cycle' && k.turn === 'right' && this.net.doubles(k) && !this.hopeful(k); }
  /** May this driver take this link into its next lane? */
  open(k: LaneLink, style: Style, priv: boolean): boolean { return !this.map.streetRules?.closed.has(this.map.graph.lanes[k.to].edge) && (priv ? k.cab : k.car) && (priv || this.map.graph.lanes[k.to].kind !== 'bus') && (style !== 'big' || priv || k.turn === 'straight' || this.net.mayFit(k)); }

  /** Lanes from lane `a` to directed edge `goal`, both ends included. Two neighbours in a row mean a change of lane. Null if there is no way within `limit` lanes. */
  find(a: number, goal: number, style: Style, priv: boolean, limit = 2600): number[] | null {
    const { net, best, from, mark } = this, { lanes, edges } = this.map.graph, st = ++this.stamp, ge = edges[Math.max(0, goal) >> 1], gp = ge.line ?? ge.pts, gx = gp[0], gz = gp[2], pull = goal < 0 ? 0 : 1 / 13;
    this.heap.length = this.keys.length = 0; best[a] = 0; from[a] = -1; mark[a] = st; this.push(a, 0);
    const reach = (t: number, g: number, via: number): void => { if (mark[t] === st && g >= best[t]) return; mark[t] = st; best[t] = g; from[t] = via; const p = lanes[t].line ?? lanes[t].pts, m = p.length - 3; this.push(t, g + Math.hypot(p[m] - gx, p[m + 2] - gz) * pull); };
    for (let n = 0; this.heap.length && n < limit; n++) {
      const id = this.pop(), l = lanes[id], d = net.dirId(l); if (d === goal) return this.unwind(id);
      const g = best[id];
      for (const side of [l.left, l.right]) if (side >= 0 && (l.length > 9 || !l.links.length) && (priv || lanes[side].kind !== 'bus')) reach(side, g + (l.length < 25 && l.links.length ? 7 : 3) + (l.kind === 'bus' ? 1.5 : 0) + (net.pinched.has(side) ? 50 : 0), id);
      for (const k of l.links) {
        if (!this.open(k, style, priv) || this.stuck(k, style) || (style === 'big' && k.turn === 'right' && this.about(l, from[id])) || (k.turn === 'uturn' && (!net.deadEnd(d, priv) || (style !== 'cycle' && !this.hopeful(k))))) continue; const c = this.cost(net.dirId(lanes[k.to]), style, priv); if (c === Infinity) continue;
        reach(k.to, g + c + (k.turn === 'right' ? 5 + (style === 'cycle' ? 0 : this.rash(l, k, from[id])) : k.turn === 'left' ? 2.5 : k.turn === 'uturn' ? 25 : 0) + (k.signal >= 0 ? 5 : 0) + (l.left >= 0 || l.right >= 0 ? 4 * Math.min(4, net.cutsAcross(k)) : 0) + (style !== 'cycle' && k.turn !== 'straight' && this.awkward(k) ? 45 : 0) + (lanes[k.to].kind === 'bus' ? -0.5 : 0) + (lanes[k.to].links.length ? 0 : 20) + (style !== 'cycle' && net.pinched.has(k.to) ? 50 : 0), id);
      }
    }
    return null;
  }

  /** Lanes that follow a given list of directed edges, starting from lane `a`, which is on `way[at]`. For buses and vehicles the game sends. */
  along(a: number, way: readonly number[], at: number, priv: boolean, count = 14): number[] | null {
    const { net, best, from, mark } = this, { lanes } = this.map.graph, st = ++this.stamp; best[a] = 0; from[a] = -1; mark[a] = st; let layer: number[] = [a], end = a;
    for (let i = at; i < Math.min(way.length, at + count); i++) {
      // Shuffle across this edge first, then take the links that lead to the next one.
      for (let pass = 0; pass < 3; pass++) for (const id of [...layer]) for (const side of [lanes[id].left, lanes[id].right]) if (side >= 0 && (priv || lanes[side].kind !== 'bus')) { const g = best[id] + (lanes[id].length < 25 ? 6 : 3); if (mark[side] !== st) layer.push(side); else if (g >= best[side]) continue; mark[side] = st; best[side] = g; from[side] = id; }
      end = layer.reduce((p, q) => (best[q] < best[p] || (best[q] === best[p] && lanes[q].index < lanes[p].index) ? q : p)); if (i + 1 >= way.length) break;
      const next: number[] = [];
      for (const id of layer) for (const k of lanes[id].links) if (!this.map.streetRules?.closed.has(lanes[k.to].edge) && net.dirId(lanes[k.to]) === way[i + 1] && (priv ? k.cab : k.car)) { const g = best[id] + (lanes[k.to].index ? 0.6 * lanes[k.to].index : 0); if (mark[k.to] === st && g >= best[k.to]) continue; if (mark[k.to] !== st) next.push(k.to); mark[k.to] = st; best[k.to] = g; from[k.to] = id; }
      if (!next.length) return i === at ? null : this.unwind(end); layer = next;
    }
    return this.unwind(end);
  }
  /** After `find` with goal -1, which looks everywhere: the way to any lane it reached, or null. */
  found(lane: number): number[] | null { return this.mark[lane] === this.stamp ? this.unwind(lane) : null; }
  private unwind(end: number): number[] { const out: number[] = []; for (let k = end; k >= 0; k = this.from[k]) out.push(k); return out.reverse(); }

  private push(v: number, key: number): void {
    const h = this.heap, q = this.keys; let i = h.length; h.push(v); q.push(key);
    while (i) { const p = (i - 1) >> 1; if (q[p] <= key) break; h[i] = h[p]; q[i] = q[p]; i = p; } h[i] = v; q[i] = key;
  }
  private pop(): number {
    const h = this.heap, q = this.keys, top = h[0], v = h.pop()!, key = q.pop()!, n = h.length; if (!n) return top;
    let i = 0; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && q[c + 1] < q[c]) c++; if (q[c] >= key) break; h[i] = h[c]; q[i] = q[c]; i = c; } h[i] = v; q[i] = key;
    return top;
  }

  /** One plausible way out of this lane, for when there is no route or no time to work one out. */
  wander(l: Lane, c: Car, rng: Rng, not = -1): LaneLink | null {
    const { net } = this, style = styleOf(c), w: number[] = [], ways: LaneLink[] = [], end = net.deadEnd(net.dirId(l), c.priv);
    for (const k of l.links) {
      if (!this.open(k, style, c.priv) || this.stuck(k, style) || k.id === not || (k.turn === 'uturn' && (!end || (style !== 'cycle' && !this.turnable(k))))) continue; const t = net.dirId(this.map.graph.lanes[k.to]), cost = this.cost(t, style, c.priv); if (net.deadEnd(t, c.priv) && (c.big || net.edgeOf(t).length < 14)) continue; // nothing there for anybody
      ways.push(k); w.push(cost === Infinity ? 0.001 : ((k.turn === 'straight' ? 3 : k.turn !== 'right' ? 1 : this.net.doubles(k) ? 0.05 : this.net.exposed(k) ? 0.15 : 1) * (net.deadEnd(t, c.priv) || (!c.two && net.pinched.has(k.to)) ? 0.02 : 1)) / (TASTE[style][net.edgeOf(t).cls] ?? 0.8));
    }
    const i = weighted(rng, w); if (i >= 0) return ways[i];
    // Nothing good. A tight corner is still better than the end of a road with no room to turn round.
    const on = (k: LaneLink): boolean => k.id !== not && k.turn !== 'uturn' && !net.deadEnd(net.dirId(this.map.graph.lanes[k.to]), c.priv);
    return l.links.find((k) => on(k) && this.open(k, style, c.priv)) ?? (c.big ? l.links.find((k) => on(k) && this.open(k, 'car', c.priv)) : undefined) ?? l.links.find((k) => this.open(k, style, c.priv) && k.id !== not && (k.turn !== 'uturn' || c.two || this.turnable(k))) ?? null;
  }
}

export const styleOf = (c: Car): Style => (c.kind === 'cab' ? 'cab' : c.big ? 'big' : c.two ? 'cycle' : c.temper.cheek > 0.5 || c.kind === 'van' ? 'local' : 'car');
