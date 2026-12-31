import { CAB } from './spec';

const HL = CAB.length / 2, HW = CAB.width / 2;
/** How far in from its corners the cab counts as rounded: catching a lamp post or a building with a headlamp knocks it aside, not dead. */
const ROUND = 0.62;

/** One overlap between the cab's box and an outline: move the cab `depth` along (nx, nz) to clear it. (px, pz) is where they touch. */
export interface Contact {
  depth: number; nx: number; nz: number; px: number; pz: number;
  /** The cab cannot have got further in than this since it was last clear, so an edge that asks for a bigger push is the wrong one: `far` is set instead. */ limit: number; far: boolean;
}
export const newContact = (): Contact => ({ depth: 0, nx: 0, nz: 0, px: 0, pz: 0, limit: Infinity, far: false });

/** 1 when the outline runs counter-clockwise seen from above, -1 when clockwise. */
export const windingOf = (ring: ArrayLike<number>): 1 | -1 => { let a = 0; for (let i = 0, k = ring.length - 2; i < ring.length; k = i, i += 2) a += ring[k] * ring[i + 1] - ring[i] * ring[k + 1]; return a <= 0 ? 1 : -1; };

/**
 * Finds the deepest overlap between the cab at (x, z), forward (sh, -ch), and an outline whose solid side is inside (`side` 1 for a
 * counter-clockwise ring) and keeps it in `out` if it is deeper than what is there. Each edge offers the shortest way out: along its own
 * normal, which is what makes the cab slide along walls, or along one face of the cab, which is what lets it scrape past a corner.
 * Edges only push from their open side, so a wall thinner than one step still throws the cab back the way it came.
 */
export function touchOutline(ring: ArrayLike<number>, side: number, closed: boolean, x: number, z: number, sh: number, ch: number, out: Contact): boolean {
  let hit = false;
  const n = ring.length; let i0 = closed ? n - 2 : 0;
  let a0 = (ring[i0] - x) * sh - (ring[i0 + 1] - z) * ch, b0 = (ring[i0] - x) * ch + (ring[i0 + 1] - z) * sh;
  for (let i = closed ? 0 : 2; i < n; i += 2) {
    const pa = a0, pb = b0;
    a0 = (ring[i] - x) * sh - (ring[i + 1] - z) * ch; b0 = (ring[i] - x) * ch + (ring[i + 1] - z) * sh;
    if ((pa > HL && a0 > HL) || (pa < -HL && a0 < -HL) || (pb > HW && b0 > HW) || (pb < -HW && b0 < -HW)) continue;
    const da = a0 - pa, db = b0 - pb, len = Math.sqrt(da * da + db * db); if (len < 1e-6) continue;
    // Outward normal in the cab's frame (forward, right).
    const na = (-db / len) * side, nb = (da / len) * side, reach = pa * na + pb * nb;
    if (reach >= 0 || -reach >= HL * Math.abs(na) + HW * Math.abs(nb)) continue;
    let t0 = 0, t1 = 1;
    if (da !== 0) { const u = (-HL - pa) / da, v = (HL - pa) / da; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } else if (Math.abs(pa) >= HL) continue;
    if (db !== 0) { const u = (-HW - pb) / db, v = (HW - pb) / db; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } else if (Math.abs(pb) >= HW) continue;
    if (t0 >= t1) continue;
    const qa0 = pa + da * t0, qb0 = pb + db * t0, qa1 = pa + da * t1, qb1 = pb + db * t1;
    // Way out along the wall's own normal: how far behind the wall the cab's corners are, and how deep the wall's ends reach into the cab.
    let deep = 0, wa = 0, wb = 0, ws = 0;
    for (let c = 0; c < 4; c++) {
      const ca = c < 2 ? HL : -HL, cb = c & 1 ? HW : -HW, s = ((ca - pa) * da + (cb - pb) * db) / (len * len); if (s < 0 || s > 1) continue;
      const d = reach - ca * na - cb * nb; if (d > 0) { if (d > deep) deep = d; wa += ca * d; wb += cb * d; ws += d; }
    }
    const behind = deep;
    for (let e = 0; e < 2; e++) {
      if (e ? t1 < 1 : t0 > 0) continue;
      const ea = e ? a0 : pa, eb = e ? b0 : pb, ta = na > 1e-9 ? (ea + HL) / na : na < -1e-9 ? (ea - HL) / na : Infinity, tb = nb > 1e-9 ? (eb + HW) / nb : nb < -1e-9 ? (eb - HW) / nb : Infinity, d = Math.min(ta, tb);
      if (d > deep) deep = d; wa += ea * d; wb += eb * d; ws += d;
    }
    let depth = ws > 0 ? deep : Infinity, ua = na, ub = nb, qa = ws > 0 ? wa / ws : 0, qb = ws > 0 ? wb / ws : 0;
    // Way out square to one face of the cab.
    for (let f = 0; f < 4; f++) {
      const face = f === 0 ? HL - Math.min(qa0, qa1) : f === 1 ? HL + Math.max(qa0, qa1) : f === 2 ? HW - Math.min(qb0, qb1) : HW + Math.max(qb0, qb1), fa = f === 0 ? -1 : f === 1 ? 1 : 0, fb = f === 2 ? -1 : f === 3 ? 1 : 0; if (fa * na + fb * nb < 0.05) continue;
      if (face * 1.03 + 0.004 < depth) { depth = face; ua = fa; ub = fb; const d0 = f < 2 ? HL + fa * qa0 : HW + fb * qb0, d1 = f < 2 ? HL + fa * qa1 : HW + fb * qb1, s = d0 + d1 || 1; qa = (qa0 * d0 + qa1 * d1) / s; qb = (qb0 * d0 + qb1 * d1) / s; }
    }
    // A corner of the solid poking in near a corner of the cab: every edge that meets there agrees to push it round, not back.
    let poke = 0;
    for (let e = 0; e < 2; e++) {
      if (e ? t1 < 1 : t0 > 0) continue; const ea = e ? a0 : pa, eb = e ? b0 : pb, va = Math.sign(ea) * (HL - ROUND) - ea, vb = Math.sign(eb) * (HW - ROUND) - eb; if (va * ea >= 0 || vb * eb >= 0) continue;
      const l = Math.sqrt(va * va + vb * vb), ra = va / l, rb = vb / l, facing = ra * na + rb * nb; if (l < 0.05 || facing < (behind > 0 ? 0.25 : 0.02)) continue;
      const way = Math.max(behind / facing, Math.min((HL - Math.abs(ea)) / Math.abs(ra), (HW - Math.abs(eb)) / Math.abs(rb))); if (way > poke) { poke = way; ua = ra; ub = rb; depth = way; qa = ea; qb = eb; }
    }
    if (depth > out.limit) out.far = true;
    else if (depth > out.depth) { hit = true; out.depth = depth; out.nx = ua * sh + ub * ch; out.nz = -ua * ch + ub * sh; out.px = x + qa * sh + qb * ch; out.pz = z - qa * ch + qb * sh; }
  }
  return hit;
}

/**
 * Two boxes that meet more or less flat push each other squarely, through the middle of where they touch. Corner by corner, which is how `touchOutline` sees it,
 * a cab that ran dead straight into the back of a car caught it by one tail lamp and sent it spinning. Changes `out` if `ring` is a box and lies like that.
 */
export function squareUp(ring: ArrayLike<number>, x: number, z: number, sh: number, ch: number, out: Contact): boolean {
  if (ring.length !== 8) return false; const ax = ring[2] - ring[0], az = ring[3] - ring[1], bx = ring[4] - ring[2], bz = ring[5] - ring[3], la = Math.hypot(ax, az), lb = Math.hypot(bx, bz); if (la < 1.2 || lb < 1.2) return false;
  const mx = (ring[0] + ring[4]) / 2, mz = (ring[1] + ring[5]) / 2, dx = x - mx, dz = z - mz; let depth = Infinity, nx = 0, nz = 0;
  const axes = [sh, -ch, ch, sh, ax / la, az / la, bx / lb, bz / lb];
  for (let i = 0; i < 8; i += 2) {
    const ux = axes[i], uz = axes[i + 1], own = HL * Math.abs(sh * ux - ch * uz) + HW * Math.abs(ch * ux + sh * uz), its = (Math.abs(ax * ux + az * uz) + Math.abs(bx * ux + bz * uz)) / 2, off = dx * ux + dz * uz, d = own + its - Math.abs(off);
    if (d <= 0) return false; if (d < depth - 0.002) { depth = d; nx = off < 0 ? -ux : ux; nz = off < 0 ? -uz : uz; }
  }
  if (depth > out.limit) return false;
  // Every corner of either that is in the other, or a finger's breadth short of it, carries its share.
  const near = 0.08, tx = -nz, tz = nx; let sum = 0, px = 0, pz = 0, lo = Infinity, hi = -Infinity;
  const add = (qx: number, qz: number, room: number): void => { const w = room + near; if (w <= 0) return; sum += Math.min(w, 0.2); px += qx * Math.min(w, 0.2); pz += qz * Math.min(w, 0.2); const t = qx * tx + qz * tz; lo = Math.min(lo, t); hi = Math.max(hi, t); };
  for (let i = 0; i < 8; i += 2) { const qx = ring[i] - x, qz = ring[i + 1] - z; add(ring[i], ring[i + 1], Math.min(HL - Math.abs(qx * sh - qz * ch), HW - Math.abs(qx * ch + qz * sh))); }
  for (let c = 0; c < 4; c++) { const a = c < 2 ? HL : -HL, b = c & 1 ? HW : -HW, qx = x + sh * a + ch * b, qz = z - ch * a + sh * b, rx = qx - mx, rz = qz - mz; add(qx, qz, Math.min(la / 2 - Math.abs(rx * ax + rz * az) / la, lb / 2 - Math.abs(rx * bx + rz * bz) / lb)); }
  if (sum <= 0 || hi - lo < 0.5) return false;
  out.depth = depth; out.nx = nx; out.nz = nz; out.px = px / sum; out.pz = pz / sum; return true;
}

/** Whether any part of a closed outline lies inside the cab's box. Unlike `touchOutline` this does not care which side the cab came from. */
export function crossesBox(ring: ArrayLike<number>, x: number, z: number, sh: number, ch: number, pad = -0.01): boolean {
  const hl = HL + pad, hw = HW + pad, n = ring.length; let a0 = (ring[n - 2] - x) * sh - (ring[n - 1] - z) * ch, b0 = (ring[n - 2] - x) * ch + (ring[n - 1] - z) * sh;
  for (let i = 0; i < n; i += 2) {
    const pa = a0, pb = b0; a0 = (ring[i] - x) * sh - (ring[i + 1] - z) * ch; b0 = (ring[i] - x) * ch + (ring[i + 1] - z) * sh;
    const da = a0 - pa, db = b0 - pb; let t0 = 0, t1 = 1;
    if (Math.abs(da) > 1e-9) { const u = (-hl - pa) / da, v = (hl - pa) / da; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } else if (Math.abs(pa) > hl) continue;
    if (Math.abs(db) > 1e-9) { const u = (-hw - pb) / db, v = (hw - pb) / db; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } else if (Math.abs(pb) > hw) continue;
    if (t0 <= t1) return true;
  }
  return false;
}

/** Where a line meets a closed outline, as shares of the way from a to b, with 0 for a line that sets off inside it. However thin the thing is, it is not missed. */
export function crossings(ring: ArrayLike<number>, ax: number, az: number, bx: number, bz: number): number[] {
  const out = insideRing(ring, ax, az) ? [0] : [], dx = bx - ax, dz = bz - az;
  for (let i = 0, k = ring.length - 2; i < ring.length; k = i, i += 2) { const ex = ring[i] - ring[k], ez = ring[i + 1] - ring[k + 1], d = dx * ez - dz * ex; if (Math.abs(d) < 1e-12) continue; const px = ring[k] - ax, pz = ring[k + 1] - az, t = (px * ez - pz * ex) / d, u = (px * dz - pz * dx) / d; if (t >= 0 && t <= 1 && u >= 0 && u <= 1) out.push(t); }
  return out;
}

/** Whether a point is inside a closed outline. */
export const insideRing = (ring: ArrayLike<number>, x: number, z: number): boolean => {
  let c = false;
  for (let i = 0, k = ring.length - 2; i < ring.length; k = i, i += 2) if (ring[i + 1] > z !== ring[k + 1] > z && x < ((ring[k] - ring[i]) * (z - ring[i + 1])) / (ring[k + 1] - ring[i + 1]) + ring[i]) c = !c;
  return c;
};
