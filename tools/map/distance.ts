/**
 * What London is known by from afar, in one small file (`public/map/distance.blt`, read by `src/view/city/distance.ts`): the landmarks as light outlines of their
 * models, and every building of more than 60 m. Run it when a model or a tower changes:   node tools/run.mjs tools/map/distance.ts
 * Run it again after many building cards have landed: it reads them.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import { Color, Mesh, MeshStandardMaterial, Vector3, type BufferAttribute } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { CardFile } from '../../src/contracts/card';
import type { TileData } from '../../src/contracts/tile';
import { parseTile } from '../../src/map/tiles';
import { buildPlain } from '../../src/view/city/build/building';
import { applyCards } from '../../src/view/city/build/card';
import type { DistanceHead } from '../../src/view/city/distance';
import { Geo, type MeshOut } from '../../src/view/city/kit/geo';
import { palette } from '../../src/view/city/landmark-paint';
import { underArches } from '../../src/view/city/setpieces/arches';
import city from '../../src/view/city/sites/city';
import elephant from '../../src/view/city/sites/elephant';
import southwest from '../../src/view/city/sites/southwest';
import stations from '../../src/view/city/sites/stations';
import west from '../../src/view/city/sites/west';
import westminster from '../../src/view/city/sites/westminster';
import { pack, type Row } from './pack';

const TALL = 60, /** Metres an outline may be off, and the most triangles it may have. */ OFF = .8, MOST = 900;
/** The ones worth it: high, or by the river. The Eye has a light twin in its tile already (`build/eye.ts`). */
const FAMOUS = 'the-shard bishopsgate-22 cheesegrater scalpel bt-tower gherkin walkie-talkie highpoint strata one-the-elephant elephant-town-centre-north elephant-town-centre-south centre-point palace-of-westminster st-pauls elizabeth-tower westminster-cathedral royal-courts london-eye senate-house st-pancras westminster-abbey metro-central-heights tower-bridge old-bailey the-monument st-martins royal-albert-hall albert-memorial county-hall trafalgar-square savoy somerset-house'.split(' ');
/** Drawn by `landmarks.ts` (the tower) and by a set piece of the story (`setpieces/bridge.ts`), up to a distance: from here on by us. */
const STORY: Record<string, [number, number, number]> = { 'elizabeth-tower': [955, 271.8, 359.1], 'tower-bridge': [700, 3673, -265] };
const sites = [...city, ...elephant, ...southwest, ...stations, ...west, ...westminster], g: MeshOut[] = [], items: DistanceHead['items'] = []; let count = 0;
const add = (m: MeshOut, item: Omit<DistanceHead['items'][number], 'first' | 'count'>): void => { items.push({ ...item, first: count, count: m.index.length }); count += m.index.length; g.push(m); };
await Promise.all([MeshoptDecoder.ready, MeshoptSimplifier.ready]);

for (const id of FAMOUS) {
  const own = STORY[id], site = own ? { tiles: {} } : sites.find((s) => s.id === id), file = `public/models/landmarks/${id}`; if (!site || !existsSync(`${file}.glb`)) { console.log('no model:', id); continue; }
  const info = JSON.parse(readFileSync(`${file}.json`, 'utf8')) as { e: number; n: number; y: number }, b = readFileSync(`${file}.glb`), { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, '');
  scene.position.set(info.e - 530000, info.y, 180000 - info.n); scene.updateMatrixWorld(true); const top = scene.getObjectByName('lod2')!;
  const at = new Map<string, number>(), pos: number[] = [], stuff: string[] = [], light: number[][] = [], tris: number[] = [], v = new Vector3(), ox = scene.position.x, oz = scene.position.z;
  top.traverse((o) => { if (!(o instanceof Mesh)) return; const p = o.geometry.attributes.position as BufferAttribute, c = o.geometry.attributes.color as BufferAttribute | undefined, ix = o.geometry.index as BufferAttribute | null, name = (o.material as MeshStandardMaterial).name;
    const own = Array.from({ length: p.count }, (_, i) => { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); const k = `${name} ${[v.x, v.y, v.z].map((x) => Math.round(x * 20)).join(' ')}`; let n = at.get(k); if (n === undefined) { at.set(k, n = stuff.length); pos.push(v.x - ox, v.y, v.z - oz); stuff.push(name); light.push([0, 0, 0, 0]); } const l = light[n]!, a = c && c.itemSize > 3 ? c.getW(i) : 1, dim = .09 + .91 * a; if (c) { l[0]! += c.getX(i) * dim; l[1]! += c.getY(i) * dim; l[2]! += c.getZ(i) * dim; } else for (let q = 0; q < 3; q++) l[q]!++; l[3]!++; return n; });
    for (let i = 0; i < (ix?.count ?? p.count); i += 3) { const t = [0, 1, 2].map((q) => own[ix ? ix.getX(i + q) : i + q]!); if (new Set(t).size === 3) tris.push(...t); } });
  const flat = Float32Array.from(pos); let [use] = MeshoptSimplifier.simplify(Uint32Array.from(tris), flat, 3, 0, OFF, ['ErrorAbsolute', 'Prune']); if (use.length > MOST * 3) [use] = MeshoptSimplifier.simplify(Uint32Array.from(tris), flat, 3, MOST * 3, OFF * 3, ['ErrorAbsolute', 'Prune']);
  const out = new Geo(4096), P = (i: number): [number, number, number] => [pos[i * 3]! + ox, pos[i * 3 + 1]!, pos[i * 3 + 2]! + oz], a = new Vector3(), e = new Vector3(), n = new Vector3(), hex = new Color();
  for (let i = 0; i < use.length; i += 3) { const t = [use[i]!, use[i + 1]!, use[i + 2]!], [A, B, C] = t.map(P) as [[number, number, number], [number, number, number], [number, number, number]]; n.copy(a.set(B[0] - A[0], B[1] - A[1], B[2] - A[2])).cross(e.set(C[0] - A[0], C[1] - A[1], C[2] - A[2])); if (n.length() < .02) continue; n.normalize();
    const name = stuff[t[0]!]!, [rgb, , rough = .78, metal = 0] = palette[name] ?? [0xffffff]; hex.setHex(rgb); const sum = t.map((k) => light[k]!), w = sum.reduce((s, l) => s + l[3]!, 0), c = name === 'glass-window' ? [1, 1, 1] : [0, 1, 2].map((q) => sum.reduce((s, l) => s + l[q]!, 0) / w), glass = name === 'glass-curtain';
    out.layer('plain', { tint: [hex.r * c[0]!, hex.g * c[1]!, hex.b * c[2]!], rough, metal: glass ? 0 : metal, dirt: 0 }); if (glass) out.setFacade(96, 124, 196, 60); else if (/^stone|^gilt|clock/.test(name)) out.flood(name === 'clock-face' ? 1 : .5);
    const side = Math.hypot(n.x, n.z) || 1, u = (q: readonly number[]): number => (q[0]! * n.z - q[2]! * n.x) / side; out.tri(...([A, B, C].map((q) => out.v(q[0], q[1], q[2], n.x, n.y, n.z, u(q), q[1]))) as [number, number, number]); }
  add(out.out(), { id, tiles: Object.keys(site.tiles), ...(id === 'london-eye' ? { twin: true } : {}), ...(own ? { beyond: own } : {}) }); console.log(id.padEnd(28), String(tris.length / 3).padStart(6), 'to', String(use.length / 3).padStart(5));
}
const drawn = new Set(sites.flatMap((s) => Object.values(s.tiles).flat())); let towers = 0;
for (const name of readdirSync('public/map/tiles').filter((f) => f.endsWith('.blt'))) {
  const cards = `public/map/cards/${name.replace('.blt', '.json')}`, t = applyCards(underArches(await parseTile(readFileSync(`public/map/tiles/${name}`))) as TileData, existsSync(cards) ? (JSON.parse(readFileSync(cards, 'utf8')) as CardFile) : null);
  const foot = (b: TileData['buildings'][number]): number => t.buildings.reduce((y, q) => (q === b || Math.hypot(q.rings[0]![0]! - b.rings[0]![0]!, q.rings[0]![1]! - b.rings[0]![1]!) < 40 ? Math.min(y, q.base) : y), b.base), high = t.buildings.filter((b) => !drawn.has(b.id) && b.ridge > 45 && b.ridge - foot(b) > TALL); if (!high.length) continue; towers += high.length;
  const { ground, ...m } = buildPlain({ ...t, buildings: high }); let first = m.index.length, low = 1e9; void ground; for (let i = 0; i < m.index.length; i++) if (i >= ground) { first = Math.min(first, i); low = Math.min(low, m.index[i]!); }
  const cut = <T extends { slice(a: number): T }>(a: T, per: number): T => a.slice(low * per), p = cut(m.position, 3); for (let i = 0; i < p.length; i += 3) { p[i]! += t.i * 256; p[i + 2]! += t.j * 256; }
  add({ position: p, normal: cut(m.normal, 4), uv: cut(m.uv, 2), color: cut(m.color, 4), aMat: cut(m.aMat, 4), aExt: cut(m.aExt, 4), aSlot: cut(m.aSlot, 2), index: m.index.slice(first).map((i) => i - low) }, { tiles: [`${t.i}_${t.j}`] });
}
const arrays: Record<string, Row> = {}, parts: Buffer[] = []; let at = 0, base = 0;
const put = (key: string, of: (m: MeshOut) => ArrayLike<number>, stride: number, scale = 0): void => { const { bytes, width } = pack(g.flatMap((m) => Array.from(of(m), (x) => (scale ? Math.round(x / scale) : x))), stride); arrays[key] = [at, bytes.length / width, width, stride, scale]; parts.push(bytes); at += bytes.length; };
put('p', (m) => m.position, 3, .1); put('n', (m) => m.normal, 4); put('u', (m) => m.uv, 2, .25); put('c', (m) => m.color, 4); put('m', (m) => m.aMat, 4); put('e', (m) => m.aExt, 4); put('s', (m) => m.aSlot, 2); put('t', (m) => { const o = base; base += m.position.length / 3; return m.index.map((i) => i + o); }, 3);
const head = Buffer.from(JSON.stringify({ v: 1, items, arrays } satisfies DistanceHead)), size = Buffer.alloc(4); size.writeUInt32LE(head.length); const file = gzipSync(Buffer.concat([Buffer.from('BLT1'), size, head, ...parts]), { level: 9 }); writeFileSync(process.argv[2] ?? 'public/map/distance.blt', file);
console.log(`${towers} towers in ${items.filter((q) => !q.id).length} tiles, ${Math.round(count / 3)} triangles, ${base} corners, ${Math.round(file.length / 1000)} kB`);
