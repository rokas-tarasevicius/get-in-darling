import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LAYERS, MEAN } from '../../src/view/city/kit/mats';
import { LOOKS } from '../../src/view/core/quality';
import { SIZES } from '../../src/view/core/textures';
import { EVERYWHERE } from '../../src/app/downloads';

const DIR = 'public/textures/city/', index = JSON.parse(readFileSync(`${DIR}materials.json`, 'utf8')) as Record<string, { metres: number; mean: number[] }>;
const [FIRST, ...OWN] = SIZES, ROOMS = (JSON.parse(readFileSync(`${DIR}rooms.json`, 'utf8')) as { rooms: { id: string }[] }).rooms.map((r) => r.id);
const file = (kind: string, size: number, name: string): string => `${DIR}${kind}/${size}/${name}.ktx2`;
const total = (size: number): number => LAYERS.reduce((n, name) => n + statSync(file('alb', size, name)).size + statSync(file('nrm', size, name)).size, 0) / 1e6;

describe('pictures of walls and ground', () => {
  it('begin with all of them at a small size, in one file, in the order the shaders count them in', () => {
    for (const [kind, n] of [['alb', LAYERS.length], ['nrm', LAYERS.length], ['rooms', ROOMS.length]] as const) {
      const p = readFileSync(`${DIR}${kind}/${FIRST}.ktx2`); expect([p.readUInt32LE(20), p.readUInt32LE(24), p.readUInt32LE(32), p.readUInt32LE(40)], `${kind}: run tools/assets/textures/pack.py --small`).toEqual([FIRST, FIRST, n, Math.log2(FIRST) + 1]); expect(p.length).toBeLessThan(400_000);
    }
  });
  it('are sent for at once where every street has them', () => { const files = ['alb', 'nrm'].flatMap((k) => LAYERS.map((n) => `textures/city/${k}/512/${n}.ktx2`)).filter((f) => EVERYWHERE.test(f)); expect(files.length).toBe(22); });
  it('are there in every size, with every level the loader puts in its place', () => {
    for (const name of LAYERS) for (const kind of ['alb', 'nrm']) for (const size of OWN) {
      const p = readFileSync(file(kind, size, name)); expect(p.toString('latin1', 1, 7), file(kind, size, name)).toBe('KTX 20'); expect([p.readUInt32LE(20), p.readUInt32LE(24)]).toEqual([size, size]);
      expect(p.readUInt32LE(40), `${name} ${size}: levels`).toBe(size === OWN[0] ? Math.log2(size) + 1 : 1); expect(p.readUInt32LE(44), 'ETC1S').toBe(1);
    }
  });
  it('have no stray files', () => { for (const kind of ['alb', 'nrm']) for (const size of OWN) expect(readdirSync(`${DIR}${kind}/${size}`).sort()).toEqual(LAYERS.map((n) => `${n}.ktx2`).sort()); expect(existsSync(`${DIR}hgt`)).toBe(false); });
  it('have the average colour that measured walls are divided by', () => { for (const name of LAYERS) index[name]!.mean.forEach((m, i) => expect(Math.abs(m - MEAN[name][i]!), `${name} ${m} ${MEAN[name][i]}`).toBeLessThan(.012 + .05 * m)); });
  it('do not make the start or the visit heavier than it may be', () => { expect(total(512)).toBeLessThan(12); expect(total(1024)).toBeLessThan(30); expect(total(2048)).toBeLessThan(100); });
  it('are chosen by the machine', () => { expect([LOOKS.low, LOOKS.medium, LOOKS.high, LOOKS.ultra].map((l) => l.texture)).toEqual([512, 1024, 2048, 2048]); expect([LOOKS.low, LOOKS.medium, LOOKS.high, LOOKS.ultra].map((l) => l.relief)).toEqual([512, 1024, 1024, 2048]); });
});
