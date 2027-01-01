/** Unpacks gzip at once, without waiting: the browser's own way of doing it only answers later. A good deal slower, so only for a square of the map that somebody cannot go on without. */
const BASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], MORE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const BACK = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], FAR = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13], ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
interface Tree { count: Uint16Array; symbol: Uint16Array }
function tree(lengths: ArrayLike<number>): Tree { const count = new Uint16Array(16), at = new Uint16Array(16), symbol = new Uint16Array(lengths.length); for (let i = 0; i < lengths.length; i++) count[lengths[i]]++; count[0] = 0; for (let i = 1; i < 16; i++) at[i] = at[i - 1] + count[i - 1]; for (let i = 0; i < lengths.length; i++) if (lengths[i]) symbol[at[lengths[i]]++] = i; return { count, symbol }; }
const FIXED: [Tree, Tree] = [tree(Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8))), tree(new Array<number>(30).fill(5))];

export function gunzipNow(b: Uint8Array): Uint8Array {
  if (b[0] !== 0x1f || b[1] !== 0x8b || b[2] !== 8) throw new Error('Not gzip'); const flags = b[3]; let p = 10; if (flags & 4) p += 2 + b[p] + 256 * b[p + 1]; for (const f of [8, 16]) if (flags & f) { while (b[p++]); } if (flags & 2) p += 2;
  // The last four bytes say how long it will be.
  const n = b.length, out = new Uint8Array(new DataView(b.buffer, b.byteOffset).getUint32(n - 4, true)); let o = 0, hold = 0, held = 0;
  const bits = (k: number): number => { while (held < k) { if (p >= n) throw new Error('Cut short'); hold |= b[p++] << held; held += 8; } const v = hold & ((1 << k) - 1); hold >>>= k; held -= k; return v; };
  const next = ({ count, symbol }: Tree): number => { let code = 0, first = 0, at = 0; for (let l = 1; l < 16; l++) { code |= bits(1); const c = count[l]; if (code - c < first) return symbol[at + code - first]; at += c; first = (first + c) << 1; code <<= 1; } throw new Error('Not a code'); };
  for (let last = 0; !last; ) {
    last = bits(1); const kind = bits(2); let [lit, dist] = FIXED;
    if (kind === 0) { hold = held = 0; const l = b[p] + 256 * b[p + 1]; p += 4; if (p + l > n) throw new Error('Cut short'); out.set(b.subarray(p, p + l), o); o += l; p += l; continue; } if (kind === 3) throw new Error('Not a block');
    if (kind === 2) { const a = bits(5) + 257, d = bits(5) + 1, c = bits(4) + 4, l = new Uint8Array(19), all = new Uint8Array(a + d); for (let i = 0; i < c; i++) l[ORDER[i]] = bits(3); const t = tree(l); for (let i = 0; i < a + d; ) { const s = next(t); if (s < 16) { all[i++] = s; continue; } const v = s === 16 ? all[i - 1] : 0; for (let k = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); k--; ) all[i++] = v; } lit = tree(all.subarray(0, a)); dist = tree(all.subarray(a)); }
    for (let s = next(lit); s !== 256; s = next(lit)) { if (s < 256) { out[o++] = s; continue; } const l = BASE[s - 257] + bits(MORE[s - 257]), d = next(dist), from = o - BACK[d] - bits(FAR[d]); for (let i = 0; i < l; i++) out[o + i] = out[from + i]; o += l; }
  }
  if (o !== out.length) throw new Error('Cut short'); return out;
}
