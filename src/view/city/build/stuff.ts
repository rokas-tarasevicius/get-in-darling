import type { MeshOut } from '../kit/geo';
import { K, LAYER, LAYERS } from '../kit/mats';

/**
 * What lies where: for every cube of 4 m, which of the shared pictures (materials, interiors, the printed sheet) are to be seen in it, and in which part of it. The workers
 * write the lists, the picture library asks how far away everything is and fetches no picture sharper than the screen can show (`core/textures.ts`). Pure data.
 */
const CUBE = 4;
/** Numbers of the things there are pictures of: the layers of `LAYERS`, then the printed sheet, then the rooms of `rooms.json`. */
export const PRINT = LAYERS.length, ROOM = PRINT + 1, /** Room for interiors in their stack. */ ROOMS = 40, THINGS = ROOM + ROOMS;
/** Metres beyond which nobody asks: 128 pixels are enough there for everything. */ export const REACH = 60;
/** A row is two numbers: the cube and the thing, a byte each for x, y, z and what; and the box round it within the cube, six times five bits: from x, y, z, to x, y, z. */
const STEP = 2, FINE = 31, /** Metres between two looks at a large triangle, and what may lie beyond the last of them. */ LOOK = 1, SLACK = .4, /** Metres above the foot of a house from which a coarse look is enough: nobody gets close. */ HIGH = 9;

/** The ground's shader dresses some materials in the picture of another one. */
const UNDER: Record<number, number> = { [LAYER.paving]: LAYER['stone-smooth'], [LAYER.yorkstone]: LAYER['stone-smooth'], [LAYER['granite-plaza']]: LAYER.granite, [K.PAINT]: LAYER.asphalt, [K.PRINT]: LAYER.asphalt };
/** What a surface shows: one or two of the things above, -1 for none. */
function shown(kind: number, room: number, ground: boolean): [number, number] {
  if (ground && UNDER[kind] !== undefined) return [UNDER[kind]!, kind === K.PRINT ? PRINT : -1]; if (kind < LAYERS.length) return [kind, -1];
  if (kind === K.ROOM) return [ROOM + room, -1]; if (kind === K.SHOP) return [ROOM + room, LAYER['metal-shutter']]; return [kind === K.PRINT ? PRINT : -1, -1];
}

/** Everything in some meshes of a tile, as rows. Metres within the tile, height as it is. */
export function stuffOf(meshes: readonly MeshOut[], ground = false): Uint32Array<ArrayBuffer> {
  const rows = new Map<number, number>(); let out = new Uint32Array(512 * STEP), n = 0, was = -1, at = 0;
  const put = (x: number, y: number, z: number, thing: number): void => {
    const X = x / CUBE + 64, Y = y / CUBE + 16, Z = z / CUBE + 64, i = X < 0 ? 0 : X > 255 ? 255 : X | 0, j = Y < 0 ? 0 : Y > 255 ? 255 : Y | 0, k = Z < 0 ? 0 : Z > 255 ? 255 : Z | 0, key = (i | (j << 8) | (k << 16) | (thing << 24)) >>> 0, u = part(X - i), v = part(Y - j), w = part(Z - k);
    if (key !== was) { was = key; const had = rows.get(key); if (had === undefined) { at = n++ * STEP; if (at + STEP > out.length) { const more = new Uint32Array(out.length * 2); more.set(out); out = more; } out[at] = key; out[at + 1] = u | (v << 5) | (w << 10) | (u << 15) | (v << 20) | (w << 25); rows.set(key, at); return; } at = had; }
    const o = out[at + 1]!, a = o & 31, b = (o >> 5) & 31, c = (o >> 10) & 31, d = (o >> 15) & 31, e = (o >> 20) & 31, f = (o >> 25) & 31; if (u < a || v < b || w < c || u > d || v > e || w > f) out[at + 1] = (u < a ? u : a) | ((v < b ? v : b) << 5) | ((w < c ? w : c) << 10) | ((u > d ? u : d) << 15) | ((v > e ? v : e) << 20) | ((w > f ? w : f) << 25);
  };
  for (const { position: p, aMat: m, index } of meshes) { let foot = Infinity; for (let i = 1; i < p.length; i += 3) if (p[i]! < foot) foot = p[i]!; for (let i = 0; i < index.length; i += 3) {
    let a = index[i]! * 3, b = index[i + 1]! * 3, c = index[i + 2]! * 3; const v = index[i]! * 4, two = shown(m[v]!, m[v + 1]!, ground); if (two[0] < 0 || two[0] >= THINGS) continue;
    // Walked from the corner opposite the shortest side, a row at a time: a strip of kerb a hundred metres long is one look wide.
    let ab = far(p, a, b), bc = far(p, b, c), ca = far(p, c, a); if (ab < bc && ab <= ca) { [a, b, c] = [c, a, b]; [ab, bc, ca] = [ca, ab, bc]; } else if (ca < bc) { [a, b, c] = [b, c, a]; [ab, bc, ca] = [bc, ca, ab]; }
    const step = Math.min(p[a + 1]!, p[b + 1]!, p[c + 1]!) > foot + HIGH ? CUBE : LOOK, rows = Math.max(1, Math.ceil(Math.max(ab, ca) / step));
    for (const thing of two) if (thing >= 0) for (let r = 0; r <= rows; r++) { const t = r / rows, n = r ? Math.max(1, Math.ceil((t * bc) / step)) : 0; for (let k = 0; k <= n; k++) { const w = n ? (t * k) / n : 0, u = t - w, q = 1 - t; put(p[a]! * q + p[b]! * u + p[c]! * w, p[a + 1]! * q + p[b + 1]! * u + p[c + 1]! * w, p[a + 2]! * q + p[b + 2]! * u + p[c + 2]! * w, thing); } }
  } }
  return out.slice(0, n * STEP);
}
/** Metres between two corners, along the axis on which they are furthest apart. */ const far = (p: Float32Array, a: number, b: number): number => Math.max(Math.abs(p[a]! - p[b]!), Math.abs(p[a + 1]! - p[b + 1]!), Math.abs(p[a + 2]! - p[b + 2]!));
const part = (v: number): number => (v <= 0 ? 0 : v >= 1 ? FINE : Math.round(v * FINE));
/** The same for something that stands about in many copies: what is in it at all. */
export function stuffIn(m: MeshOut): number[] { const seen = new Set<number>(); for (let v = 0; v < m.aMat.length; v += 4) for (const t of shown(m.aMat[v]!, m.aMat[v + 1]!, false)) if (t >= 0 && t < THINGS) seen.add(t); return [...seen]; }

/**
 * The four sides of what a camera sees, through its eye, opened by some degrees: whoever turns his head should not have to wait for what is there. Three numbers each, pointing inwards.
 * right, up, ahead: the camera's own directions. tall, wide: half of what it sees, as tangents.
 */
export function sides(right: readonly number[], up: readonly number[], ahead: readonly number[], tall: number, wide: number, open = 9): Float32Array {
  const out = new Float32Array(12), t = (Math.atan(tall) * 180) / Math.PI + open / 2, w = Math.min(88, (Math.atan(wide) * 180) / Math.PI + open), put = (n: number, across: readonly number[], deg: number, sign: number): void => { const a = (deg * Math.PI) / 180; for (let i = 0; i < 3; i++) out[n * 3 + i] = ahead[i]! * Math.sin(a) + sign * across[i]! * Math.cos(a); };
  put(0, right, w, 1); put(1, right, w, -1); put(2, up, t, 1); put(3, up, t, -1); return out;
}
/** Is any of a box in sight? x, y, z: from the eye to its middle; a, b, c: half its size. */
export function sighted(view: Float32Array, x: number, y: number, z: number, a: number, b: number, c: number): boolean { for (let i = 0; i < 12; i += 3) { const u = view[i]!, v = view[i + 1]!, w = view[i + 2]!; if (u * x + v * y + w * z + Math.abs(u) * a + Math.abs(v) * b + Math.abs(w) * c < 0) return false; } return true; }
/** What is out of sight counts as twice as far away: half as sharp until somebody turns round. */ export const unseen = (d: number): number => d * 2 + 1;

/** Brings `near` (metres to each thing) down to what a list says. x, y, z: the eye, in the metres of the list's tile. */
export function nearer(near: Float32Array, list: Uint32Array, x: number, y: number, z: number, reach: number, view?: Float32Array): void {
  const f = CUBE / FINE; for (let i = 0; i < list.length; i += STEP) {
    const k = list[i]!, X = ((k & 255) - 64) * CUBE - x, Z = (((k >> 16) & 255) - 64) * CUBE - z; if (X > reach || X < -reach - CUBE || Z > reach || Z < -reach - CUBE) continue;
    const t = k >>> 24, o = list[i + 1]!, Y = (((k >> 8) & 255) - 16) * CUBE - y, x0 = X + (o & 31) * f, y0 = Y + ((o >> 5) & 31) * f, z0 = Z + ((o >> 10) & 31) * f, x1 = X + ((o >> 15) & 31) * f, y1 = Y + ((o >> 20) & 31) * f, z1 = Z + ((o >> 25) & 31) * f;
    const dx = x0 > 0 ? x0 : x1 < 0 ? -x1 : 0, dy = y0 > 0 ? y0 : y1 < 0 ? -y1 : 0, dz = z0 > 0 ? z0 : z1 < 0 ? -z1 : 0; let d = Math.max(0, Math.sqrt(dx * dx + dy * dy + dz * dz) - SLACK); if (d >= near[t]! || d >= reach) continue;
    if (view && !sighted(view, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, (x1 - x0) / 2 + SLACK, (y1 - y0) / 2 + SLACK, (z1 - z0) / 2 + SLACK) && (d = unseen(d)) >= near[t]!) continue; near[t] = d;
  }
}
