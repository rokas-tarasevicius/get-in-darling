import { describe, expect, it } from 'vitest';
import { EdgeKind, GroundMat, KERB, Surface, TILE } from '../../src/contracts';
import { loadManifest, loadSimMap, loadTile, tileBuffers } from '../../src/map';
import { fileSource } from '../../src/map/node';
import { insideRing } from '../../src/sim/vehicle/collide';

const src = fileSource();
describe('tiles', () => {
  it('lays raised setts through Berwick Market and flush setts on Lower Marsh', async () => {
    const map = await loadSimMap(src);
    // Both sides of the z = -1024 seam, and a drivable street of the same stone.
    for (const [x, z, surface] of [[-473, -1039, Surface.Pavement], [-452, -1003, Surface.Pavement],
      [1064, 344, Surface.Setts]] as const) {
      const { position: p, index, mat } = (await loadTile(src, Math.floor(x / TILE), Math.floor(z / TILE))).ground;
      let height: number | undefined;
      for (let k = 0; k < index.length; k += 3) {
        if (mat![index[k]] !== GroundMat.Setts) continue;
        const a = 3 * index[k], b = 3 * index[k + 1], c = 3 * index[k + 2];
        const ring = new Float32Array([p[a], p[a + 2], p[b], p[b + 2], p[c], p[c + 2]]);
        if (!insideRing(ring, x, z)) continue;
        height = p[a + 1] - map.terrain(p[a], p[a + 2]);
        break;
      }
      const hit = map.ground(x, z, map.terrain(x, z));
      expect(hit.surface).toBe(surface);
      const rise = surface === Surface.Pavement ? KERB : 0;
      expect(hit.y - map.terrain(x, z)).toBeCloseTo(rise, 3);
      expect(height).toBeCloseTo(rise, 1);
    }
  });

  it('removes false laser trees and their solids outside Smithfield Cafe and in Soho', async () => {
    const map = await loadSimMap(src);
    const smithfield = await loadTile(src, 7, -7), soho = await loadTile(src, -1, -5);
    for (const [x, z] of [[1934.5, -1751.5], [-193.5, -1100.5], [-189.5, -1092.5], [-186.5, -1085.5], [-182.5, -1077.5], [-152.5, -1061.5]]) {
      const tile = x > 0 ? smithfield : soho;
      expect(tile.trees.some((t) => Math.hypot(t.x - x, t.z - z) < 0.25)).toBe(false);
      expect(map.solidsNear(x, z, 1).some((s) => s.kind === 'tree' &&
        Math.hypot((s.minX + s.maxX) / 2 - x, (s.minZ + s.maxZ) / 2 - z) < 0.25)).toBe(false);
    }
  });

  it('preserves the measured Old Compton Street loading restrictions on both sides of the tile seam', async () => {
    const west = await loadTile(src, -2, -4), east = await loadTile(src, -1, -4);
    for (const [tile, x, z] of [[west, -271.3, -992.82], [east, -238.62, -1014.65]] as const) {
      const tick = tile.marks.find((m) => m.kind === 'single-yellow' && Math.hypot(m.pts[0] - x, m.pts[2] - z) < 0.04);
      expect(tick).toBeDefined();
      expect(Math.hypot(tick!.pts[3] - x, tick!.pts[5] - z)).toBeCloseTo(0.32, 1);
    }
  });

  it("shows the Cromwell Road approaches, Earl's Court Road and the pedestrian phase", async () => {
    // Cromwell Road runs both ways. Earl's Court Road runs south.
    const tile = await loadTile(src, -19, 4);
    const near = tile.props.filter((p) => Math.hypot(p.x + 4635, p.z - 1163) < 40);
    const heads = near.filter((p) => p.kind === 'signal');
    const group = heads.find((p) => Math.sin(p.heading) < -0.7 && heads.some((q) => q.variant === p.variant && Math.sin(q.heading) > 0.7));
    expect(group).toBeDefined();
    const first = group!.variant;
    expect(heads.some((p) => p.variant === first + 1 && Math.cos(p.heading) > 0.7)).toBe(true);
    expect(near.filter((p) => p.kind === 'signal-ped' && p.variant === first + 2).length).toBeGreaterThanOrEqual(2);
  });

  it('cover their square exactly once, facing up, at the height the sim says', async () => {
    const man = await loadManifest(src), map = await loadSimMap(src), pick = man.tiles.filter((_, k) => k % Math.ceil(man.tiles.length / 6) === 0);
    expect(man.tiles.length).toBeGreaterThan(20); expect(man.tiles.reduce((s, t) => s + t.bytes, 0) / man.tiles.length).toBeLessThan(120_000);
    for (const t of pick) {
      const d = await loadTile(src, t.i, t.j), p = d.ground.position, ix = d.ground.index, mat = d.ground.mat!; let area = 0, built = 0, off = 0;
      for (let k = 0; k < ix.length; k += 3) { const [a, b, c] = [3 * ix[k], 3 * ix[k + 1], 3 * ix[k + 2]], s = (p[b + 2] - p[a + 2]) * (p[c] - p[a]) - (p[b] - p[a]) * (p[c + 2] - p[a + 2]), ny = d.ground.normal![a + 1];
        if (Math.abs(ny) > 0.5 && s * Math.sign(ny) < -1e-3) throw new Error(`triangle ${k / 3} of ${t.i}_${t.j} faces the wrong way`); // undersides of bridges face down on purpose
        if (ny > 0.9 && mat[ix[k]] !== GroundMat.Concrete && Math.abs(p[a + 1] - map.terrain(p[a], p[a + 2])) < 0.4) area += s / 2; }
      for (const b of d.buildings) { const r = b.rings[0]; let s = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) s += r[j] * r[i + 1] - r[i] * r[j + 1]; expect(s).toBeLessThan(0); built -= s / 2; expect(b.edges.length).toBe(r.length / 2); expect(b.ridge).toBeGreaterThanOrEqual(b.eaves - 0.06); expect(b.eaves).toBeGreaterThan(b.base); }
      expect(area).toBeLessThan(TILE * TILE + 1); expect(area + built * 1.05).toBeGreaterThan(TILE * TILE * 0.9);
      // Every corner of the ground, bridges included, sits where the sim would put a wheel (or one kerb away, since corners are shared).
      const n = p.length / 3, up = d.ground.normal!; let seen = 0;
      for (let v = 0; v < n; v += 7) { if (mat[v] === GroundMat.Concrete || up[3 * v + 1] < 0.9 || ((mat[v] === GroundMat.Grass || mat[v] === GroundMat.Gravel) && p[3 * v + 1] > map.terrain(p[3 * v], p[3 * v + 2]) + 0.6)) continue; seen++; // walls, and the tops of hedges and railways, are not ground
        const x = p[3 * v], z = p[3 * v + 2], y = p[3 * v + 1], hit = map.ground(x, z, y);
        const near = map.graph.nearestEdge(x, z, { maxDist: 12 }) !== null;
        const fits = (h: number) => Math.min(Math.abs(h), Math.abs(h - KERB), Math.abs(h + KERB)) <= (near ? 0.045 : 0.2);
        if (fits(y - hit.y)) continue;
        // Water and its bank share corners, often metres apart vertically.
        // At a shoreline check the matching side within outline packing error.
        const wet = mat[v] === GroundMat.Water;
        if (wet !== (hit.surface === Surface.Water) && [[0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2]].some(([dx, dz]) => {
          const q = map.ground(x + dx, z + dz, y);
          return wet === (q.surface === Surface.Water) && fits(y - q.y);
        })) continue;
        off++;
      }
      expect(off / seen).toBeLessThan(0.015); expect(tileBuffers(d).length).toBeGreaterThan(3);
      if (d.buildings.length) expect(tileBuffers(d)).toContain(d.buildings[0].foot!.buffer);
      for (const s of d.buildings.flatMap((b) => b.shops)) expect(s.to).toBeGreaterThan(s.from);
    }
  });

  it('stand every building on the pavement beside it', async () => {
    const man = await loadManifest(src), map = await loadSimMap(src), full = [...man.tiles].sort((a, b) => b.buildings - a.buildings).filter((_, k) => k % 5 === 0).slice(0, 14); let walls = 0, off = 0, bases = 0, wrong = 0; const bad: string[] = [];
    for (const t of full) for (const b of (await loadTile(src, t.i, t.j)).buildings) {
      const r = b.rings[0], n = r.length / 2, foot = b.foot!; expect(foot.length).toBe(n); const fronts: number[] = [];
      for (let k = 0; k < n; k++) {
        if (b.edges[k] !== EdgeKind.Front) continue; const m = (k + 1) % n, dx = r[2 * m] - r[2 * k], dz = r[2 * m + 1] - r[2 * k + 1], l = Math.hypot(dx, dz); if (l < 2.5) continue;
        const x = (r[2 * k] + r[2 * m]) / 2 - (dz / l) * 0.8, z = (r[2 * k + 1] + r[2 * m + 1]) / 2 + (dx / l) * 0.8, g = map.ground(x, z, map.terrain(x, z)); if (Math.max(foot[k], foot[m]) > map.terrain(x, z) + 2.5) continue; // a room over an archway, or a bridge
        walls++; fronts.push(g.y); if (Math.abs((foot[k] + foot[m]) / 2 - g.y) > 0.4) { off++; if (bad.length < 8) bad.push(`E${Math.round(x + 530000)} N${Math.round(180000 - z)} foot ${((foot[k] + foot[m]) / 2).toFixed(1)} pavement ${g.y.toFixed(1)}`); }
      }
      if (fronts.length) { bases++; const low = Math.min(...fronts); if (b.base > low + 0.6 || b.base < low - 1.2) wrong++; }
    }
    expect(walls).toBeGreaterThan(400); expect(off / walls, bad.join('; ')).toBeLessThan(0.02); expect(wrong / bases).toBeLessThan(0.02);
  });
});
