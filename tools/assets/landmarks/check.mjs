// Does a landmark keep to docs/LANDMARKS.md?   node tools/assets/landmarks/check.mjs <id> | all
// Looks at the published files only: names, levels, budgets, frame and scale, ground contact, floating parts, faces turned
// inside out, faces fighting for the same place, metre UVs, vertex colours, how well the levels match, and the 1 m laser data.
// Positions are printed in the kit's frame: x east, y north, z up, metres from the origin.
// A check that is wrong for a good reason can be excused in the JSON note: "[exempt laser: scaffolded when it was flown]".
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { read, soup } from './glb.mjs';
import { HERE, outDir, python } from './make.mjs';

const MATERIALS = new Set(`stone-portland stone-bath stone-dark stone-granite brick-stock brick-red brick-glazed terracotta stucco concrete concrete-board marble slate tile-red lead
copper-green gilt iron-black iron-painted steel aluminium glass-window glass-curtain glass-shop timber paint clock-face screen asphalt paving grass gold-mosaic`.split(/\s+/));
const COURSED = /^(stone|brick|terracotta|slate|tile|concrete-board)/, TINTED = /^(paint|iron-painted|screen)$/;
const BUDGET = [150000, 20000, 3000], LEVELS = ['lod0', 'lod1', 'lod2'], AIR = [0.008, 0.03, 0.1], KEYS = ['id', 'name', 'e', 'n', 'y', 'radius', 'replaces', 'lights', 'moving', 'note'];
const at = (x, y, z) => `x ${x.toFixed(1)}, y ${(-z).toFixed(1)}, z ${y.toFixed(1)}`, pct = (v) => `${(v * 100).toFixed(v < 0.0995 ? 1 : 0)}%`;

// ---------------------------------------------------------------- drawing triangles into a grid

/** Looks along `dir` with parallel rays. Per cell: nearest triangle, its distance, and whether a second face lies within `air`
    metres of it: at the distance a level is used from, the depth buffer cannot tell them apart. `keep(px, py, y)` drops hits,
    `cell` is the grid step in metres. */
function look(S, dir, cell, box, keep, air = 0.004) {
  const [dx, dy, dz] = dir, flat = Math.hypot(dx, dz), r = flat > 1e-6 ? [-dz / flat, 0, dx / flat] : [1, 0, 0], u = [r[1] * dz - r[2] * dy, r[2] * dx - r[0] * dz, r[0] * dy - r[1] * dx];
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < 8; i++) { const p = [box[i & 1 ? 3 : 0], box[i & 2 ? 4 : 1], box[i & 4 ? 5 : 2]], a = p[0] * r[0] + p[1] * r[1] + p[2] * r[2], b = p[0] * u[0] + p[1] * u[1] + p[2] * u[2]; x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
  const w = Math.ceil((x1 - x0) / cell) + 2, h = Math.ceil((y1 - y0) / cell) + 2; x0 -= cell; y0 -= cell;
  const near = new Float32Array(w * h).fill(Infinity), id = new Int32Array(w * h).fill(-1), twin = new Int32Array(w * h).fill(-1), { P } = S;
  for (let t = 0; t < S.count; t++) {
    const o = t * 9, q = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let k = 0; k < 3; k++) { const x = P[o + k * 3], y = P[o + k * 3 + 1], z = P[o + k * 3 + 2]; q[k * 3] = (x * r[0] + y * r[1] + z * r[2] - x0) / cell; q[k * 3 + 1] = (x * u[0] + y * u[1] + z * u[2] - y0) / cell; q[k * 3 + 2] = x * dx + y * dy + z * dz; }
    const area = (q[3] - q[0]) * (q[7] - q[1]) - (q[4] - q[1]) * (q[6] - q[0]); if (Math.abs(area) < 1e-9) continue;
    const s = Math.sign(area), i0 = Math.max(0, Math.ceil(Math.min(q[0], q[3], q[6]) - 0.5)), i1 = Math.min(w - 1, Math.floor(Math.max(q[0], q[3], q[6]) - 0.5)), j0 = Math.max(0, Math.ceil(Math.min(q[1], q[4], q[7]) - 0.5)), j1 = Math.min(h - 1, Math.floor(Math.max(q[1], q[4], q[7]) - 0.5));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = i + 0.5, py = j + 0.5, a = ((q[3] - px) * (q[7] - py) - (q[4] - py) * (q[6] - px)) * s, b = ((q[6] - px) * (q[1] - py) - (q[7] - py) * (q[0] - px)) * s, c = Math.abs(area) - a - b;
      if (a < 0 || b <= 0 || c <= 0) continue;
      const d = (q[2] * a + q[5] * b + q[8] * c) / Math.abs(area), n = j * w + i;
      if (keep && !keep(px * cell + x0, py * cell + y0, d, r, u, dir)) continue;
      const front = s > 0 ? 1 : 0;    // the projected winding is anticlockwise when the face looks at us
      const was = id[n], alike = was >= 0 && (was & 1) === front && Math.abs(d - near[n]) <= air && was >> 1 !== t && level(S, t, was >> 1);
      if (d < near[n] - 0.003 || (d < near[n] + 0.003 && front > (was & 1))) { near[n] = d; id[n] = t * 2 + front; twin[n] = alike ? was >> 1 : -1; } else if (alike) twin[n] = t;
    }
  }
  return { w, h, near, id, twin, point: (n) => { const a = ((n % w) + 0.5) * cell + x0, b = (Math.floor(n / w) + 0.5) * cell + y0, d = near[n]; return [a * r[0] + b * u[0] + d * dx, a * r[1] + b * u[1] + d * dy, a * r[2] + b * u[2] + d * dz]; } };
}
/** Do two triangles lie in the same plane, near enough? */
function level(S, a, b) {
  const n = [a, b].map((t) => { const o = t * 9, P = S.P, x = [0, 1, 2].map((i) => P[o + 3 + i] - P[o + i]), y = [0, 1, 2].map((i) => P[o + 6 + i] - P[o + i]), c = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(...c) || 1; return c.map((v) => v / l); });
  return n[0][0] * n[1][0] + n[0][1] * n[1][1] + n[0][2] * n[1][2] > 0.995;
}
const bounds = (S) => { const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; for (let i = 0; i < S.P.length; i++) { const a = i % 3; if (S.P[i] < b[a]) b[a] = S.P[i]; if (S.P[i] > b[a + 3]) b[a + 3] = S.P[i]; } return b; };
const ray = (bearing, up) => { const b = (bearing * Math.PI) / 180, e = (up * Math.PI) / 180; return [Math.sin(b) * Math.cos(e), Math.sin(e), -Math.cos(b) * Math.cos(e)]; };
/** Groups cells into the places worth telling someone about. */
function places(list, size = 3) {
  const m = new Map(); for (const [p, what] of list) { const k = `${Math.round(p[0] / size)},${Math.round(p[1] / size)},${Math.round(p[2] / size)},${what}`, e = m.get(k) ?? { n: 0, p, what }; e.n++; m.set(k, e); }
  return [...m.values()].sort((a, b) => b.n - a.n).slice(0, 4).map((e) => `${e.what} at ${at(...e.p)}`).join('; ');
}

// ---------------------------------------------------------------- the checks

async function check(id) {
  const out = [], say = (state, name, text) => out.push({ state, name, text }), test = (ok, name, text, soft) => { say(ok ? 'ok' : soft ? 'warn' : 'FAIL', name, text); return ok; };
  const OUT = outDir(id), glb = join(OUT, `${id}.glb`), js = join(OUT, `${id}.json`), missing = [glb, js, join(HERE, `${id}.py`)].filter((f) => !existsSync(f));
  if (missing.length) { say('FAIL', 'files', `missing ${missing.map((f) => f.split('/').slice(-1)).join(', ')}`); return out; }
  let info, model; try { info = JSON.parse(readFileSync(js, 'utf8')); model = await read(glb); } catch (e) { say('FAIL', 'files', String(e).slice(0, 200)); return out; }
  const excused = Object.fromEntries([...(info.note ?? '').matchAll(/\[exempt (\w+): ([^\]]+)\]/g)].map((m) => [m[1], m[2]]));
  const judge = (ok, name, text, soft) => (ok || !excused[name] ? test(ok, name, text, soft) : say('warn', name, `${text} (excused: ${excused[name]})`));

  // Names and shape of the two files.
  const bad = [];
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) || info.id !== id) bad.push(`id must be ${id}`);
  const keys = Object.keys(info), extra = keys.filter((k) => !KEYS.includes(k)), gone = KEYS.filter((k) => !keys.includes(k)); if (extra.length || gone.length) bad.push(`JSON keys: ${extra.map((k) => `+${k}`)} ${gone.map((k) => `-${k}`)}`);
  if (!(info.e > 524000 && info.e < 535000 && info.n > 176000 && info.n < 184000)) bad.push(`e, n ${info.e}, ${info.n} are not in Zone 1`);
  if (!(info.y > -8 && info.y < 60)) bad.push(`ground height ${info.y}`);
  for (const [i, l] of (info.lights ?? []).entries()) if (![l.x, l.y, l.z, l.kelvin, l.power].every(Number.isFinite) || Math.abs(Math.hypot(...(l.dir ?? [9])) - 1) > 0.02 || l.kelvin < 1500 || l.kelvin > 12000 || l.power <= 0 || l.power > 200000 || !/^#[0-9a-f]{6}$/i.test(l.colour)) bad.push(`light ${i}`);
  const top = model.nodes.filter((n) => !n.parent).map((n) => n.name), moving = new Set((info.moving ?? []).map((m) => m.node));
  if (top.join() !== LEVELS.join()) bad.push(`top nodes are ${top.join(', ') || 'none'}, not lod0, lod1, lod2`);
  for (const n of model.nodes) { if (!n.parent && n.moved) bad.push(`${n.name} has a transform`); if (n.parent && !moving.has(n.name)) bad.push(`${n.name} is not in the JSON's moving list`); if (n.scaled) bad.push(`${n.name} is scaled`); if (/[\s.:/[\]]/.test(n.name)) bad.push(`three.js will rename ${n.name}`); }
  for (const m of info.moving ?? []) if (!model.nodes.some((n) => n.name === m.node)) bad.push(`moving part ${m.node} is not in the model`); else if (!m.kind) bad.push(`moving part ${m.node} has no kind`);
  const prims = model.nodes.flatMap((n) => n.prims.map((p) => ({ ...p, node: n.name }))), names = new Set(prims.map((p) => p.material));
  for (const m of names) if (!MATERIALS.has(m)) bad.push(`material "${m}" is not in the spec`);
  if (model.json.images?.length || model.json.textures?.length) bad.push('has textures');
  for (const p of prims) { if (!p.normal || !p.uv || !p.color || p.color.length !== (p.position.length / 3) * 4) bad.push(`${p.node} ${p.material} lacks normals, UVs or RGBA colours`); if (p.extra.length || p.mode !== 4) bad.push(`${p.node} ${p.material} has ${p.extra.join() || 'something other than triangles'}`); if (![p.position, p.normal, p.uv].every((a) => a?.every(Number.isFinite))) bad.push(`${p.node} ${p.material} has broken numbers`); }
  test(!bad.length, 'names', bad.length ? bad.slice(0, 8).join('; ') : `${names.size} materials, ${info.lights.length} lights, ${moving.size} moving parts`); if (bad.some((b) => /top nodes|lacks|broken/.test(b))) return out;

  const packed = (model.json.extensionsUsed ?? []).some((x) => /^(KHR|EXT)_meshopt_compression$/.test(x)), L = LEVELS.map((n) => soup(model, n)), B = L.map(bounds), [S] = L, box = B[0], size = [box[3] - box[0], box[4], box[5] - box[2]];
  test(packed && model.bytes < 3 * 1024 * 1024, 'file', `${(model.bytes / 1024).toFixed(0)} KB${packed ? '' : ', not meshopt compressed'}`);
  test(L.every((s, i) => s.count > 0 && s.count <= BUDGET[i]) && L[1].count < L[0].count && L[2].count < L[1].count, 'triangles', L.map((s, i) => `${s.count}${s.count > BUDGET[i] ? ` (over ${BUDGET[i]})` : ''}`).join(' / '));

  // Laser patch: also tells us how the ground lies.
  let ref = null;
  try {
    const base = execFileSync(python(), [join(HERE, 'reference.py'), 'patch', info.e, info.n, String(Math.ceil(info.radius + 25))], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(), m = JSON.parse(readFileSync(`${base}.json`, 'utf8')), f = readFileSync(`${base}.f32`), a = new Float32Array(new Uint8Array(f).buffer), n = m.w * m.h;
    ref = { ...m, top: a.subarray(0, n), last: a.subarray(n, 2 * n), bare: a.subarray(2 * n), cell: (x, z) => { const c = Math.floor(x + m.e - m.e0), r = m.h - 1 - Math.floor(m.n - z - m.n0); return c >= 0 && r >= 0 && c < m.w && r < m.h ? r * m.w + c : -1; } };
  } catch { say('warn', 'laser', 'no laser data on this machine: ground taken as flat, height and footprint not compared'); }
  const ground = (x, z) => { const i = ref ? ref.cell(x, z) : -1; return i < 0 ? 0 : ref.bare[i] - info.y; };

  const reach = Math.max(...[0, 1, 2, 3].map((i) => Math.hypot(box[i & 1 ? 3 : 0], box[i & 2 ? 5 : 2])));
  test(size[1] > 0.8 && size[1] < 330 && size[0] < 700 && size[2] < 700 && info.radius >= reach * 0.6 && info.radius <= reach * 1.1 && Math.abs((box[0] + box[3]) / 2) < reach && Math.abs((box[2] + box[5]) / 2) < reach, 'size', `${size[0].toFixed(1)} m east-west, ${size[2].toFixed(1)} m north-south, ${size[1].toFixed(1)} m high, radius ${info.radius}`);

  // Samples over every surface, a point every 15 cm or so: ground contact and floating parts.
  const v = Math.max(0.2, Math.max(size[0], size[2]) / 900), cells = new Map(), parent = new Int32Array(S.count).map((_, i) => i), low = new Float32Array(S.count).fill(Infinity), feet = new Map(), floor = new Map(), bars = S.names.map((n) => n.startsWith('iron'));    // gates and railings may just stand there
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; }, key = (x, y, z) => (Math.round(x / v) + 4096) * 67108864 + (Math.round(y / v) + 512) * 8192 + Math.round(z / v) + 4096;
  for (let t = 0; t < S.count; t++) {
    const o = t * 9, P = S.P, e1 = [P[o + 3] - P[o], P[o + 4] - P[o + 1], P[o + 5] - P[o + 2]], e2 = [P[o + 6] - P[o], P[o + 7] - P[o + 1], P[o + 8] - P[o + 2]], n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], A = Math.hypot(...n), ny = A ? n[1] / A : 0;
    const k = Math.max(1, Math.ceil(Math.max(Math.hypot(...e1), Math.hypot(...e2), Math.hypot(e1[0] - e2[0], e1[1] - e2[1], e1[2] - e2[2])) / (v * 0.75)));
    for (let i = 0; i <= k; i++) for (let j = 0; j <= k - i; j++) {
      const x = P[o] + (e1[0] * i + e2[0] * j) / k, y = P[o + 1] + (e1[1] * i + e2[1] * j) / k, z = P[o + 2] + (e1[2] * i + e2[2] * j) / k, c = key(x, y, z), was = cells.get(c);
      if (was === undefined) cells.set(c, t); else { const a = find(t), b = find(was); if (a !== b) parent[a] = b; }
      if (y < 6) { const g = ground(x, z), f = `${Math.round(x * 2)},${Math.round(z * 2)}`, up = y - g; if (up < 1.3 && Math.abs(ny) < 0.5 && !bars[S.M[t]]) { const q = feet.get(f); if (!q) feet.set(f, { lo: up, hi: up, x, z }); else { q.lo = Math.min(q.lo, up); q.hi = Math.max(q.hi, up); } } if (ny > 0.7) { const q = floor.get(f) ?? []; if (!q.some((w) => Math.abs(w - up) < 0.1)) q.push(up); floor.set(f, q); } }
      low[t] = Math.min(low[t], y - (y < 6 ? ground(x, z) : 0));
    }
  }
  const step = [67108864, 8192, 1]; for (const [c, t] of cells) for (let q = 1; q < 27; q++) { const m = c + (Math.floor(q / 9) - 1) * step[0] + ((Math.floor(q / 3) % 3) - 1) * step[1] + ((q % 3) - 1), s = cells.get(m); if (s !== undefined) { const a = find(t), b = find(s); if (a !== b) parent[a] = b; } }
  const groups = new Map(); for (let t = 0; t < S.count; t++) { const g = find(t), e = groups.get(g) ?? { n: 0, low: Infinity, t }; e.n++; e.low = Math.min(e.low, low[t]); groups.set(g, e); }
  const loose = [...groups.values()].filter((g) => g.low > 0.25), adrift = loose.reduce((s, g) => s + g.n, 0);
  judge(!loose.length, 'floating', loose.length ? `${loose.length} parts, ${adrift} triangles, touch neither the ground nor the building: ${loose.sort((a, b) => b.n - a.n).slice(0, 4).map((g) => `${S.names[S.M[g.t]]} at ${at(S.P[g.t * 9], S.P[g.t * 9 + 1], S.P[g.t * 9 + 2])}`).join('; ')}` : 'everything hangs together');
  let short = [], feetSeen = 0; const neighbours = (m, x, z) => { const a = []; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const q = m.get(`${Math.round(x * 2) + i},${Math.round(z * 2) + j}`); if (q) a.push(q); } return a; };
  for (const f of feet.values()) { if (f.hi < 0.2) continue; feetSeen++; if (Math.min(...neighbours(feet, f.x, f.z).map((q) => q.lo)) > -1.2 && !neighbours(floor, f.x, f.z).flat().some((u) => Math.abs(u - f.lo) < 0.25)) short.push([[f.x, ground(f.x, f.z) + f.lo, f.z], f.lo > 0.05 ? 'wall stops above the ground' : 'wall is not 1.5 m deep']); }
  judge(feetSeen > 0 && short.length <= feetSeen * 0.04, 'ground', feetSeen ? short.length > feetSeen * 0.04 ? `${pct(short.length / feetSeen)} of the foot of the walls: ${places(short)}` : `walls run below the ground (lowest ${(box[1]).toFixed(1)} m)` : `nothing within 1.3 m of the ground; the lowest point is ${box[1].toFixed(1)} m`);

  // Inside-out and doubled faces, seen from all round, from above, and from the pavement looking up.
  const span = Math.max(size[0], size[1], size[2]), plan = look(S, [0, -1, 0], span / 700, box);
  const planAt = new Set(); for (let n = 0; n < plan.id.length; n++) if (plan.id[n] >= 0) { const p = plan.point(n); planAt.add(`${Math.round(p[0] * 2)},${Math.round(p[2] * 2)}`); }
  for (const [i, limit] of [[0, 0.004], [1, 0.006], [2, 0.02]]) {
    const inside = [], double = []; let seen = 0; const s = L[i], cell = span / (i ? 500 : 800);
    for (const [bearing, up] of [...[20, 65, 110, 155, 200, 245, 290, 335].map((b) => [b, -8]), ...[45, 135, 225, 315].map((b) => [b, -45]), [0, -90], ...[0, 45, 90, 135, 180, 225, 270, 315].map((b) => [b + 9, 32])]) {
      const d = ray(bearing, up), V = look(s, d, cell, B[i], up > 0 ? (a, b, dist, r, u) => a * r[1] + b * u[1] + dist * d[1] > 0.4 : (a, b, dist, r, u) => a * r[1] + b * u[1] + dist * d[1] > -0.2, AIR[i]);
      for (let n = 0; n < V.id.length; n++) {
        if (V.id[n] < 0) continue; const p = V.point(n);
        if (up > 0) { const k = (p[1] - 0.4) / d[1]; if (planAt.has(`${Math.round((p[0] - d[0] * k) * 2)},${Math.round((p[2] - d[2] * k) * 2)}`)) continue; }    // that eye would stand inside the building
        seen++; const t = V.id[n] >> 1; if (!(V.id[n] & 1)) inside.push([p, s.names[s.M[t]]]);
        else if (V.twin[n] >= 0 && (s.M[t] !== s.M[V.twin[n]] || Math.abs(s.C[t * 12 + 3] - s.C[V.twin[n] * 12 + 3]) > 0.12)) double.push([p, `${s.names[s.M[t]]} on ${s.names[s.M[V.twin[n]]]}`]);
      }
    }
    if (!i || inside.length > seen * limit) judge(inside.length <= seen * limit, 'normals', inside.length > seen * limit ? `${LEVELS[i]}: ${pct(inside.length / seen)} of what you see is the back of a face or a hole: ${places(inside)}` : `${pct(inside.length / seen)} back faces in view`);
    if (!i || double.length > seen * 0.0015) judge(double.length <= seen * 0.0015, 'flicker', double.length > seen * 0.0015 ? `${LEVELS[i]}: ${pct(double.length / seen)} of what you see is two faces less than ${AIR[i] * 100} cm apart, which will shimmer: ${places(double)}` : 'no faces in the same place');
  }

  // Lighting normals against the real face, UVs in metres, level courses, vertex colours.
  let all = 0, off = 0, stretched = 0, mirrored = 0, walls = 0, tilted = 0; const offAt = [], uvAt = [], tiltAt = [], tones = new Set(), stray = new Set(); let soot = 0;
  for (let t = 0; t < S.count; t++) {
    const { P, N, U, C } = S, o = t * 9, q = t * 6, e1 = [P[o + 3] - P[o], P[o + 4] - P[o + 1], P[o + 5] - P[o + 2]], e2 = [P[o + 6] - P[o], P[o + 7] - P[o + 1], P[o + 8] - P[o + 2]], n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], A = Math.hypot(...n) / 2, m = S.names[S.M[t]], p = [P[o], P[o + 1], P[o + 2]];
    for (let k = 0; k < 3; k++) { const c = t * 12 + k * 4; if (m === 'glass-window') { tones.add(C[c].toFixed(2)); if (C[c + 1] < 0.99 || C[c + 2] < 0.99) stray.add(m); } else if (/^(glass|clock-face)/.test(m) && Math.min(C[c], C[c + 1], C[c + 2]) < 0.99) stray.add(m); soot += C[c + 3] * A / 3; }
    if (A < 1e-7) continue; all += A;
    const f = n.map((c) => c / (2 * A)); let turned = 1; for (let k = 0; k < 3; k++) turned = Math.min(turned, N[o + k * 3] * f[0] + N[o + k * 3 + 1] * f[1] + N[o + k * 3 + 2] * f[2]);
    if (turned < 0.2) { off += A; offAt.push([p, m]); }
    const a = U[q + 2] - U[q], b = U[q + 3] - U[q + 1], c = U[q + 4] - U[q], d = U[q + 5] - U[q + 1], det = a * d - b * c;
    if (Math.abs(det) < 1e-10) { stretched += A; uvAt.push([p, m]); continue; }
    const du = e1.map((v, i) => (v * d - e2[i] * b) / det), dv = e1.map((v, i) => (e2[i] * a - v * c) / det), uu = du[0] ** 2 + du[1] ** 2 + du[2] ** 2, vv = dv[0] ** 2 + dv[1] ** 2 + dv[2] ** 2, uvd = du[0] * dv[0] + du[1] * dv[1] + du[2] * dv[2], mid = (uu + vv) / 2, dif = Math.sqrt(((uu - vv) / 2) ** 2 + uvd ** 2), hi = Math.sqrt(mid + dif), lo = Math.sqrt(Math.max(0, mid - dif));
    if (lo < 0.68 || hi > 1.5) { stretched += A; uvAt.push([p, m]); }
    if (det < 0) mirrored += A;
    const thin = (2 * A) / Math.max(Math.hypot(...e1), Math.hypot(...e2), Math.hypot(e1[0] - e2[0], e1[1] - e2[1], e1[2] - e2[2]));
    if (COURSED.test(m) && Math.abs(f[1]) < 0.75 && thin > 0.2) {    // narrow mouldings may run their courses along themselves
      walls += A; if (Math.abs(du[1]) / Math.sqrt(uu) > 0.3) { tilted += A; tiltAt.push([p, m]); } }
  }
  judge(off <= all * 0.01, 'shading', off > all * 0.01 ? `${pct(off / all)} of the surface is lit as if it faced elsewhere: ${places(offAt)}` : 'vertex normals agree with the faces');
  judge(stretched <= all * 0.04 && mirrored <= all * 0.04 && tilted <= walls * 0.05, 'uv', [stretched > all * 0.04 && `${pct(stretched / all)} is not in metres: ${places(uvAt)}`, mirrored > all * 0.04 && `${pct(mirrored / all)} is mirrored`, tilted > walls * 0.05 && `${pct(tilted / walls)} of the masonry has tilted courses: ${places(tiltAt)}`].filter(Boolean).join('; ') || `metres, ${pct(stretched / all)} stretched, courses level`);
  const panes = S.names.includes('glass-window'); test(!stray.size && (!panes || tones.size > 4 || S.count < 200), 'colours', stray.size ? `${[...stray].join(', ')} must be white` : panes && tones.size <= 4 ? 'windows share too few random numbers' : `mean soot ${(soot / all).toFixed(2)}${panes ? `, ${tones.size} different windows` : ''}`);

  // Levels: same outline, same mix of materials, same brightness.
  const worst = [1, 1, 1], mix = [0, 1, 2].map(() => new Map()), total = [0, 0, 0], light = [0, 0, 0];
  for (const [b, up] of [[30, -6], [120, -6], [75, -6], [165, -6], [210, -40], [0, -90]]) {
    const V = L.map((s) => look(s, ray(b, up), span / 360, box, (a, c, dist, r, u, d) => a * r[1] + c * u[1] + dist * d[1] > 0.3));
    for (const i of [1, 2]) { let both = 0, any = 0; for (let n = 0; n < V[0].id.length; n++) { const p = V[0].id[n] >= 0, q = V[i].id[n] >= 0; both += p && q; any += p || q; } worst[i] = Math.min(worst[i], both / Math.max(1, any)); }
    V.forEach((w, i) => { for (const n of w.id) if (n >= 0) { const t = n >> 1, m = L[i].names[L[i].M[t]], C = L[i].C; mix[i].set(m, (mix[i].get(m) ?? 0) + 1); total[i]++; light[i] += (C[t * 12 + 3] + C[t * 12 + 7] + C[t * 12 + 11]) / 3; } });
  }
  test(worst[1] > 0.95 && worst[2] > 0.88 && Math.abs(B[1][4] - box[4]) < size[1] * 0.02 && Math.abs(B[2][4] - box[4]) < size[1] * 0.03, 'levels', `outline of lod1 matches ${pct(worst[1])}, lod2 ${pct(worst[2])}; heights ${B.map((b) => b[4].toFixed(1)).join(' / ')}`);
  const shift = [1, 2].map((i) => { let d = 0, big = ['', 0]; for (const m of new Set([...mix[0].keys(), ...mix[i].keys()])) { const x = (mix[i].get(m) ?? 0) / total[i] - (mix[0].get(m) ?? 0) / total[0]; d += Math.abs(x) / 2; if (Math.abs(x) > Math.abs(big[1])) big = [m, x]; } return [d, big]; });
  const shade = [1, 2].map((i) => light[i] / total[i] / (light[0] / total[0]) - 1);
  test(shift[0][0] < 0.12 && shift[1][0] < 0.2 && Math.abs(shade[0]) < 0.08 && Math.abs(shade[1]) < 0.12, 'tone', shift.map(([d, [m, x]], i) => `lod${i + 1} shows ${pct(d)} other materials${d > 0.03 ? ` (${m} ${x > 0 ? '+' : ''}${(x * 100).toFixed(0)}%)` : ''} and is ${pct(Math.abs(shade[i]))} ${shade[i] < 0 ? 'darker' : 'lighter'}`).join(', '), true);

  if (ref) laser(info, ref, S, box, judge);
  const lost = info.lights.map((l) => {    // floodlights somebody could really have put there
    if (Math.hypot(l.x, l.z) > info.radius + 60 || l.y > size[1] + 5) return `one at ${at(l.x, l.y, l.z)} is far from the building`; if (!ref || l.y > box[4] * 0.4) return '';
    const c = ref.cell(l.x, l.z); if (c < 0 || info.replaces.some((r) => inside(l.x + info.e, info.n - l.z, r))) return ''; const house = ref.outlines.some((o) => o.tags.building && o.rings.some((r) => inside(l.x, -l.z, r))), up = (house ? ref.last : ref.bare)[c] - info.y;
    return l.y < up - 0.3 ? `one at ${at(l.x, l.y, l.z)} is ${house ? 'inside a neighbour' : 'below the ground'}, which is ${up.toFixed(1)} m high there` : '';
  }).filter(Boolean); test(!lost.length, 'lights', lost.length ? `${lost.slice(0, 4).join('; ')}` : `${info.lights.length} floodlights, all in the open`, true);
  return out;
}

const inside = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
/** Heights and footprint against the 1 m survey. */
function laser(info, ref, S, box, judge) {
  const { w, h } = ref, high = new Float32Array(w * h).fill(-Infinity), fine = 0.25, V = look(S, [0, -1, 0], fine, box), size = w * h;
  for (let n = 0; n < V.id.length; n++) if (V.id[n] >= 0) { const p = V.point(n), c = ref.cell(p[0], p[2]); if (c >= 0) high[c] = Math.max(high[c], p[1]); }
  const own = new Uint8Array(size), scan = new Float32Array(size), E = (i) => ref.e0 + (i % w) + 0.5, N = (i) => ref.n0 + h - Math.floor(i / w) - 0.5; let area = 0;
  for (let i = 0; i < size; i++) { scan[i] = ref.top[i] - info.y; if (info.replaces.some((r) => inside(E(i), N(i), r))) { own[i] = 1; area++; } }
  if (!area) return judge(false, 'footprint', 'no outline in `replaces`, or it is somewhere else: the generated building will stand in the same place', true);
  // Footprint: what the model covers above head height against the outline it replaces.
  let both = 0, any = 0; const solid = (i) => high[i] > 2.5; for (let i = 0; i < size; i++) { both += own[i] && solid(i); any += own[i] || solid(i); }
  judge(both / any > 0.6, 'footprint', `covers ${pct(both / area)} of the outline it replaces, ${any - area} m² outside it`);
  // Heights, away from the edge where a 1 m cell sees half a wall.
  const core = []; for (let i = w; i < size - w; i++) if (own[i] && own[i - 1] && own[i + 1] && own[i - w] && own[i + w] && Number.isFinite(scan[i])) core.push(i);
  if (core.length < 6) return judge(true, 'laser', ref.gaps?.some((f) => f.startsWith('dsm')) ? 'the survey has a gap here: run make.mjs lidar' : 'too small for the 1 m survey to say much', true);
  const sorted = (a) => Float32Array.from(a).sort(), q = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))], mine = sorted(core.map((i) => (high[i] > -1e9 ? high[i] : 0))), real = sorted(core.map((i) => scan[i])), err = sorted(core.map((i) => Math.abs((high[i] > -1e9 ? high[i] : 0) - scan[i])));
  const tallest = [mine.at(-1), real.at(-1)], tol = Math.max(1.5, real.at(-1) * 0.05), fits = q(err, 0.5) <= Math.max(1.5, q(real, 0.5) * 0.06) && Math.abs(q(mine, 0.9) - q(real, 0.9)) <= tol * 1.3 && box[4] >= real.at(-1) - tol && box[4] <= real.at(-1) * 1.12 + 5;
  judge(fits, 'laser', `heights middle / 90% / top: model ${q(mine, 0.5).toFixed(1)} / ${q(mine, 0.9).toFixed(1)} / ${tallest[0].toFixed(1)}, laser ${q(real, 0.5).toFixed(1)} / ${q(real, 0.9).toFixed(1)} / ${tallest[1].toFixed(1)}; typical difference ${q(err, 0.5).toFixed(1)} m`);
  // Turned, mirrored or shifted: does another placing fit the survey much better?
  const miss = (f) => { let s = 0, n = 0; for (const i of core) { const x = E(i) - info.e, y = N(i) - info.n, [a, b] = f(x, y), c = ref.cell(a, -b), v = c >= 0 && high[c] > -1e9 ? high[c] : 0; s += Math.min(12, Math.abs(v - scan[i])); n++; } return s / n; };
  const here = miss((x, y) => [x, y]), ways = { 'turned 90 degrees': (x, y) => [y, -x], 'turned 180 degrees': (x, y) => [-x, -y], 'turned 270 degrees': (x, y) => [-y, x], 'mirrored east-west': (x, y) => [-x, y], 'mirrored north-south': (x, y) => [x, -y] };
  const [name, best] = Object.entries(ways).map(([k, f]) => [k, miss(f)]).sort((a, b) => a[1] - b[1])[0]; let slide = [here, 0, 0]; for (let dx = -5; dx <= 5; dx++) for (let dy = -5; dy <= 5; dy++) { const m = miss((x, y) => [x - dx, y - dy]); if (m < slide[0]) slide = [m, dx, dy]; }
  if (here > 1.5 && best < here * 0.6) judge(false, 'laser', `it looks ${name}: the survey differs by ${best.toFixed(1)} m that way, ${here.toFixed(1)} m as it stands`);
  else if (Math.hypot(slide[1], slide[2]) >= 2 && slide[0] < here * 0.7) judge(false, 'laser', `it fits the survey better ${slide[1]} m further east and ${slide[2]} m further north (${slide[0].toFixed(1)} m off instead of ${here.toFixed(1)} m)`, true);
}

const args = process.argv.slice(2), ids = args[0] === 'all' ? readdirSync(outDir()).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)) : args; let failed = 0;
if (!ids.length) { console.log('node tools/assets/landmarks/check.mjs <id> | all'); process.exit(1); }
for (const id of ids) {
  const t = Date.now(), out = await check(id), f = out.filter((o) => o.state === 'FAIL').length, quiet = ids.length > 1; failed += f;
  if (!quiet) for (const o of out) console.log(`${o.state.padEnd(4)} ${o.name.padEnd(10)} ${o.text}`); else for (const o of out) if (o.state === 'FAIL') console.log(`  ${o.name}: ${o.text}`);
  console.log(`${id}: ${f ? `${f} to fix` : 'passes'} (${((Date.now() - t) / 1000).toFixed(1)} s)`);
}
process.exit(failed ? 1 : 0);
