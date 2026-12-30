// Draws the walking network. Run: npx rolldown tests/people/lookNet.ts -p node -o /tmp/bl-people/net.mjs && node /tmp/bl-people/net.mjs out.png x z width height scale [folder of the real map]
import type { SimMap } from '../../src/contracts';
import { loadSimMap } from '../../src/map';
import { fileSource } from '../../src/map/node';
import { Net } from '../../src/sim/traffic/net';
import { Feet } from '../../src/sim/people/feet';
import { Pave } from '../../src/sim/people/pave';
import { spot } from '../../src/sim/people/way';
import { gridMap } from '../fixtures/gridMap';
import { Picture } from './picture';

export const drawNet = (map: SimMap, file: string, x: number, z: number, w: number, h: number, scale: number): void => {
  const net = new Net(map), feet = new Feet(map), pave = new Pave(map, net, feet), t0 = performance.now();
  pave.fill(x + w / 2, z + h / 2, 170); const ms = performance.now() - t0;
  const p = new Picture(x, z, w, h, scale).ground(map), a = spot();
  for (const y of pave.ways) {
    const c = y.kind === 'side' ? 0x2aa6ff : y.kind === 'corner' ? 0xffa62a : 0xff4fd8;
    for (let s = y.s0; ; s = Math.min(y.s1, s + 1)) { const q = y.at(s, 0, a), x0 = q.x, z0 = q.z, r = y.at(s, q.w, a); p.line(x0, z0, r.x, r.z, c, 0.55); p.disc(x0, z0, 0.08, c); if (s >= y.s1) break; }
    for (let i = 0; i < y.things.length; i += 4) { const [s0, s1, v0, v1] = y.things.slice(i, i + 4), k = [[s0, v0], [s0, v1], [s1, v1], [s1, v0]].map(([s, v]) => { const q = y.at(s, v, a); return [q.x, q.z]; }); k.forEach((q, n) => p.line(q[0], q[1], k[(n + 1) % 4][0], k[(n + 1) % 4][1], 0xff0000)); }
    for (const s of y.doors) { const q = y.at(s, 0, a), r = y.at(s, q.w, a); p.disc(r.x, r.z, 0.25, 0x00ff66); }
    for (const [i, e] of y.ends.entries()) if (!e && y.kind !== 'over') { const q = y.at(y.end(i as 0 | 1), 0, a), r = y.at(y.end(i as 0 | 1), q.w / 2, a); p.disc(r.x, r.z, 0.4, 0xff0000); }
    for (const e of y.exits) { const q = y.at(e.s, 0, a); p.disc(q.x, q.z, 0.2, 0xffff00); }
  }
  for (const o of pave.overs) for (const l of o.spots) for (let i = 0; i < l.length; i += 2) p.disc(l[i], l[i + 1], 0.1, 0xffffff);
  p.save(file);
  const n = (k: string): number => pave.ways.filter((y) => y.kind === k).length;
  console.log(`${file}: ${ms.toFixed(1)} ms, ${n('side')} sides, ${n('corner')} corners, ${n('over')} crossings, ${pave.ways.filter((y) => y.kind === 'side').reduce((s, y) => s + y.s1 - y.s0, 0).toFixed(0)} m of pavement, ${pave.ways.reduce((s, y) => s + (y.kind === 'over' ? 0 : +!y.ends[0] + +!y.ends[1]), 0)} dead ends`);
};

const [file = '/tmp/bl-people/net.png', x = '-260', z = '-260', w = '130', h = '130', scale = '8', real] = process.argv.slice(2);
drawNet(real ? await loadSimMap(fileSource(real)) : gridMap(), file, +x, +z, +w, +h, +scale);
