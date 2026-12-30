import { appendFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { KERB, Surface, headingOf, wrapAngle, type SimMap, type Solid } from '../../src/contracts';
import { loadSimMap } from '../../src/map';
import { fileSource } from '../../src/map/node';
import { along, planLength, project } from '../../src/map/line';
import { openBlt } from '../../src/map/blt';
import type { SimHead } from '../../src/map/head';

const DRIVE = new Set([Surface.Road, Surface.BusLane, Surface.CycleLane, Surface.Crossing, Surface.Setts]);
let map: SimMap;
beforeAll(async () => { map = await loadSimMap(fileSource()); });

/** Share of `items` for which `ok` is true, with a few of the failures named so a red test says where to look. All of them go into the file BL_FAULTS names, so that two maps can be compared (tools/streets/junctions/round.py). */
function share<T>(items: T[], ok: (t: T) => boolean, name: (t: T) => string): { value: number; bad: string[] } {
  const bad: string[] = [], tell = process.env['BL_FAULTS'], all: string[] = []; let good = 0;
  for (const t of items) if (ok(t)) good++; else { if (bad.length < 12) bad.push(name(t)); if (tell) all.push(name(t)); }
  if (tell && all.length) appendFileSync(tell, JSON.stringify([expect.getState().currentTestName, all]) + '\n');
  return { value: items.length ? good / items.length : 1, bad };
}
const osgb = (x: number, z: number): string => `E${Math.round(x + 530000)} N${Math.round(180000 - z)}`;
const inPlay = (x: number, z: number): boolean => { const p = map.playable; let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i].z > z !== p[j].z > z && x < ((p[j].x - p[i].x) * (z - p[i].z)) / (p[j].z - p[i].z) + p[i].x) c = !c; return c; };
const inside = (s: Solid, x: number, z: number): boolean => { const r = s.ring; let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };

describe('graph', () => {
  it('gives opposing traffic separate lanes on divided roads', () => {
    const g = map.graph;
    for (const [street, x, z] of [
      ['West Cromwell Road', -5152, 1504], ['Strand', 353, -659],
      ['Waterloo Bridge', 699, -680], ['Oxford Street', -815, -1269],
    ] as const) {
      const nearby = g.lanes.filter((l) => g.edges[l.edge].oneway && project(l.pts, x, z).dist < 16);
      let pairs = 0;
      for (const a of nearby) {
        const p = along(a.pts, project(a.pts, x, z).t);
        for (const b of nearby) {
          if (a.edge === b.edge) continue;
          const { t, dist } = project(b.pts, p.x, p.z), q = along(b.pts, t);
          if (p.dx * q.dx + p.dz * q.dz > -0.85 || Math.abs(p.y - q.y) > 2.5) continue;
          pairs++;
          expect(dist, street).toBeGreaterThan(1.9);
        }
      }
      expect(pairs, street).toBeGreaterThan(0);
    }
  });

  it('numbers everything by position and joins it up', () => {
    const { nodes, edges, lanes, links } = map.graph;
    nodes.forEach((n, i) => expect(n.id).toBe(i)); edges.forEach((e, i) => { if (e.id !== i || !nodes[e.a].edges.includes(i) || !nodes[e.b].edges.includes(i)) throw new Error(`edge ${i}`); });
    lanes.forEach((l, i) => { if (l.id !== i || !edges[l.edge].lanes.includes(i)) throw new Error(`lane ${i}`); }); links.forEach((l, i) => { if (l.id !== i || !lanes[l.from].links.includes(l)) throw new Error(`link ${i}`); });
    expect(edges.length).toBeGreaterThan(500);
  });

  it('runs every link exactly from the end of one lane to the start of the next', () => {
    const { lanes, links } = map.graph;
    for (const l of links) {
      const a = lanes[l.from].pts, b = lanes[l.to].pts, p = l.pts, n = p.length, m = a.length;
      const d0 = Math.hypot(p[0] - a[m - 3], p[1] - a[m - 2], p[2] - a[m - 1]), d1 = Math.hypot(p[n - 3] - b[0], p[n - 2] - b[1], p[n - 1] - b[2]);
      if (d0 > 0.02 || d1 > 0.02) throw new Error(`link ${l.id} at ${osgb(p[0], p[2])} misses by ${d0.toFixed(2)} and ${d1.toFixed(2)}`);
    }
  });

  it('draws turns the way the bake drew them when it cleared the road under them', async () => {
    const bytes = await fileSource()('sim.blt');
    expect(bytes.byteLength).toBeLessThan(8_000_000);
    const { sample } = (await openBlt<SimHead>(bytes)).head; expect(sample!.length).toBeGreaterThan(30);
    const r = share(sample!, ([id, pts]) => { const l = map.graph.links[id]; return pts.every(([x, , z]) => project(l.pts, x, z).dist < 0.12); }, ([id, pts]) => `link ${id} ${osgb(pts[0][0], pts[0][2])}`); expect(r.value, r.bad.join('; ')).toBeGreaterThan(0.9);
  });

  it('leaves and joins lanes without a kink', () => {
    const { lanes, links } = map.graph;
    const r = share(links.filter((l) => l.cab && l.length > 1.5), (l) => {
      const a = along(lanes[l.from].pts, lanes[l.from].length - 0.4), b = along(lanes[l.to].pts, 0.4), s = along(l.pts, 0.2), e = along(l.pts, l.length - 0.2);
      return Math.abs(wrapAngle(headingOf(a.dx, a.dz) - headingOf(s.dx, s.dz))) < 0.45 && Math.abs(wrapAngle(headingOf(b.dx, b.dz) - headingOf(e.dx, e.dz))) < 0.45;
    }, (l) => osgb(l.pts[0], l.pts[2]));
    expect(r.value, r.bad.join('; ')).toBeGreaterThan(0.985);
  });

  it('keeps cab lanes one connected network', () => {
    const { lanes, links } = map.graph, ok = (id: number): boolean => { const l = lanes[id], e = map.graph.edges[l.edge]; return l.dir === 1 ? e.cab : e.cabBack; }, all = lanes.filter((l) => ok(l.id));
    const reach = (next: (id: number) => number[]): number => { const seen = new Set([start]), todo = [start]; while (todo.length) for (const n of next(todo.pop()!)) if (!seen.has(n) && ok(n)) { seen.add(n); todo.push(n); } return seen.size; };
    const back = new Map<number, number[]>(); for (const l of links) if (l.cab) back.set(l.to, [...(back.get(l.to) ?? []), l.from]);
    const beside = (id: number): number[] => [lanes[id].left, lanes[id].right].filter((n) => n >= 0), start = map.graph.edges[map.places[0].stop.edge].lanes.find(ok)!;
    expect(reach((id) => [...lanes[id].links.filter((l) => l.cab).map((l) => l.to), ...beside(id)]) / all.length).toBeGreaterThan(0.99);
    expect(reach((id) => [...(back.get(id) ?? []), ...beside(id)]) / all.length).toBeGreaterThan(0.99);
  });

  it('gives every lane somewhere to go', () => {
    const { lanes, edges } = map.graph;
    for (const who of ['cab', 'car'] as const) {
      const open = lanes.filter((l) => { const e = edges[l.edge]; return (l.dir === 1 ? e[who] : who === 'cab' ? e.cabBack : e.carBack) && (who === 'cab' || l.kind === 'all'); });
      const r = share(open, (l) => l.links.some((k) => k[who]), (l) => `${l.id} ${map.graph.names[edges[l.edge].name]} ${osgb(l.pts[0], l.pts[2])}`); expect(r.value, `${who}: ${r.bad.join('; ')}`).toBeGreaterThan(0.998);
    }
  });

  it('never folds a lane or a link back on itself', () => {
    const { lanes, links } = map.graph, sharpest = (p: Float32Array): number => { let m = 0; for (let i = 6; i < p.length; i += 3) m = Math.max(m, Math.abs(wrapAngle(headingOf(p[i] - p[i - 3], p[i + 2] - p[i - 1]) - headingOf(p[i - 3] - p[i - 6], p[i - 1] - p[i - 4])))); return m; }, LIMIT = (50 * Math.PI) / 180;
    const a = share(lanes, (l) => sharpest(l.pts) < LIMIT, (l) => `lane ${l.id} ${osgb(l.pts[0], l.pts[2])}`), b = share(links.filter((l) => l.turn !== 'uturn'), (l) => sharpest(l.pts) < LIMIT, (l) => `link ${l.id} ${osgb(l.pts[0], l.pts[2])}`);
    expect(a.value, a.bad.join('; ')).toBeGreaterThan(0.999); expect(b.value, b.bad.join('; ')).toBeGreaterThan(0.999);
  });

  it('gives turns a radius a cab can drive', () => {
    const tightest = (p: Float32Array): number => { let r = Infinity; const n = p.length / 3, s = Math.max(1, Math.round(n / 7)); for (let i = s; i < n - s; i++) { const a = 3 * (i - s), b = 3 * i, c = 3 * (i + s), x1 = p[b] - p[a], z1 = p[b + 2] - p[a + 2], x2 = p[c] - p[b], z2 = p[c + 2] - p[b + 2], cr = Math.abs(x1 * z2 - z1 * x2) / 2, l = Math.hypot(x1, z1) * Math.hypot(x2, z2) * Math.hypot(p[c] - p[a], p[c + 2] - p[a + 2]); if (cr > 1e-4) r = Math.min(r, l / (4 * cr)); } return r; };
    const { links } = map.graph, r = share(links.filter((l) => (l.turn === 'left' || l.turn === 'right') && inPlay(l.pts[0], l.pts[2])), (l) => tightest(l.pts) > 2.6, (l) => `link ${l.id} ${osgb(l.pts[0], l.pts[2])}`); expect(r.value, r.bad.join('; ')).toBeGreaterThan(0.92); // the rest are real: mews arches and medieval corners, and pavements that photographs show wider than the map had them
  });

  it('stops the lanes of one direction level with each other', () => {
    const { lanes } = map.graph, r = share(lanes.filter((l) => l.right >= 0), (l) => { const a = along(l.pts, l.length), b = lanes[l.right].pts, n = b.length; return Math.abs((b[n - 3] - a.x) * a.dx + (b[n - 1] - a.z) * a.dz) < 1.6; }, (l) => osgb(l.pts[l.pts.length - 3], l.pts[l.pts.length - 1]));
    expect(r.value, r.bad.join('; ')).toBeGreaterThan(0.99);
  });

  it('lets a cab go where a car may not', () => {
    const { edges, links } = map.graph;
    expect(edges.some((e) => e.cab && !e.car)).toBe(true); expect(links.some((l) => l.cab && !l.car)).toBe(true);
  });

  it('gives every signal group something to do in each traffic phase', () => {
    const used = map.graph.signals.map(() => new Set<number>());
    for (const l of map.graph.links) if (l.signal >= 0) for (const p of l.phases) used[l.signal].add(p);
    map.graph.signals.forEach((s) => { const last = s.phases.length - 1; expect(s.phases[last].people).toBe(true); expect(used[s.id].has(last)).toBe(false); });
  });
});

describe('ground', () => {
  it('places the measured Greek Street and Archer Street kerbs between tarmac and footway', () => {
    for (const [ax, az, bx, bz, distance, left, right] of [
      [-212.77, -1135.63, -174.84, -1051.73, 50, -2.55, 2.95],
      [-435.98, -813.39, -365.23, -863.35, 67, -3.05, 1.85],
    ]) {
      const length = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / length, dz = (bz - az) / length;
      const surface = (side: number) => map.surface(ax + distance * dx - side * dz, az + distance * dz + side * dx);
      expect(DRIVE.has(surface(left + 0.35))).toBe(true);
      expect(DRIVE.has(surface(right - 0.35))).toBe(true);
      expect(surface(left - 0.35)).toBe(Surface.Pavement);
      expect(surface(right + 0.35)).toBe(Surface.Pavement);
    }
  });

  it('keeps Savoy Place below Adelphi Terrace across the bank', () => {
    expect(map.terrain(423, -551.5) - map.terrain(411, -523.2)).toBeGreaterThan(7);
  });

  it('matches the drawn surface where a packed kerb passes through the 8 m cell centre', () => {
    // Centres of substantial triangles on the two sides of these kerbs.
    for (const [x, z] of [[1369.82, -1066.38], [1372.49, -1067.44], [-4650.17, -459]]) {
      expect(map.surface(x, z), osgb(x, z)).toBe(Surface.Pavement);
    }
    for (const [x, z] of [[-236.72, -2668.28], [-238.52, -2667.84]]) {
      expect(map.surface(x, z), osgb(x, z)).toBe(Surface.Road);
    }
  });

  it('has no steps along roads or where they meet', () => {
    const { edges, nodes } = map.graph, bits: { g: number; at: string }[] = [];
    for (const e of edges) {
      const p = e.pts, n = p.length; if (!(e.cab || e.cabBack) || !inPlay(p[0], p[2])) continue;
      for (let i = 3; i < n; i += 3) { const l = Math.hypot(p[i] - p[i - 3], p[i + 2] - p[i - 1]); bits.push({ g: Math.abs(p[i + 1] - p[i - 2]) / Math.max(l, 0.5), at: `${map.graph.names[e.name]} ${osgb(p[i], p[i + 2])}` }); }
      for (const [k, nd] of [[0, nodes[e.a]], [n - 3, nodes[e.b]]] as const) if (Math.hypot(p[k] - nd.x, p[k + 1] - nd.y, p[k + 2] - nd.z) > 0.12) throw new Error(`edge ${e.id} does not end at its node, ${osgb(p[k], p[k + 2])}`);
    }
    const r = share(bits, (b) => b.g < 0.2, (b) => `${b.g.toFixed(2)} ${b.at}`); expect(r.value, r.bad.join('; ')).toBeGreaterThan(0.999);
  });

  it('agrees with the road graph about height', () => {
    const r = share(map.graph.lanes.filter((l) => inPlay(l.pts[0], l.pts[2])), (l) => { const q = along(l.pts, l.length / 2); return Math.abs(map.ground(q.x, q.z, q.y).y - q.y) < 0.12; }, (l) => osgb(l.pts[0], l.pts[2]));
    expect(r.value, r.bad.join('; ')).toBeGreaterThan(0.99);
  });

  it('puts lanes on the road and says which road', () => {
    const pts = map.graph.lanes.filter((l) => l.length > 1).flatMap((l) => [0.1, 0.5, 0.9].map((f) => ({ l, ...along(l.pts, l.length * f) }))).filter((q) => inPlay(q.x, q.z));
    const r = share(pts, (q) => DRIVE.has(map.ground(q.x, q.z, q.y).surface), (q) => `${map.graph.names[map.graph.edges[q.l.edge].name]} ${osgb(q.x, q.z)}`);
    expect(r.value, r.bad.join('; ')).toBeGreaterThan(0.995);
    const under = share(pts, (q) => map.ground(q.x, q.z, q.y).edge >= 0, (q) => osgb(q.x, q.z)); expect(under.value, under.bad.join('; ')).toBeGreaterThan(0.995);
  });

  it('raises the pavement by exactly one kerb', () => {
    const seen: { d: number; at: string }[] = [];
    for (const e of map.graph.edges) { const q = along(e.pts, e.length / 2); if (e.layer || !inPlay(q.x, q.z)) continue; for (const s of [-1, 1]) { const x = q.x - q.dz * s * (e.width / 2 + 0.8), z = q.z + q.dx * s * (e.width / 2 + 0.8), g = map.ground(x, z, q.y); if (g.surface === Surface.Pavement) seen.push({ d: g.y - map.terrain(x, z) - KERB, at: osgb(x, z) }); } }
    expect(seen.length).toBeGreaterThan(250); const r = share(seen, (v) => Math.abs(v.d) < 1e-4, (v) => `${v.d.toFixed(2)} ${v.at}`); expect(r.value, r.bad.join('; ')).toBeGreaterThan(0.995); // the rest stand on a bridge
  });
});

describe('solids', () => {
  it('leaves every lane and every turn clear, on bridges and in tunnels too', () => {
    // Metre by metre: nothing solid within 95 cm of where the middle of a cab goes, thin walls included.
    const reach = 0.95, near = (s: Solid, x: number, z: number): boolean => { const r = s.ring; if (inside(s, x, z)) return true; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const dx = r[i] - r[j], dz = r[i + 1] - r[j + 1], t = Math.max(0, Math.min(1, ((x - r[j]) * dx + (z - r[j + 1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(r[j] + dx * t - x, r[j + 1] + dz * t - z) < reach) return true; } return false; };
    const { lanes, links, edges, names } = map.graph, all: { pts: Float32Array; name: string }[] = [...lanes.filter((l) => (l.dir === 1 ? edges[l.edge].cab : edges[l.edge].cabBack)).map((l) => ({ pts: l.pts, name: `L${l.id} ${names[edges[l.edge].name]}` })), ...links.filter((l) => l.cab).map((l) => ({ pts: l.pts, name: `K${l.id} ${names[edges[lanes[l.to].edge].name]}` }))], every = Math.ceil(all.length / 14000);
    const r = share(all.filter((_, i) => i % every === 0), ({ pts }) => { const n = planLength(pts); for (let t = 0; t <= n; t += 1) { const q = along(pts, t); for (const s of map.solidsNear(q.x, q.z, reach)) if (s.minY < q.y + 1.9 && s.maxY > q.y + 0.3 && near(s, q.x, q.z)) return false; } return true; }, (q) => `${q.name} ${osgb(q.pts[0], q.pts[2])}`);
    expect(r.value, r.bad.join('; ')).toBeGreaterThan(0.998);
  });

  it('lays tarmac under every lane and every turn, wheel to wheel, with no holes and no steps', () => {
    const { lanes, links, edges, names } = map.graph, all = [...lanes.filter((l) => (l.dir === 1 ? edges[l.edge].cab : edges[l.edge].cabBack)).map((l) => ({ pts: l.pts, name: `L${l.id} ${names[edges[l.edge].name]}` })), ...links.filter((l) => l.cab).map((l) => ({ pts: l.pts, name: `K${l.id} ${names[edges[lanes[l.to].edge].name]}` }))], every = Math.ceil(all.length / 16000), some = all.filter((q, i) => i % every === 0 && inPlay(q.pts[0], q.pts[2])), rough: string[] = [];
    const r = share(some, ({ pts, name }) => {
      const n = planLength(pts); let ok = true, y1 = NaN, y2 = NaN;
      for (let t = 0; t <= n; t += 1.5) {
        const q = along(pts, t); for (const side of [0, -0.7, 0.7]) { const g = map.ground(q.x - q.dz * side, q.z + q.dx * side, q.y + 0.2); if (!DRIVE.has(g.surface) || Math.abs(g.y - q.y) > 0.16) ok = false; }
        const y = map.ground(q.x, q.z, q.y + 0.2).y, bend = Math.abs(y - 2 * y1 + y2) / 1.5; if (bend > 0.2 && rough.length < 40) rough.push(`${(bend * 100).toFixed(0)}% ${name} ${osgb(q.x, q.z)}`); y2 = y1; y1 = y;
      }
      return ok;
    }, (q) => `${q.name} ${osgb(q.pts[0], q.pts[2])}`);
    expect(r.value, r.bad.join('; ')).toBeGreaterThan(0.99); expect(rough.length, rough.join('; ')).toBeLessThan(16); // the slope never changes by more than a fifth within three metres
  });

  it('leaves room to drive between the parked cars', () => {
    // Every two metres, look across the road: the widest clear gap that includes the lane must take a cab with a hand's breadth to spare.
    const every = Math.ceil(map.graph.lanes.length / 2200), pts = map.graph.lanes.filter((l) => l.id % every === 0 && map.graph.edges[l.edge].cls !== 'service').flatMap((l) => { const o = []; for (let t = 1; t < l.length; t += 2) o.push({ l, ...along(l.pts, t) }); return o; }).filter((q) => inPlay(q.x, q.z));
    const clear = (q: { x: number; y: number; z: number; dx: number; dz: number }): number => { const near = map.solidsNear(q.x, q.z, 3.2).filter((s) => s.kind !== 'building' && s.minY < q.y + 1.8 && s.maxY > q.y + 0.25); let a = 0, b = 0; for (const side of [-1, 1]) for (let d = 0.1; d <= 3; d += 0.1) { const x = q.x - q.dz * d * side, z = q.z + q.dx * d * side; if (near.some((s) => x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ && inside(s, x, z))) break; if (side < 0) a = d; else b = d; } return a + b; };
    const r = share(pts, (q) => clear(q) > 2.55, (q) => `lane ${q.l.id} ${map.graph.names[map.graph.edges[q.l.edge].name]} ${osgb(q.x, q.z)}`); expect(r.value, r.bad.join('; ')).toBeGreaterThan(0.998);
  });

  it('winds every outline counter-clockwise from above', () => {
    for (const p of map.places) for (const s of map.solidsNear(p.x, p.z, 60)) { let a = 0; for (let i = 0, j = s.ring.length - 2; i < s.ring.length; j = i, i += 2) a += s.ring[j] * s.ring[i + 1] - s.ring[i] * s.ring[j + 1]; expect(a).toBeLessThan(0); }
  });
});

describe('buses and crossings', () => {
  it('runs real routes along joined-up streets, past their own stops', () => {
    const { edges } = map.graph, routes = map.busRoutes!, stops = map.busStops!; expect(routes.length).toBeGreaterThan(40);
    for (const r of routes) for (let i = 1; i < r.steps.length; i++) { const a = r.steps[i - 1], b = r.steps[i], end = a.dir === 1 ? edges[a.edge].b : edges[a.edge].a, start = b.dir === 1 ? edges[b.edge].a : edges[b.edge].b; if (end !== start) throw new Error(`${r.ref} to ${r.to} jumps between edges ${a.edge} and ${b.edge}`); }
    const own = share(routes.flatMap((r) => r.stops.map((s) => ({ r, s }))), ({ r, s }) => r.steps.some((q) => q.edge === stops[s].edge), ({ r, s }) => `${r.ref} ${stops[s].name}`); expect(own.value, own.bad.join('; ')).toBeGreaterThan(0.95);
  });

  it('gives each push-button crossing a local group with a pedestrian phase', () => {
    for (const c of map.crossings!) if (c.kind === 'signal' && inPlay(c.ax, c.az)) {
      expect(map.graph.signals[c.signal]?.phases.at(-1)?.people, osgb(c.ax, c.az)).toBe(true);
    }
  });

  it('starts a route on the level the cab is on, not in the tunnel below or on the bridge above', () => {
    const g = map.graph, over = new Set(['Aldwych', 'Kingsway', 'Lancaster Place', 'Knightsbridge', 'Harrow Road', 'Strand Underpass', 'Westway']), to = map.places.find((p) => p.id === 'fabric')!.stop, wrong: string[] = []; let tricky = 0;
    for (const e of g.edges) if ((e.cab || e.cabBack) && over.has(g.names[e.name])) for (let i = 3; i < e.pts.length; i += 3) {
      const [x, y, z] = [0, 1, 2].map((k) => (e.pts[i - 3 + k] + e.pts[i + k]) / 2), flat = g.nearestEdge(x + 2.6, z, { profile: 'cab' })!, high = (id: number): number => { const p = g.edges[id].pts; let d = Infinity, h = 0; for (let k = 0; k < p.length; k += 3) { const q = Math.hypot(p[k] - x, p[k + 2] - z); if (q < d) { d = q; h = p[k + 1]; } } return h; };
      if (Math.abs(high(flat.edge) - y) < 3.5) continue; tricky++; const r = g.route({ x: x + 2.6, y, z }, { edge: to.edge, t: to.t }, 'cab'); if (r && Math.abs(r.pts[1] - y) > 3.5) wrong.push(`${g.names[e.name]} ${x.toFixed(0)},${z.toFixed(0)}`);
    }
    expect(tricky).toBeGreaterThan(12); expect(wrong).toEqual([]);
  });
  it('lays every marked crossing from kerb to kerb', () => {
    const r = share(map.crossings!.filter((c) => c.kind !== 'informal' && inPlay(c.ax, c.az)), (c) => { const x = (c.ax + c.bx) / 2, z = (c.az + c.bz) / 2, y = map.graph.nodes[map.graph.edges[c.edge].a].y; return [0.15, 0.85].every((f) => DRIVE.has(map.ground(c.ax + (c.bx - c.ax) * f, c.az + (c.bz - c.az) * f, y + 3).surface)) && Math.hypot(c.ax - c.bx, c.az - c.bz) > 2.5 && Number.isFinite(x + z); }, (c) => `${c.kind} ${osgb(c.ax, c.az)}`);
    expect(r.value, r.bad.join('; ')).toBeGreaterThan(0.95);
  });
});

describe('places and routes', () => {
  it('stops at the kerb, facing with the traffic', () => {
    for (const p of map.places) {
      const e = map.graph.edges[p.stop.edge], q = along(e.pts, p.stop.t), left = (p.stop.x - q.x) * Math.cos(p.stop.heading) + (p.stop.z - q.z) * Math.sin(p.stop.heading), dir = Math.abs(wrapAngle(headingOf(q.dx, q.dz) - p.stop.heading)) < Math.PI / 2 ? 1 : -1;
      expect(inPlay(p.stop.x, p.stop.z), p.id).toBe(true);
      expect(dir === 1 ? e.cab : e.cabBack, p.id).toBe(true); expect(DRIVE.has(map.surface(p.stop.x, p.stop.z)), `${p.id} is on ${Surface[map.surface(p.stop.x, p.stop.z)]}`).toBe(true); expect(left, `${p.id} is on the wrong side`).toBeLessThan(e.oneway ? e.width / 2 : 0.6);
    }
  });

  it('includes the Carnival turn at Chepstow Road and Westbourne Grove', () => {
    expect(inPlay(-4663, -1133)).toBe(true);
    const q = map.graph.nearestEdge(-4663, -1133, { maxDist: 3 });
    const e = map.graph.edges[q!.edge];
    expect(map.graph.names[e.name]).toBe('Chepstow Road');
    expect(e.cab || e.cabBack).toBe(true);
  });

  it('uses the station ranks and keeps the whole of Goods Way open to cabs', () => {
    const { edges, names } = map.graph;
    for (const [id, street] of [['rank-kings-cross', "King's Cross Station"], ['rank-euston', 'Euston Station']]) {
      expect(names[edges[map.place(id).stop.edge].name]).toBe(street);
    }
    const goods = edges.filter((e) => names[e.name] === 'Goods Way' && (e.cab || e.cabBack));
    expect(goods.reduce((n, e) => n + e.length, 0)).toBeGreaterThan(300);
    for (const e of goods) for (let k = 0; k < e.pts.length; k += 3) expect(inPlay(e.pts[k], e.pts[k + 2])).toBe(true);
  });

  it('can reach every place from every other', () => {
    // One sweep forwards and one backwards from a single place prove it for all pairs.
    const { lanes, links, edges } = map.graph, ok = (id: number): boolean => { const l = lanes[id], e = edges[l.edge]; return l.dir === 1 ? e.cab : e.cabBack; }, next: number[][] = lanes.map(() => []), back: number[][] = lanes.map(() => []);
    for (const l of links) if (l.cab) { next[l.from].push(l.to); back[l.to].push(l.from); }
    for (const l of lanes) if (l.right >= 0) { next[l.id].push(l.right); next[l.right].push(l.id); back[l.id].push(l.right); back[l.right].push(l.id); }
    const at = map.places.map((p) => { const q = along(edges[p.stop.edge].pts, p.stop.t), dir = Math.abs(wrapAngle(headingOf(q.dx, q.dz) - p.stop.heading)) < Math.PI / 2 ? 1 : -1; return edges[p.stop.edge].lanes.find((l) => lanes[l].dir === dir && ok(l)) ?? -1; });
    map.places.forEach((p, i) => expect(at[i], `${p.id} has no lane a cab may use`).toBeGreaterThanOrEqual(0));
    for (const [way, g] of [['reach', next], ['leave', back]] as const) { const seen = new Uint8Array(lanes.length), todo = [at[0]]; seen[at[0]] = 1; while (todo.length) for (const n of g[todo.pop()!]) if (!seen[n] && ok(n)) { seen[n] = 1; todo.push(n); } map.places.forEach((p, i) => expect(seen[at[i]], `cannot ${way} ${p.id}`).toBe(1)); }
  });

  it('draws routes as unbroken lines on the road', () => {
    const n = map.places.length, step = Math.max(1, Math.floor(n / 90)); let off = 0, all = 0; const bad: string[] = [], steps: string[] = [];
    for (let i = 0; i < n; i += step) {
      const a = map.places[i], b = map.places[(i * 13 + 57) % n]; if (a === b) continue; const r = map.graph.route({ edge: a.stop.edge, t: a.stop.t }, { edge: b.stop.edge, t: b.stop.t }, 'cab', { heading: a.stop.heading });
      if (!r) throw new Error(`no way from ${a.id} to ${b.id}`);
      expect(r.length, `${a.id} to ${b.id}`).toBeLessThan(2500 + 3 * Math.hypot(a.x - b.x, a.z - b.z)); expect(r.streets.length).toBeGreaterThan(0);
      for (let k = 3; k < r.pts.length; k += 3) { const l = Math.hypot(r.pts[k] - r.pts[k - 3], r.pts[k + 2] - r.pts[k - 1]), rise = Math.abs(r.pts[k + 1] - r.pts[k - 2]); if (rise > 0.35 + 0.3 * l) steps.push(`${rise.toFixed(1)} m ${osgb(r.pts[k], r.pts[k + 2])}`); if (k % 15) continue; all++; if (!DRIVE.has(map.ground(r.pts[k], r.pts[k + 2], r.pts[k + 1]).surface)) { off++; if (bad.length < 10) bad.push(osgb(r.pts[k], r.pts[k + 2])); } }
    }
    expect(off / all, bad.join('; ')).toBeLessThan(0.01); expect(steps.length, steps.join('; ')).toBeLessThan(10); // known: the ends of Rosebery Avenue's bridge, London Bridge and Blackfriars Bridge
  });
});
