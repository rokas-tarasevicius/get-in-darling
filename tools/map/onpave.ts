/** Finds lanes and turns whose middle runs over pavement. Run with node tools/run.mjs tools/map/onpave.ts, BL_MAP for another folder. */
import { Surface } from '../../src/contracts';
import { loadSimMap } from '../../src/map';
import { along } from '../../src/map/line';
import { fileSource } from '../../src/map/node';
import { insideRing } from '../../src/sim/vehicle/collide';
const map = await loadSimMap(fileSource(process.env.BL_MAP ?? 'public/map')), g = map.graph;
const fence = map.playable.flatMap(({ x, z }) => [x, z]);
const road = new Set([Surface.Road, Surface.BusLane, Surface.CycleLane, Surface.Setts, Surface.Crossing]);
const spots: { m: number; name: string; x: number; z: number; cab: boolean; what: string }[] = []; let total = 0;
const look = (pts: Float32Array, length: number, name: string, cab: boolean, what: string) => {
  let run = 0, mid = 0; total += length;
  for (let s = 0.25; s <= length + 0.5; s += 0.5) {
    const p = along(pts, Math.min(s, length)), bad = s <= length && insideRing(fence, p.x, p.z) && !road.has(map.ground(p.x, p.z, p.y).surface);
    if (bad) { run++; mid = s - run * 0.25; } else if (run) { const q = along(pts, mid); spots.push({ m: run / 2, name, x: q.x, z: q.z, cab, what }); run = 0; }
  }
};
for (const l of g.lanes) { const e = g.edges[l.edge]; look(l.pts, l.length, g.names[e.name] || e.cls, l.dir === 1 ? e.cab : e.cabBack, `lane ${l.edge}`); }
for (const l of g.links) look(l.pts, l.length, 'turn from ' + g.names[g.edges[g.lanes[l.from].edge].name], l.cab, `link ${l.id}`);
spots.sort((a, b) => b.m - a.m);
console.log(`${total | 0} m of lanes, ${spots.reduce((n, s) => n + s.m, 0)} m on pavement in ${spots.length} pieces, ${spots.filter((s) => s.cab).reduce((n, s) => n + s.m, 0)} m open to cabs`);
for (const s of spots.slice(0, +(process.env.N ?? 60))) console.log(s.m.toFixed(1).padStart(6), s.cab ? 'cab' : '   ', `${s.x.toFixed(0)},${s.z.toFixed(0)}`, s.name, s.what);
