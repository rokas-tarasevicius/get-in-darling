// Reduce a set of meshes together to one triangle budget, sharing one error so detail goes where the eye needs it.
// node simplify.mjs in.bin out.bin   (see mesh.py for the tiny container)
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier as S } from 'meshoptimizer/simplifier';
await S.ready;
const b = readFileSync(process.argv[2]);
const n = b.readUInt32LE(0), h = JSON.parse(b.subarray(4, 4 + n));
let o = 4 + n;
const take = (T, c) => { const a = new T(b.buffer.slice(b.byteOffset + o, b.byteOffset + o + 4 * c)); o += 4 * c; return a; };
const parts = h.parts.map((p) => ({ ...p, pos: take(Float32Array, 3 * p.verts), nrm: take(Float32Array, 3 * p.verts), idx: take(Uint32Array, p.count) }));
// One pass at a given error, in metres. `keep` makes a part more precious, `drop` less.
const reduce = (e, part) => {
  const w = h.normal ?? .35, flags = ['ErrorAbsolute'];
  if (h.prune) flags.push('Prune', 'Permissive');
  const err = e / (part.keep || 1);
  if (part.fixed || part.idx.length < 60) return part.idx;
  const [ix] = S.simplifyWithAttributes(part.idx, part.pos, 3, part.nrm, 3, [w * h.scale, w * h.scale, w * h.scale], null, 0, err, flags);
  return ix;
};
let lo = 0, hi = h.max ?? .06, best;
const run = (e) => { const r = parts.map((p) => reduce(e, p)); return { r, t: r.reduce((s, x) => s + x.length / 3, 0), e }; };
const full = parts.reduce((s, p) => s + p.idx.length / 3, 0);
if (full <= h.budget) best = { r: parts.map((p) => p.idx), t: full, e: 0 };
else {
  for (let i = 0; i < 16; i++) { const e = i ? Math.sqrt(Math.max(lo, 1e-6) * hi) : hi, q = run(e); if (q.t <= h.budget) { best = q; hi = e; if (q.t > h.budget * .97) break; } else { lo = e; if (!i) { best = q; break; } } }
}
let { r, t, e } = best;
if (t > h.budget) { // too stubborn for clean collapses: finish with the sloppy pass
  const k = h.budget / t;
  r = r.map((ix, i) => { const p = parts[i]; if (p.fixed || ix.length < 36) return ix; const [s] = S.simplifySloppy(ix, p.pos, 3, null, Math.max(3, Math.floor(ix.length * k / 3) * 3), 1); return s.length ? s : ix; });
  t = r.reduce((s, x) => s + x.length / 3, 0);
}
console.log(`${h.name}: ${Math.round(full)} -> ${Math.round(t)} triangles at ${(e * 1000).toFixed(2)} mm`);
const head = Buffer.from(JSON.stringify(r.map((x) => x.length))), len = Buffer.alloc(4); len.writeUInt32LE(head.length);
writeFileSync(process.argv[3], Buffer.concat([len, head, ...r.map((x) => Buffer.from(x.buffer, x.byteOffset, x.byteLength))]));
