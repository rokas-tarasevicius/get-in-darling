import type { Front } from '../../../src/contracts/front';
import type { TileData } from '../../../src/contracts/tile';

const HEX = /^#[0-9a-f]{6}$/i;

/** What is wrong with a front, in words. */
export function faults(f: Front, t: TileData): string[] {
  const o: string[] = [], b = t.buildings.find((x) => x.id === f.building), say = (s: string): void => { o.push(`building ${f.building}, edges ${f.edges.join(',')}: ${s}`); }; if (!b) { say('no such building in this tile'); return o; }
  const r = b.rings[0], n = r.length / 2, len = (e: number): number => Math.hypot(r[((e + 1) % n) * 2] - r[e * 2], r[((e + 1) % n) * 2 + 1] - r[e * 2 + 1]);
  if (!f.edges.length || f.edges.some((e, i) => !Number.isInteger(e) || e < 0 || e >= n || (i > 0 && e !== (f.edges[i - 1] + 1) % n))) { say(`edges must follow one another round the outline (it has ${n})`); return o; }
  const map = f.edges.reduce((s, e) => s + len(e), 0); if (f.length < map * .62 || f.length > map * 1.6) say(`${f.length} m long, ${map.toFixed(1)} m on the map: is it the right building?`);
  if (!(f.sure >= 0 && f.sure <= 1)) say('sure must lie between 0 and 1'); if (!/^20\d\d-\d\d$/.test(f.seen)) say(`seen must be a month like 2026-06, not ${f.seen}`);
  let x = 0; f.houses.forEach((h, i) => {
    const at = (s: string): void => say(`house ${i + 1}: ${s}`), inside = (a: number, c: number, what: string, slack = .3): void => { if (a < h.x0 - slack || c > h.x1 + slack) at(`${what} from ${a.toFixed(2)} to ${c.toFixed(2)} lies outside the house (${h.x0} to ${h.x1})`); };
    if (Math.abs(h.x0 - x) > .02) at(`starts at ${h.x0}, the one before ends at ${x}`); x = h.x1; if (h.x1 - h.x0 < 1) at(`${(h.x1 - h.x0).toFixed(2)} m wide`); if (h.top < 2.2 || h.top > 320) at(`${h.top} m high`); if (h.ground.top > h.top) at('the ground floor ends above the wall');
    let y = 0; for (const s of h.storeys) { if (s.y1 <= s.y0) at(`a storey from ${s.y0} to ${s.y1}`); if (s.y0 < y - .05) at(`the storey at ${s.y0} starts below the one before`); y = s.y1; if (s.y0 > h.top) at(`a storey at ${s.y0} above the wall (${h.top})`);
      for (const w of s.windows) { inside(w.x - w.w / 2, w.x + w.w / 2, w.kind); if (w.y1 <= w.y0 || w.w <= 0) at(`a ${w.kind} of ${w.w} by ${(w.y1 - w.y0).toFixed(2)}`); if (w.y1 > h.top + .3) at(`a ${w.kind} up to ${w.y1}, the wall ends at ${h.top}`); if ((w.y0 < s.y0 - .6 || w.y1 > s.y1 + .6) && !h.recesses?.some((r) => w.x > r.x0 && w.x < r.x1)) at(`a ${w.kind} from ${w.y0} to ${w.y1} in the storey from ${s.y0} to ${s.y1}`); } }
    for (const r of h.recesses ?? []) { inside(r.x0, r.x1, 'a recess'); if (r.x1 - r.x0 < .3 || r.y1 - r.y0 < .5) at(`a recess of ${(r.x1 - r.x0).toFixed(2)} by ${(r.y1 - r.y0).toFixed(2)}`); if (r.y1 > h.top) at(`a recess up to ${r.y1}, the wall ends at ${h.top}`); if (!(r.deep > 0 && r.deep < 12)) at(`a recess ${r.deep} m deep`); }
    for (const s of h.ground.shops) { inside(s.x0, s.x1, `shop '${s.name}'`); if (s.x1 - s.x0 < .5) at(`shop '${s.name}' is ${(s.x1 - s.x0).toFixed(2)} m wide`); if (s.fascia && s.fascia.y1 <= s.fascia.y0) at(`the fascia of '${s.name}' is upside down`); for (const d of s.doors ?? []) if (d.x < s.x0 || d.x > s.x1) at(`a door of '${s.name}' at ${d.x} outside it`); for (const l of [...(s.fascia?.signs ?? []), ...(s.signs ?? []), ...(s.awning?.signs ?? [])]) if (l.x1 <= l.x0 || l.y1 <= l.y0) at(`the lettering '${l.text}' has no size`); }
    const shops = [...h.ground.shops].sort((p, q) => p.x0 - q.x0); shops.forEach((s, k) => { if (k && s.x0 < shops[k - 1].x1 - .15) at(`shops '${shops[k - 1].name}' and '${s.name}' overlap`); });
    JSON.stringify(h, (k, v: unknown) => { if (/^(colour|frame|ink|stripe)$/.test(k) && typeof v === 'string' && !HEX.test(v)) at(`'${v}' is not a colour like #a07a60`); if (typeof v === 'number' && !Number.isFinite(v)) at(`${k} is not a number`); return v; });
  }); if (Math.abs(x - f.length) > .35) say(`the houses end at ${x}, the front at ${f.length}`); return o;
}
