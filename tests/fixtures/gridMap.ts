import {
  KERB, Surface, headingOf, wrapAngle,
  type BusRoute, type BusStop, type Crossing, type EdgePos, type GroundHit, type Lane, type LaneLink, type P2, type Place, type PlaceKind, type Profile,
  type RoadClass, type RoadEdge, type RoadGraph, type RoadNode, type Route, type RouteOptions, type SignalGroup, type SimMap, type Solid, type SolidKind,
} from '../../src/contracts';

/**
 * An invented bit of London for tests: about 500 m square, x -262..262, z -262..231 (+z is south).
 *
 *            Quill   Rope    Saffron  Viaduct  Windmill  Umber
 *   x        -235    -145     -55       55       145      235
 *   -220      A--crescent--.---------.---------.---------.     Albion Row          two-way
 *   -140      .-------->---.---->----.--taxi->-.--->-----.     Barley Mow Lane     one-way east, one taxi-only block
 *    -50      .=======.====S=========.=========S=========.     Great Tanner Street 4 lanes, eastbound bus lane, 2 signals
 *     40      .-------.----.------(under)------.---------.     Cutpurse Street     goes under the Viaduct Street bridge
 *    130      .-mews<-.----.----<----.----<----.----<----.     Drovers Lane        one-way west, with a cobbled dead end
 *    220      .-------.----.---------.---------.---------.     Lantern Embankment  the river is south of it
 *
 * Rope Walk is one-way north, Windmill Rise is one-way south over the hill, the rest are two-way.
 */

const XS = [-235, -145, -55, 55, 145, 235], ZS = [-220, -140, -50, 40, 130, 220];
const PAVE = 3, DECK = 5.6, DECK_FROM = 10, DECK_TO = 170, RAMP = 68, PARAPET = 6.4;

interface Street { name: string; cls: RoadClass; width: number; fwd: number; back: number; mph: number; busFwd?: boolean }
const ACROSS: Street[] = [
  { name: 'Albion Row', cls: 'residential', width: 7.4, fwd: 1, back: 1, mph: 20 },
  { name: 'Barley Mow Lane', cls: 'unclassified', width: 5, fwd: 1, back: 0, mph: 20 },
  { name: 'Great Tanner Street', cls: 'primary', width: 13.6, fwd: 2, back: 2, mph: 30, busFwd: true },
  { name: 'Cutpurse Street', cls: 'tertiary', width: 8, fwd: 1, back: 1, mph: 20 },
  { name: 'Drovers Lane', cls: 'unclassified', width: 5, fwd: 0, back: 1, mph: 20 },
  { name: 'Lantern Embankment', cls: 'secondary', width: 10, fwd: 1, back: 1, mph: 30 },
];
const DOWN: Street[] = [
  { name: 'Quill Street', cls: 'residential', width: 7, fwd: 1, back: 1, mph: 20 },
  { name: 'Rope Walk', cls: 'unclassified', width: 5.5, fwd: 0, back: 1, mph: 20 },
  { name: 'Saffron Road', cls: 'secondary', width: 10, fwd: 1, back: 1, mph: 30 },
  { name: 'Viaduct Street', cls: 'secondary', width: 9, fwd: 1, back: 1, mph: 30 },
  { name: 'Windmill Rise', cls: 'residential', width: 6, fwd: 1, back: 0, mph: 20 },
  { name: 'Umber Street', cls: 'tertiary', width: 8, fwd: 1, back: 1, mph: 20 },
];
const MEWS: Street = { name: 'Vinegar Yard', cls: 'living_street', width: 6, fwd: 1, back: 1, mph: 10 };
const RANK: Record<RoadClass, number> = { motorway: 8, trunk: 7, primary: 6, secondary: 5, tertiary: 4, unclassified: 3, residential: 3, living_street: 1, service: 1, pedestrian: 0 };

const smooth = (t: number): number => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * t * (t * (t * 6 - 15) + 10); };
/** Bare ground: a fall towards the river and one 8 m hill under Windmill Rise. */
const terrain = (x: number, z: number): number => 9 - 0.006 * z + 8 * Math.exp(-((x - 145) ** 2 + (z + 165) ** 2) / (2 * 72 * 72));
/** Height of the Viaduct Street deck above the ground, `t` metres along it. */
const deckRise = (t: number): number => DECK * Math.min(smooth((t - DECK_FROM) / RAMP), smooth((DECK_TO - t) / RAMP));

const polyLength = (p: ArrayLike<number>): number => { let l = 0; for (let i = 3; i < p.length; i += 3) l += Math.hypot(p[i] - p[i - 3], p[i + 1] - p[i - 2], p[i + 2] - p[i - 1]); return l; };
/** Point and direction `t` metres (in plan) along x,y,z triples. */
const along = (p: ArrayLike<number>, t: number): { x: number; y: number; z: number; dx: number; dz: number } => {
  let left = Math.max(0, t);
  for (let i = 3; ; i += 3) {
    const dx = p[i] - p[i - 3], dz = p[i + 2] - p[i - 1], l = Math.hypot(dx, dz) || 1e-9;
    if (left <= l || i + 3 >= p.length) { const f = Math.min(1, left / l); return { x: p[i - 3] + dx * f, y: p[i - 2] + (p[i + 1] - p[i - 2]) * f, z: p[i - 1] + dz * f, dx: dx / l, dz: dz / l }; }
    left -= l;
  }
};
const planLength = (p: ArrayLike<number>): number => { let l = 0; for (let i = 3; i < p.length; i += 3) l += Math.hypot(p[i] - p[i - 3], p[i + 2] - p[i - 1]); return l; };

function build(): SimMap {
  const nodes: RoadNode[] = [], edges: RoadEdge[] = [], lanes: Lane[] = [], links: LaneLink[] = [], names = [''], boroughs = ['Westminster', 'Camden'];
  const signals: SignalGroup[] = [
    { id: 0, x: XS[2], z: ZS[2], phases: [{ green: 18, amber: 3, allRed: 2 }, { green: 12, amber: 3, allRed: 2 }], offset: 0 },
    { id: 1, x: XS[4], z: ZS[2], phases: [{ green: 18, amber: 3, allRed: 2 }, { green: 12, amber: 3, allRed: 2 }], offset: 9 },
  ];
  const nameId = (n: string): number => { const i = names.indexOf(n); return i >= 0 ? i : names.push(n) - 1; };
  const addNode = (x: number, z: number, signal = -1): number => { nodes.push({ id: nodes.length, x, y: terrain(x, z), z, edges: [], signal }); return nodes.length - 1; };
  const grid = ZS.map((z, j) => XS.map((x, i) => (i === 3 && j === 3 ? -1 : addNode(x, z, j === 2 && i === 2 ? 0 : j === 2 && i === 4 ? 1 : -1))));

  const addEdge = (a: number, b: number, s: Street, opt: { via?: number[][]; deck?: boolean; taxiOnly?: boolean; humps?: RoadEdge['humps'] } = {}): RoadEdge => {
    // One-way streets that run against the drawing order are stored the other way round, because `oneway` means a to b.
    const flip = s.fwd === 0; if (flip) [a, b] = [b, a];
    const A = nodes[a], B = nodes[b], via = flip ? [...(opt.via ?? [])].reverse() : opt.via ?? [];
    const corner = [[A.x, A.z], ...via, [B.x, B.z]], pts: number[] = [];
    let run = 0;
    for (let i = 0; i < corner.length - 1; i++) {
      const [x0, z0] = corner[i], [x1, z1] = corner[i + 1], l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / 6));
      for (let k = i ? 1 : 0; k <= n; k++) { const f = k / n, x = x0 + (x1 - x0) * f, z = z0 + (z1 - z0) * f; pts.push(x, terrain(x, z) + (opt.deck ? deckRise(run + l * f) : 0), z); }
      run += l;
    }
    const one = s.fwd === 0 || s.back === 0, lanesFwd = flip ? s.back : s.fwd, e: RoadEdge = {
      id: edges.length, a, b, name: nameId(s.name), cls: s.cls, oneway: one, lanesFwd, lanesBack: one ? 0 : s.back, width: s.width, limitMph: s.mph,
      layer: opt.deck ? 1 : 0, bridge: !!opt.deck, tunnel: false, pts: Float32Array.from(pts), length: run,
      cab: true, car: !opt.taxiOnly, cabBack: !one, carBack: !one && !opt.taxiOnly, lanes: [], borough: A.x + B.x < 0 ? 0 : 1, postcode: A.z + B.z < 0 ? 'W1' : 'SE1',
      ...(opt.humps ? { humps: opt.humps } : {}),
    };
    edges.push(e); nodes[a].edges.push(e.id); nodes[b].edges.push(e.id);
    return e;
  };

  // Across. Cutpurse Street has no junction with Viaduct Street: it passes underneath.
  const acrossEdge: RoadEdge[][] = [];
  ZS.forEach((_, j) => {
    acrossEdge[j] = [];
    for (let i = 0; i < 5; i++) {
      if (j === 3 && i === 3) continue;
      const a = grid[j][i], b = grid[j][j === 3 && i === 2 ? 4 : i + 1];
      if (j === 0 && i === 0) { const via: number[][] = []; for (let k = 1; k < 8; k++) via.push([XS[0] + (90 * k) / 8, ZS[0] - 22 * Math.sin((Math.PI * k) / 8)]); acrossEdge[j][i] = addEdge(a, b, ACROSS[j], { via }); continue; }
      if (j === 4 && i === 0) continue; // split below for the mews
      acrossEdge[j][i] = addEdge(a, b, ACROSS[j], { taxiOnly: j === 1 && i === 2, humps: j === 0 && i === 2 ? [{ t: 35, kind: 'hump' }, { t: 75, kind: 'cushion' }] : undefined });
    }
  });
  const mewsTop = addNode(-190, 92), mewsMouth = addNode(-190, ZS[4]);
  addEdge(grid[4][0], mewsMouth, ACROSS[4]); addEdge(mewsMouth, grid[4][1], ACROSS[4]);
  const mews = addEdge(mewsMouth, mewsTop, MEWS);
  // Down.
  let viaduct!: RoadEdge;
  XS.forEach((_, i) => {
    for (let j = 0; j < 5; j++) {
      if (i === 3 && j === 3) continue;
      if (i === 3 && j === 2) { viaduct = addEdge(grid[2][3], grid[4][3], DOWN[i], { deck: true }); continue; }
      addEdge(grid[j][i], grid[j + 1][i], DOWN[i], { humps: i === 5 && j === 3 ? [{ t: 45, kind: 'table' }] : undefined });
    }
  });

  // How far each edge's lanes stop short of its ends, so links have room to turn.
  const dirAt = (e: RoadEdge, n: number): { x: number; z: number } => { const p = e.pts, k = p.length; const v = e.a === n ? [p[3] - p[0], p[5] - p[2]] : [p[k - 6] - p[k - 3], p[k - 4] - p[k - 1]], l = Math.hypot(v[0], v[1]); return { x: v[0] / l, z: v[1] / l }; };
  const trim = (e: RoadEdge, n: number): number => {
    const d = dirAt(e, n); let r = 2;
    for (const id of nodes[n].edges) { if (id === e.id) continue; const o = dirAt(edges[id], n); if (Math.abs(d.x * o.x + d.z * o.z) < 0.8) r = Math.max(r, edges[id].width / 2 + 2.5); }
    return nodes[n].edges.length === 1 ? 4 : r;
  };
  for (const e of edges) {
    const n = e.lanesFwd + e.lanesBack, w = e.width / n, t0 = trim(e, e.a), t1 = trim(e, e.b), len = planLength(e.pts);
    for (const dir of [1, -1] as const) {
      const count = dir === 1 ? e.lanesFwd : e.lanesBack, first = lanes.length;
      for (let index = 0; index < count; index++) {
        const off = -dir * (e.width / 2 - (index + 0.5) * w), out: number[] = [], steps = Math.max(2, Math.round((len - t0 - t1) / 4)); // off > 0 is right of a to b
        for (let k = 0; k <= steps; k++) { const q = along(e.pts, t0 + ((len - t0 - t1) * k) / steps); out.push(q.x - q.dz * off, q.y, q.z + q.dx * off); }
        if (dir === -1) { const r: number[] = []; for (let k = out.length - 3; k >= 0; k -= 3) r.push(out[k], out[k + 1], out[k + 2]); out.splice(0, out.length, ...r); }
        const pts = Float32Array.from(out);
        lanes.push({ id: lanes.length, edge: e.id, dir, index, kind: dir === 1 && index === 0 && e.name === nameId('Great Tanner Street') ? 'bus' : 'all', pts, length: polyLength(pts), links: [], left: index ? first + index - 1 : -1, right: index + 1 < count ? first + index + 1 : -1 });
        e.lanes.push(lanes.length - 1);
      }
    }
  }

  // Links: from every lane that arrives at a node to the lanes that leave it.
  const endDir = (l: Lane): [number, number] => { const p = l.pts, k = p.length, dx = p[k - 3] - p[k - 6], dz = p[k - 1] - p[k - 4], h = Math.hypot(dx, dz); return [dx / h, dz / h]; };
  const startDir = (l: Lane): [number, number] => { const p = l.pts, dx = p[3] - p[0], dz = p[5] - p[2], h = Math.hypot(dx, dz); return [dx / h, dz / h]; };
  const nodeLinks: LaneLink[][] = nodes.map(() => []);
  for (const node of nodes) {
    const arriving = node.edges.flatMap((id) => edges[id].lanes.map((l) => lanes[l])).filter((l) => (l.dir === 1 ? edges[l.edge].b : edges[l.edge].a) === node.id);
    const leaving = node.edges.flatMap((id) => edges[id].lanes.map((l) => lanes[l])).filter((l) => (l.dir === 1 ? edges[l.edge].a : edges[l.edge].b) === node.id);
    for (const f of arriving) {
      const fe = edges[f.edge], fCount = f.dir === 1 ? fe.lanesFwd : fe.lanesBack, [ax, az] = endDir(f), byEdge = new Map<number, Lane[]>();
      for (const t of leaving) byEdge.set(t.edge, [...(byEdge.get(t.edge) ?? []), t]);
      for (const [te, ts] of byEdge) {
        const [bx, bz] = startDir(ts[0]), ang = wrapAngle(headingOf(bx, bz) - headingOf(ax, az)), same = te === f.edge;
        if (same && node.edges.length > 1 && fe.cls !== 'primary') continue; // turning back only at dead ends and on the wide road
        const turn: LaneLink['turn'] = same ? 'uturn' : Math.abs(ang) < 0.7 ? 'straight' : ang < 0 ? 'left' : 'right';
        // Turn left from the kerb lane, right from the centre lane, go straight on in your own lane.
        if (turn === 'left' && f.index !== 0) continue;
        if ((turn === 'right' || turn === 'uturn') && f.index !== fCount - 1) continue;
        const t = turn === 'left' ? ts[0] : turn === 'straight' ? ts[Math.min(f.index, ts.length - 1)] : ts[ts.length - 1];
        const i = f.pts.length - 3, P = [f.pts[i], f.pts[i + 1], f.pts[i + 2]], Q = [t.pts[0], t.pts[1], t.pts[2]], d = Math.hypot(Q[0] - P[0], Q[2] - P[2]);
        const arm = turn === 'uturn' ? Math.max(5, d * 1.4) : turn === 'straight' ? d / 3 : d * 0.4, n = turn === 'straight' ? 4 : 10, out: number[] = [];
        for (let k = 0; k <= n; k++) {
          const u = k / n, v = 1 - u, c0 = v * v * v, c1 = 3 * v * v * u, c2 = 3 * v * u * u, c3 = u * u * u;
          const x = c0 * P[0] + c1 * (P[0] + ax * arm) + c2 * (Q[0] - bx * arm) + c3 * Q[0], z = c0 * P[2] + c1 * (P[2] + az * arm) + c2 * (Q[2] - bz * arm) + c3 * Q[2];
          out.push(x, k === 0 ? P[1] : k === n ? Q[1] : terrain(x, z), z);
        }
        const pts = Float32Array.from(out), fromAcross = Math.abs(ax) > Math.abs(az);
        const cab = f.dir === 1 ? fe.cab : fe.cabBack, tcab = t.dir === 1 ? edges[te].cab : edges[te].cabBack, car = f.dir === 1 ? fe.car : fe.carBack, tcar = t.dir === 1 ? edges[te].car : edges[te].carBack;
        const link: LaneLink = { id: links.length, from: f.id, to: t.id, pts, length: polyLength(pts), turn, signal: node.signal, phases: node.signal < 0 ? [] : [fromAcross ? 0 : 1], yieldTo: [], cab: cab && tcab, car: car && tcar && f.kind !== 'bus' };
        links.push(link); f.links.push(link); nodeLinks[node.id].push(link);
      }
    }
  }
  // Priority: who gives way to whom where two paths meet.
  const meets = (p: LaneLink, q: LaneLink): boolean => {
    if (p.to === q.to) return true;
    const a = p.pts, b = q.pts;
    for (let i = 3; i < a.length; i += 3) for (let k = 3; k < b.length; k += 3) {
      const x1 = a[i - 3], z1 = a[i - 1], dx1 = a[i] - x1, dz1 = a[i + 2] - z1, x2 = b[k - 3], z2 = b[k - 1], dx2 = b[k] - x2, dz2 = b[k + 2] - z2, den = dx1 * dz2 - dz1 * dx2;
      if (Math.abs(den) < 1e-9) continue;
      const s = ((x2 - x1) * dz2 - (z2 - z1) * dx2) / den, t = ((x2 - x1) * dz1 - (z2 - z1) * dx1) / den;
      if (s >= 0 && s <= 1 && t >= 0 && t <= 1) return true;
    }
    return false;
  };
  for (const at of nodeLinks) for (const p of at) for (const q of at) {
    if (p === q || p.from === q.from || !meets(p, q)) continue;
    const pe = edges[lanes[p.from].edge], qe = edges[lanes[q.from].edge], [px, pz] = endDir(lanes[p.from]), [qx, qz] = endDir(lanes[q.from]), oncoming = px * qx + pz * qz < -0.7;
    if (p.signal >= 0 && p.phases[0] !== q.phases[0]) continue;
    const rp = p.turn === 'uturn' ? -1 : RANK[pe.cls], rq = q.turn === 'uturn' ? -1 : RANK[qe.cls];
    if (oncoming ? (p.turn === 'right' || p.turn === 'uturn') && q.turn !== 'right' && q.turn !== 'uturn' : rp < rq || (rp === rq && Math.abs(pz) > Math.abs(px) && Math.abs(qx) > Math.abs(qz))) p.yieldTo.push(q.id);
  }

  // Surfaces: a half-metre raster of what is underfoot at street level, and which edge it belongs to.
  const CELL = 0.5, X0 = -280, Z0 = -280, NX = 1120, NZ = 1120, kind = new Uint8Array(NX * NZ).fill(Surface.Grass), edgeAt = new Int16Array(NX * NZ).fill(-1);
  const paint = (x0: number, z0: number, x1: number, z1: number, fn: (x: number, z: number, i: number) => void): void => {
    for (let k = Math.max(0, Math.floor((z0 - Z0) / CELL)); k < Math.min(NZ, (z1 - Z0) / CELL); k++) for (let i = Math.max(0, Math.floor((x0 - X0) / CELL)); i < Math.min(NX, (x1 - X0) / CELL); i++) fn(X0 + (i + 0.5) * CELL, Z0 + (k + 0.5) * CELL, k * NX + i);
  };
  paint(-280, 230, 280, 280, (_x, _z, i) => { kind[i] = Surface.Water; });
  paint(XS[0] + 3, ZS[2] + 3, XS[1] - 3, ZS[3] - 3, (_x, _z, i) => { kind[i] = Surface.Plaza; });
  /** Visits every cell within `reach` of an edge once, with its distance along the edge and to the side of it (right positive), measured to the nearest piece. */
  const nearD = new Float32Array(NX * NZ).fill(Infinity), nearOff = new Float32Array(NX * NZ), nearT = new Float32Array(NX * NZ);
  const overEdge = (e: RoadEdge, reach: number, fn: (x: number, z: number, i: number, off: number, t: number) => void): void => {
    const cells: number[] = []; let run = 0;
    for (let k = 3; k < e.pts.length; k += 3) {
      const x0 = e.pts[k - 3], z0 = e.pts[k - 1], x1 = e.pts[k], z1 = e.pts[k + 2], l = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l, last = k + 3 >= e.pts.length, first = k === 3, base = run;
      paint(Math.min(x0, x1) - reach, Math.min(z0, z1) - reach, Math.max(x0, x1) + reach, Math.max(z0, z1) + reach, (x, z, i) => {
        const t = (x - x0) * ux + (z - z0) * uz, off = (z - z0) * ux - (x - x0) * uz, over = (t < 0 && !first) || (t > l && !last) ? (t < 0 ? -t : t - l) : 0, d = Math.hypot(off, over);
        if (d > reach || t < -reach || t > l + reach || d >= nearD[i]) return;
        if (nearD[i] === Infinity) cells.push(i); nearD[i] = d; nearOff[i] = over ? Math.sign(off || 1) * d : off; nearT[i] = base + (over ? Math.max(0, Math.min(l, t)) : t);
      });
      run += l;
    }
    for (const i of cells) { nearD[i] = Infinity; fn(X0 + ((i % NX) + 0.5) * CELL, Z0 + (Math.floor(i / NX) + 0.5) * CELL, i, nearOff[i], nearT[i]); }
  };
  const flat = edges.filter((e) => !e.bridge);
  for (const e of flat) overEdge(e, e.width / 2 + PAVE, (_x, _z, i, _o, t) => { if (t >= 0 && t <= e.length && (kind[i] === Surface.Grass || kind[i] === Surface.Plaza)) kind[i] = Surface.Pavement; });
  overEdge(viaduct, viaduct.width / 2 + PAVE, (_x, _z, i, _o, t) => { if (t >= 0 && t <= viaduct.length && kind[i] === Surface.Grass) kind[i] = Surface.Pavement; });
  for (const e of [...edges].sort((p, q) => RANK[p.cls] - RANK[q.cls])) overEdge(e, e.width / 2, (_x, z, i, off, t) => {
    if (e.bridge && Math.abs(z - ZS[3]) < 20) return; // the road under the span keeps its own surface
    if (t < -e.width / 2 || t > e.length + e.width / 2) return;
    if (e === mews && t < ACROSS[4].width / 2) return;
    kind[i] = e === mews ? Surface.Setts : e.name === nameId('Great Tanner Street') && off < -e.width / 4 && t > 0 && t < e.length ? Surface.BusLane : Surface.Road;
    edgeAt[i] = e.id;
  });

  // Crossings: signalled ones on every arm of the two signal junctions, and a zebra on Saffron Road.
  const crossings: Crossing[] = [];
  const addCrossing = (e: RoadEdge, t: number, k: Crossing['kind'], signal: number): void => {
    const q = along(e.pts, t), h = e.width / 2;
    crossings.push({ id: crossings.length, kind: k, edge: e.id, t, ax: q.x + q.dz * h, az: q.z - q.dx * h, bx: q.x - q.dz * h, bz: q.z + q.dx * h, signal, island: e.width > 12 });
    overEdge(e, h, (_x, _z, i, _o, at) => { if (Math.abs(at - t) < 1.5) kind[i] = Surface.Crossing; });
  };
  for (const n of nodes) if (n.signal >= 0) for (const id of n.edges) { const e = edges[id], back = Math.max(...n.edges.filter((o) => Math.abs(dirAt(edges[o], n.id).x * dirAt(e, n.id).x + dirAt(edges[o], n.id).z * dirAt(e, n.id).z) < 0.5).map((o) => edges[o].width / 2)) + 0.9; addCrossing(e, e.a === n.id ? back : e.length - back, 'signal', n.signal); }
  const zebra = edges.find((e) => e.name === nameId('Saffron Road') && nodes[e.a].z === ZS[3])!;
  addCrossing(zebra, 45, 'zebra', -1);

  // Buildings, walls, trees and street furniture.
  const solids: Solid[] = [];
  const solid = (k: SolidKind, ring: number[], minY: number, maxY: number): void => {
    let area = 0; for (let i = 0; i < ring.length; i += 2) { const j = (i + 2) % ring.length; area += ring[i] * ring[j + 1] - ring[j] * ring[i + 1]; }
    if (area > 0) { const r: number[] = []; for (let i = ring.length - 2; i >= 0; i -= 2) r.push(ring[i], ring[i + 1]); ring = r; } // counter-clockwise from above, with z pointing south
    const xs = ring.filter((_, i) => i % 2 === 0), zs = ring.filter((_, i) => i % 2 === 1);
    solids.push({ id: solids.length, kind: k, ring: Float32Array.from(ring), minY, maxY, minX: Math.min(...xs), minZ: Math.min(...zs), maxX: Math.max(...xs), maxZ: Math.max(...zs) });
  };
  const rect = (x0: number, z0: number, x1: number, z1: number): number[] => [x0, z0, x1, z0, x1, z1, x0, z1];
  const building = (ring: number[], height: number): void => { const ys = ring.flatMap((_, i) => (i % 2 ? [] : [terrain(ring[i], ring[i + 1])])); solid('building', ring, Math.min(...ys) - 1, Math.max(...ys) + height); };
  const round = (k: SolidKind, x: number, z: number, r: number, h: number): void => { const p: number[] = []; for (let i = 0; i < 6; i++) p.push(x + r * Math.cos((i * Math.PI) / 3), z + r * Math.sin((i * Math.PI) / 3)); solid(k, p, terrain(x, z) - 0.5, terrain(x, z) + h); };
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
    const x0 = XS[i] + DOWN[i].width / 2 + PAVE, x1 = XS[i + 1] - DOWN[i + 1].width / 2 - PAVE, z0 = ZS[j] + ACROSS[j].width / 2 + PAVE, z1 = ZS[j + 1] - ACROSS[j + 1].width / 2 - PAVE, h = 12 + ((i * 7 + j * 5) % 11);
    if (i === 0 && j === 2) { building(rect(x0 + 24, z0 + 22, x1 - 24, z1 - 24), 18); continue; } // museum in a square
    if (i === 3 && j === 4) { // park with railings, a gate on the north side, and plane trees
      const g = (x0 + x1) / 2;
      for (const r of [rect(x0, z0, g - 2.5, z0 + 0.12), rect(g + 2.5, z0, x1, z0 + 0.12), rect(x0, z1 - 0.12, x1, z1), rect(x0, z0, x0 + 0.12, z1), rect(x1 - 0.12, z0, x1, z1)]) solid('railing', r, terrain(g, z0) - 1, terrain(g, z0) + 1.3);
      for (let k = 0; k < 9; k++) round('tree', x0 + 12 + (k % 3) * 24, z0 + 14 + Math.floor(k / 3) * 23, 0.35, 14);
      continue;
    }
    if (i === 0 && j === 3) { building([x0, z0, x1, z0, x1, z1, -183.5, z1, -183.5, 88.5, -196.5, 88.5, -196.5, z1, x0, z1], h); continue; } // wrapped round the mews
    if (i === 1 && j === 1) { building([x0, z0, x1, z0, x1, z0 + 30, x0 + 34, z0 + 30, x0 + 34, z1, x0, z1], h); building(rect(x0 + 40, z0 + 36, x1, z1), h + 4); continue; } // an L, a yard behind it
    if ((i + j) % 3 === 0) { building(rect(x0, z0, x1, z1), h); continue; }
    const cut = x0 + (x1 - x0) * (0.35 + 0.05 * ((i * 3 + j) % 7)), gap = 2.6 + 0.2 * (j % 3); // an alley just wide enough for a cab
    building([x0 + 2, z0, cut, z0, cut, z1, x0, z1, x0, z0 + 2], h); building(rect(cut + gap, z0, x1, z1), h + 3);
  }
  building(rect(-262, -262, XS[0] - 3.5 - PAVE, 229), 15); building(rect(-240, -262, 250, -252), 14); building(rect(-138, -252, 180, ZS[0] - 3.7 - PAVE), 16);
  solid('wall', rect(-262, 229.4, 262, 229.8), 6, terrain(0, 229) + 1.1);
  for (let x = XS[0] + 20; x < XS[5]; x += 26) for (const s of [-1, 1]) if (XS.every((v) => Math.abs(v - x) > 9)) round('post', x, ZS[2] + s * (ACROSS[2].width / 2 + 0.5), 0.1, 7);
  for (const [i, j] of [[1, 1], [2, 3], [4, 4], [5, 1]]) for (let k = 0; k < 3; k++) round('bollard', XS[i] + DOWN[i].width / 2 + 0.5, ZS[j] + ACROSS[j].width / 2 + 0.6 + k * 1.4, 0.09, 1);
  // Bridge parapets: solid down to the ground on the ramps, open under the span.
  for (let t = 0; t < viaduct.length - 1; t += 6) {
    const z0 = viaduct.pts[2] + t, y = Math.min(terrain(55, z0), terrain(55, z0 + 6)), lo = Math.min(deckRise(t), deckRise(t + 6)), hi = Math.max(deckRise(t), deckRise(t + 6)); if (hi < 0.35) continue;
    const open = Math.abs(z0 + 3 - ZS[3]) < 9;
    for (const s of [-1, 1]) solid('wall', rect(XS[3] + s * PARAPET - 0.15, z0, XS[3] + s * PARAPET + 0.15, z0 + 6), open ? y + lo - 0.8 : y - 1, y + hi + 1.1);
  }
  for (const [a, b] of [[ZS[3] - 6.3, ZS[3] - 6], [ZS[3] + 6, ZS[3] + 6.3]]) solid('wall', rect(XS[3] - PARAPET, a, XS[3] + PARAPET, b), terrain(XS[3], a) - 1, terrain(XS[3], a) + deckRise(a - viaduct.pts[2]) - 0.7); // the ends of the ramps, seen from the road below
  const BIN = 16, bins = new Map<number, Solid[]>(), binKey = (i: number, k: number): number => (i + 512) * 1024 + k + 512, BIG = solids.filter((s) => s.maxX - s.minX > 60 || s.maxZ - s.minZ > 60), bigSet = new Set(BIG);
  for (const s of solids) if (!bigSet.has(s)) for (let i = Math.floor(s.minX / BIN); i <= Math.floor(s.maxX / BIN); i++) for (let k = Math.floor(s.minZ / BIN); k <= Math.floor(s.maxZ / BIN); k++) { const key = binKey(i, k), b = bins.get(key); if (b) b.push(s); else bins.set(key, [s]); }
  const touches = (s: Solid, x: number, z: number, r: number): boolean => { const dx = x < s.minX ? s.minX - x : x > s.maxX ? x - s.maxX : 0, dz = z < s.minZ ? s.minZ - z : z > s.maxZ ? z - s.maxZ : 0; return dx * dx + dz * dz <= r * r; };

  // Ground.
  const slope = 0.1;
  const deckAt = (x: number, z: number): number => { const t = z - viaduct.pts[2]; return Math.abs(x - XS[3]) <= PARAPET && t >= 0 && t <= viaduct.length ? terrain(x, z) + deckRise(t) : -Infinity; };
  const ground = (x: number, z: number, hintY: number, out: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: Surface.None, edge: -1 }): GroundHit => {
    const base = terrain(x, z), deck = deckAt(x, z), onDeck = deck > -Infinity && (deck - base < 1.4 || Math.abs(hintY - deck) < Math.abs(hintY - base));
    const h = onDeck ? deckAt : terrain, i = Math.floor((x - X0) / CELL), k = Math.floor((z - Z0) / CELL), inside = i >= 0 && k >= 0 && i < NX && k < NZ;
    let s: Surface = inside ? kind[k * NX + i] : Surface.None, e = inside ? edgeAt[k * NX + i] : -1;
    if (onDeck && deck - base >= 1.4) { s = Math.abs(x - XS[3]) <= viaduct.width / 2 ? Surface.Road : Surface.Pavement; e = s === Surface.Road ? viaduct.id : -1; }
    const hy = onDeck ? deck : base, a = h(x + slope, z), b = h(x - slope, z), c = h(x, z + slope), d = h(x, z - slope);
    const gx = a > -Infinity && b > -Infinity ? (a - b) / (2 * slope) : 0, gz = c > -Infinity && d > -Infinity ? (c - d) / (2 * slope) : 0, n = 1 / Math.hypot(gx, 1, gz);
    out.y = hy + (s === Surface.Pavement || s === Surface.Plaza || s === Surface.Grass ? KERB : 0) - (s === Surface.Water ? 2.5 : 0);
    out.nx = -gx * n; out.ny = n; out.nz = -gz * n; out.surface = s; out.edge = e;
    return out;
  };

  // Nearest edge and routes.
  const nearestEdge: RoadGraph['nearestEdge'] = (x, z, opts = {}) => {
    const max = opts.maxDist ?? Infinity; let best: ReturnType<RoadGraph['nearestEdge']> = null, bestCost = Infinity;
    for (const e of edges) {
      if (opts.profile && !(opts.profile === 'cab' ? e.cab || e.cabBack : e.car || e.carBack)) continue;
      let run = 0;
      for (let k = 3; k < e.pts.length; k += 3) {
        const x0 = e.pts[k - 3], z0 = e.pts[k - 1], dx = e.pts[k] - x0, dz = e.pts[k + 2] - z0, l = Math.hypot(dx, dz), t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (l * l)));
        const px = x0 + dx * t, pz = z0 + dz * t, dist = Math.hypot(x - px, z - pz), y = e.pts[k - 2] + (e.pts[k + 1] - e.pts[k - 2]) * t;
        const cost = dist + (opts.hintY === undefined ? 0 : Math.max(0, Math.abs(opts.hintY - y) - 1.5) * 10);
        if (dist <= max && cost < bestCost) { bestCost = cost; best = { edge: e.id, t: run + t * l, dist, side: (z - z0) * dx - (x - x0) * dz > 0 ? 'right' : 'left' }; }
        run += l;
      }
    }
    return best;
  };
  const allowed = (e: RoadEdge, dir: 1 | -1, p: Profile): boolean => (p === 'cab' ? (dir === 1 ? e.cab : e.cabBack) : dir === 1 ? e.car : e.carBack);
  const lanesOf = edges.map((e) => ({ 1: e.lanes.map((l) => lanes[l]).filter((l) => l.dir === 1), [-1]: e.lanes.map((l) => lanes[l]).filter((l) => l.dir === -1) }) as Record<1 | -1, Lane[]>);
  const route = (from: P2 | EdgePos, to: P2 | EdgePos, profile: Profile, opts: RouteOptions = {}): Route | null => {
    const snap = (p: P2 | EdgePos): EdgePos | null => ('edge' in p ? p : nearestEdge(p.x, p.z, { profile }));
    const A = snap(from), B = snap(to); if (!A || !B) return null;
    const cost = (e: RoadEdge, m: number): number => (m / (e.limitMph * 0.44704 * 0.8)) * (opts.edgeCost?.(e.id) ?? 1), key = (e: number, dir: 1 | -1): number => e * 2 + (dir === 1 ? 0 : 1);
    interface Step { edge: number; dir: 1 | -1; cost: number; prev: Step | null; link: LaneLink | null }
    const open: Step[] = [], best = new Map<number, number>(); let done: Step | null = null, doneCost = Infinity;
    const push = (s: Step): void => { const k = key(s.edge, s.dir); if (s.cost < (best.get(k) ?? Infinity)) { best.set(k, s.cost); open.push(s); } };
    for (const dir of [1, -1] as const) {
      const e = edges[A.edge]; if (!allowed(e, dir, profile) || opts.avoid?.has(e.id)) continue;
      const q = along(e.pts, A.t), away = opts.heading === undefined ? 0 : Math.abs(wrapAngle(headingOf(q.dx * dir, q.dz * dir) - opts.heading)) > 2 ? 25 : 0;
      if (A.edge === B.edge && (B.t - A.t) * dir >= 0) { const c = away + cost(e, Math.abs(B.t - A.t)); if (c < doneCost) { doneCost = c; done = { edge: e.id, dir, cost: c, prev: null, link: null }; } }
      push({ edge: e.id, dir, cost: away + cost(e, dir === 1 ? e.length - A.t : A.t), prev: null, link: null });
    }
    while (open.length) {
      let m = 0; for (let i = 1; i < open.length; i++) if (open[i].cost < open[m].cost) m = i;
      const s = open.splice(m, 1)[0]; if (s.cost > (best.get(key(s.edge, s.dir)) ?? Infinity) || s.cost >= doneCost) continue;
      for (const l of lanesOf[s.edge][s.dir]) for (const k of l.links) {
        const t = lanes[k.to], e = edges[t.edge]; if (!(profile === 'cab' ? k.cab : k.car) || !allowed(e, t.dir, profile) || opts.avoid?.has(e.id)) continue;
        const c = s.cost + (k.turn === 'uturn' ? 12 : k.turn === 'right' ? 4 : k.turn === 'left' ? 2 : 0.5) + (k.signal >= 0 ? 9 : 0);
        if (t.edge === B.edge) { const f = c + cost(e, t.dir === 1 ? B.t : e.length - B.t); if (f < doneCost) { doneCost = f; done = { edge: e.id, dir: t.dir, cost: f, prev: s, link: k }; } }
        push({ edge: e.id, dir: t.dir, cost: c + cost(e, e.length), prev: s, link: k });
      }
    }
    if (!done) return null;
    const path: Step[] = []; for (let s: Step | null = done; s; s = s.prev) path.unshift(s);
    const pts: number[] = [], streets: Route['streets'] = [], turns: Route['turns'] = []; let run = 0;
    const add = (x: number, y: number, z: number): void => { const n = pts.length; if (n) { const d = Math.hypot(x - pts[n - 3], z - pts[n - 1]); if (d < 0.05) return; run += d; } pts.push(x, y, z); };
    path.forEach((s, i) => {
      const e = edges[s.edge], own = lanesOf[s.edge][s.dir].filter((l) => profile === 'cab' || l.kind === 'all'), next = path[i + 1]?.link, inLane = s.link ? lanes[s.link.to] : next ? lanes[next.from] : own[0], outLane = next ? lanes[next.from] : i ? own[0] : inLane;
      if (s.link) { turns.push({ at: run, turn: s.link.turn, onto: names[e.name] }); for (let k = 0; k < s.link.pts.length; k += 3) add(s.link.pts[k], s.link.pts[k + 1], s.link.pts[k + 2]); }
      const name = names[e.name]; if (streets[streets.length - 1]?.name !== name) { if (streets.length) streets[streets.length - 1].to = run; streets.push({ name, from: run, to: run }); }
      const la = planLength(inLane.pts), lb = planLength(outLane.pts), q0 = along(e.pts, 0), lead = s.dir === 1 ? Math.hypot(inLane.pts[0] - q0.x, 0, inLane.pts[2] - q0.z) : 0;
      const scale = la / Math.max(1, e.length - 2 * Math.min(lead, 12)), at = (t: number): number => { // metres from node a, to metres along the lane
        const p = along(e.pts, t); let bestAt = 0, bestD = Infinity; const guess = (s.dir === 1 ? t : e.length - t) * scale;
        for (let u = Math.max(0, guess - 20); u <= Math.min(la, guess + 20); u += 0.5) { const r = along(inLane.pts, u), d = (r.x - p.x) ** 2 + (r.z - p.z) ** 2; if (d < bestD) { bestD = d; bestAt = u; } }
        return bestAt;
      };
      const from = i === 0 ? at(A.t) : 0, to = i === path.length - 1 ? Math.max(from, at(B.t)) : la, n = Math.max(1, Math.round((to - from) / 4));
      for (let k = 0; k <= n; k++) { const u = from + ((to - from) * k) / n, f = smooth((u / la - 0.15) / 0.7), p = along(inLane.pts, u), q = along(outLane.pts, (u / la) * lb); add(p.x + (q.x - p.x) * f, p.y + (q.y - p.y) * f, p.z + (q.z - p.z) * f); }
    });
    if (streets.length) streets[streets.length - 1].to = run;
    if (pts.length < 6) { const q = along(edges[B.edge].pts, B.t); pts.push(pts[0] + q.dx * 0.1 * done.dir, pts[1], pts[2] + q.dz * 0.1 * done.dir); }
    return { profile, steps: path.map((s) => ({ edge: s.edge, dir: s.dir })), pts: Float32Array.from(pts), length: run, seconds: doneCost, streets, turns };
  };

  // Places, with a kerb-side stop each.
  const places: Place[] = [];
  const place = (id: string, name: string, k: PlaceKind, street: string, node: number, t: number, dir: 1 | -1, back = 9): void => {
    const on = edges.filter((q) => names[q.name] === street), e = on.find((q) => q.a === node) ?? on.find((q) => q.b === node)!, q = along(e.pts, t), dx = q.dx * dir, dz = q.dz * dir, off = e.width / 2 - 1.25, x = q.x + dz * off, z = q.z - dx * off; // left of travel
    places.push({ id, name, kind: k, x: q.x + dz * back, z: q.z - dx * back, area: boroughs[e.borough], stop: { x, y: ground(x, z, q.y).y, z, heading: headingOf(dx, dz), edge: e.id, t }, real: false });
  };
  place('hut', 'The Shelter', 'shelter', 'Lantern Embankment', grid[5][2], 40, 1);
  place('station', 'Tanner Cross', 'station', 'Great Tanner Street', grid[2][3], 50, 1, 12);
  place('pub', 'The Wrong Arms', 'pub', 'Cutpurse Street', grid[3][1], 45, -1);
  place('theatre', 'The Alhambra Palace', 'theatre', 'Saffron Road', grid[0][2], 40, 1);
  place('hotel', 'The Grand Albion', 'hotel', 'Albion Row', grid[0][4], 45, 1);
  place('hospital', "St Anselm's", 'hospital', 'Umber Street', grid[4][5], 50, 1);
  place('museum', 'Museum of Lost Property', 'museum', 'Quill Street', grid[2][0], 45, -1);
  place('garage', 'The Arch', 'garage', 'Vinegar Yard', mewsTop, 25, 1, 5);
  place('park', 'Drovers Fields', 'park', 'Lantern Embankment', grid[5][4], 45, -1, 14);
  place('bridge', 'The Viaduct', 'bridge', 'Viaduct Street', grid[2][3], 90, 1, 5);
  place('hill', 'Windmill Rise', 'street', 'Windmill Rise', grid[0][4], 50, 1);
  place('rank', 'Tanner Cross rank', 'rank', 'Great Tanner Street', grid[2][3], 60, -1, 9);

  const tanner = [0, 1, 2, 3, 4].map((i) => acrossEdge[2][i]), stopAt = (e: RoadEdge, dir: 1 | -1, t: number, name: string): BusStop => { const q = along(e.pts, t), h = e.width / 2 + 0.8; return { id: 0, name, x: q.x + q.dz * dir * h, z: q.z - q.dx * dir * h, edge: e.id, dir, t }; };
  const busStops = [stopAt(tanner[1], 1, 55, 'Rope Walk'), stopAt(tanner[3], 1, 35, 'Tanner Cross'), stopAt(tanner[3], -1, 60, 'Tanner Cross'), stopAt(tanner[1], -1, 35, 'Rope Walk')].map((s, id) => ({ ...s, id }));
  const busRoutes: BusRoute[] = [
    { ref: '321', to: 'Umber Street', night: true, steps: tanner.map((e) => ({ edge: e.id, dir: 1 as const })), stops: [0, 1] },
    { ref: '321', to: 'Quill Street', night: true, steps: [...tanner].reverse().map((e) => ({ edge: e.id, dir: -1 as const })), stops: [2, 3] },
  ];

  return {
    bounds: { minX: -262, maxX: 262, minZ: -262, maxZ: 262 },
    playable: [{ x: -250, z: -258 }, { x: 250, z: -258 }, { x: 250, z: 231 }, { x: -250, z: 231 }],
    graph: { nodes, edges, lanes, links, signals, names, boroughs, nearestEdge, route },
    places, place: (id) => { const p = places.find((q) => q.id === id); if (!p) throw new Error(`No place called ${id}`); return p; },
    terrain, surface: (x, z) => { const i = Math.floor((x - X0) / CELL), k = Math.floor((z - Z0) / CELL); return i >= 0 && k >= 0 && i < NX && k < NZ ? kind[k * NX + i] : Surface.None; },
    ground,
    solidsNear: (x, z, r) => {
      const out: Solid[] = []; for (const s of BIG) if (touches(s, x, z, r)) out.push(s);
      const i0 = Math.floor((x - r) / BIN), i1 = Math.floor((x + r) / BIN), k0 = Math.floor((z - r) / BIN), k1 = Math.floor((z + r) / BIN);
      for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) { const b = bins.get(binKey(i, k)); if (b) for (const s of b) if (touches(s, x, z, r) && !(i > i0 && s.minX < i * BIN) && !(k > k0 && s.minZ < k * BIN)) out.push(s); }
      return out;
    },
    speedCameras: [{ x: XS[3] + 30, z: ZS[2] - 8, heading: headingOf(-1, 0), limitMph: 30 }],
    crossings, busStops, busRoutes,
  };
}

let shared: SimMap | undefined;
/** The test map. Built once and shared: treat it as read-only. */
export const gridMap = (): SimMap => (shared ??= build());
