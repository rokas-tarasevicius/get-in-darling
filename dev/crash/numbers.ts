// Crashes in numbers, in Node: node tools/run.mjs dev/crash/numbers.ts [--only rear-car,queue] [--mph 30] [--trace]
import { wrapAngle } from '../../src/contracts';
import { loadSimMap } from '../../src/map';
import { fileSource } from '../../src/map/node';
import { createPeople } from '../../src/sim/people';
import { createTraffic } from '../../src/sim/traffic';
import { boxGap, inBox } from '../../src/sim/traffic/geom';
import { CAB } from '../../src/sim/vehicle/spec';
import { createSimWorld } from '../../src/sim/world';
import { createCameraRig } from '../../src/view/camera';
import { bench, CASES, speedsOf } from './cases';

const arg = (k: string): string | undefined => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? undefined : process.argv[i + 1] ?? '1'; };
const only = arg('only')?.split(','), mph = arg('mph') ? Number(arg('mph')) : 0, trace = process.argv.includes('--trace'), map = await loadSimMap(fileSource('public/map'));
const DEG = 180 / Math.PI, M = CAB.mass, f = (v: number, n = 2): string => (Number.isFinite(v) ? v.toFixed(n) : '-');
console.log('case'.padEnd(14), 'mph', ' bangs', ' first', '  sum', '| overlap', 'for', '| cab: stops', 'turns', 'pitch', 'roll', 'y off', 'wall', '| other: goes', 'turns', 'spin', 'slides', 'jump', 'y off', 'wall', 'on it', 'off again', '| energy left', '| camera', '| rest');
for (const c of CASES) {
  if (only && !only.includes(c.name)) continue;
  for (const v of speedsOf(c)) {
    if (mph && v !== mph && v !== 0) continue;
    const world = createSimWorld({ map, seed: 5, weather: 'clear', clock: { month: 6, minutes: 12 * 60 }, density: { traffic: 0, people: 0 }, traffic: createTraffic, people: createPeople }), b = bench(world, c, v, 12);
    if (!b) { console.log(c.name.padEnd(14), String(v).padStart(3), 'no place for it'); continue; }
    const rig = createCameraRig(map), look = { x: 0, y: 0, back: false }; world.on('collision', (e) => rig.jolt(e.impulse)); rig.cut(world.cab);
    let shake = 0, cx = 0, cy = 0, cz = 0, dxl = 0, dyl = 0, dzl = 0, wall = 0; const walled = new Map<number, number>();
    const solidAt = (x: number, y: number, z: number, h: number, hl: number, hw: number): number => { let n = 0; for (const s of map.solidsNear(x, z, hl + 1)) if (s.minY < y + 1.2 && s.maxY > y + 0.35 && inBox(s.ring, x, z, h, hl - 0.12, hw - 0.12)) n++; return n; };
    while (!b.done) {
      world.step(b.read()); b.after(); const p = rig.update(world.cab, 1 / 60, look, 16 / 9);
      if (b.t > 0 && b.t < 2) { const dx = p.x - cx, dy = p.y - cy, dz = p.z - cz; shake = Math.max(shake, Math.hypot(dx - dxl, dy - dyl, dz - dzl)); dxl = dx; dyl = dy; dzl = dz; } else { dxl = p.x - cx; dyl = p.y - cy; dzl = p.z - cz; } cx = p.x; cy = p.y; cz = p.z;
      if (solidAt(world.cab.x, world.cab.y, world.cab.z, world.cab.heading, CAB.length / 2, CAB.width / 2)) wall++;
      for (const o of b.cars) if (solidAt(o.x, o.y, o.z, o.heading, o.hl, o.hw)) walled.set(o.id, (walled.get(o.id) ?? 0) + 1);
    }
    const L = b.log, hit = L.find((m) => m.t >= 0), before = [...L].reverse().find((m) => m.t < 0) ?? L[0]; if (!hit) { const g = Math.min(...L.flatMap((m) => m.cars.map((o) => o.gap))); console.log(c.name.padEnd(14), String(v).padStart(3), `never hit. deepest ${f(g)}`); if (trace) show(); continue; }
    const after = L.filter((m) => m.t >= 0), level = before.cab, mass = (id: number): number => b.cars.find((o) => o.id === id)?.body.mass || 95, energy = (m: (typeof L)[number]): number => 0.5 * M * m.cab.v ** 2 + m.cars.reduce((a, o) => a + 0.5 * mass(o.id) * o.v ** 2, 0);
    let overlap = 0, long = 0; for (const m of L) { const g = Math.min(0, ...m.cars.map((o) => o.gap)); overlap = Math.min(overlap, g); if (g < -0.05) long++; }
    // Those that were hit, among themselves.
    let among = 0; for (const m of L) for (let i = 0; i < m.cars.length; i++) for (let k = i + 1; k < m.cars.length; k++) { const p = m.cars[i], q = m.cars[k], a = b.cars[i], o = b.cars[k]; among = Math.min(among, boxGap(p.x, p.z, p.h, a.hl, a.hw, q.x, q.z, q.h, o.hl, o.hw)); }
    const worst = b.cars.map((_, i) => { let turns = 0, spin = 0, jump = 0, off = 0, slide = 0, turn = 0, lit = 0, off2 = 0, first = NaN, gone = false; const a = before.cars[i] ?? L[0].cars[i];
      for (let n = 1; n < L.length; n++) { const p = L[n - 1].cars[i], q = L[n].cars[i]; if (!p || !q) continue; if (q.why === 'GONE') { gone = true; break; } const dh = wrapAngle(q.h - p.h); turn += dh; spin = Math.max(spin, Math.abs(dh) * 60 * DEG); turns = Math.max(turns, Math.abs(turn)); jump = Math.max(jump, Math.hypot(q.x - p.x, q.z - p.z) - Math.max(p.v, q.v) / 60); off = Math.max(off, Math.abs(q.y - q.ground)); off2 = Math.max(off2, Math.abs(q.y - p.y)); if (L[n].t >= 0) { if (q.why === 'hit') slide = L[n].t; if (q.braking && q.v > 1 && q.why !== 'hit') lit++; if (Number.isNaN(first) && L[n].t > 0.5 && q.why !== 'hit' && q.v > 1) first = L[n].t; } }
      const z = after[after.length - 1].cars[i]; return { goes: Math.hypot(z.x - a.x, z.z - a.z), at2: Math.hypot((after[120] ?? after[after.length - 1]).cars[i].x - a.x, (after[120] ?? after[after.length - 1]).cars[i].z - a.z), turns: turns * DEG, spin, jump, off, off2, slide, lit, first, gone }; }), w = worst[0];
    const still = after.find((m) => m.cab.v < 0.3), yaw = Math.max(...after.filter((m) => m.t < 3).map((m) => Math.abs(wrapAngle(m.cab.h - before.cab.h)))) * DEG, e0 = energy(before), e1 = energy(after[Math.min(after.length - 1, 6)]), last = after[after.length - 1];
    console.log(c.name.padEnd(14), String(v).padStart(3), String(b.bangs.length).padStart(5), f((b.bangs[0]?.impulse ?? 0) / M, 1).padStart(6), f(b.bangs.reduce((a, k) => a + k.impulse, 0) / M, 1).padStart(6), '|', f(-overlap).padStart(6), f(long / 60, 1).padStart(4), '|', f(still?.t ?? NaN, 1).padStart(8), f(yaw, 0).padStart(6), f(Math.max(...after.map((m) => Math.abs(m.cab.pitch - level.pitch))) * DEG, 1).padStart(5), f(Math.max(...after.map((m) => Math.abs(m.cab.roll - level.roll))) * DEG, 1).padStart(5), f(Math.max(...after.map((m) => Math.abs(m.cab.y - m.cab.ground)))).padStart(5), String(wall).padStart(4),
      '|', w ? [f(w.at2, 1).padStart(8), f(w.turns, 0).padStart(6), f(w.spin, 0).padStart(5), f(w.slide, 1).padStart(6), f(w.jump).padStart(5), f(w.off).padStart(5), String(walled.get(b.cars[0].id) ?? 0).padStart(4), String(w.lit).padStart(5), f(w.first, 1).padStart(8)].join(' ') : ''.padEnd(58), '|', `${Math.round((100 * e1) / e0)}%`.padStart(6), '|', f(shake).padStart(6), '|', worst.some((k) => k.gone) ? 'VANISHED' : '', b.cars.length > 1 ? `among ${f(among)} goes ${worst.map((k) => f(k.at2, 1)).join('/')}` : '', c.solid ? `cab ends ${f(Math.hypot(last.cab.x - before.cab.x, last.cab.z - before.cab.z), 1)} m on` : '', b.other.map((o) => `${o.what}@${f(o.t, 1)}`).join(' '));
    if (trace) show();
    function show(): void { for (const m of b!.log) if (Math.round(m.t * 60) % (Number(arg("step") ?? 6)) === 0 && m.t < 6) console.log('   ', f(m.t, 1).padStart(4), `cab ${f(m.cab.x,1)},${f(m.cab.z,1)} v ${f(m.cab.v, 1)} h ${f(m.cab.h * DEG, 0)} p ${f(m.cab.pitch * DEG, 1)} r ${f(m.cab.roll * DEG, 1)} y ${f(m.cab.y - m.cab.ground)}`, m.cars.map((o) => `${o.kind} v ${f(o.v, 1)} h ${f(o.h * DEG, 0)} ${o.why} gap ${f(o.gap)} y ${f(o.y - o.ground)}`).join(' | ')); for (let n = 1; n < b!.log.length; n++) for (let i = 0; i < b!.cars.length; i++) { const p = b!.log[n - 1].cars[i], q = b!.log[n].cars[i], d = Math.hypot(q.x - p.x, q.z - p.z) - Math.max(p.v, q.v) / 60; if (d > 0.13) console.log('    jump', f(b!.log[n].t, 2), f(d), p.why, q.why); } console.log('    bangs', b!.bangs.map((k) => `${f(k.t, 2)}:${k.with} ${f(k.impulse / M, 1)}`).join('  ')); }
  }
}
