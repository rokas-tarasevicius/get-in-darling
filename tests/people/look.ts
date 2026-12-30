// Draws a few seconds of street life from above. Run:
//   npx rolldown tests/people/look.ts -p node -o /tmp/bl-people/look.mjs && node /tmp/bl-people/look.mjs out.png x z width height scale [map=folder] [time=20:30] [weather=rain] [after=20] [trail=4] [quiet=1] [cab=x,z,heading]
import type { SimMap, WeatherPreset } from '../../src/contracts';
import { loadSimMap } from '../../src/map';
import { fileSource } from '../../src/map/node';
import { createPeople, type Crowd } from '../../src/sim/people';
import { Do, Job } from '../../src/sim/people/person';
import { createTraffic } from '../../src/sim/traffic';
import { createSimWorld } from '../../src/sim/world';
import { NO_INPUT } from '../../src/contracts';
import { gridMap } from '../fixtures/gridMap';
import { Picture } from './picture';

const args = process.argv.slice(2), opt = (k: string, d: string): string => args.find((a) => a.startsWith(`${k}=`))?.slice(k.length + 1) ?? d, [file, x, z, w, h, scale] = args.filter((a) => !a.includes('=')).concat(['/tmp/bl-people/look.png', '-160', '-80', '80', '60', '14'].slice(args.filter((a) => !a.includes('=')).length));
const map: SimMap = opt('map', '') ? await loadSimMap(fileSource(opt('map', ''))) : gridMap(), [hh, mm] = opt('time', '20:30').split(':').map(Number), at = opt('cab', '').split(',').map(Number);
let crowd!: Crowd;
const world = createSimWorld({ map, seed: +opt('seed', '1'), weather: opt('weather', 'cloudy') as WeatherPreset, clock: { month: +opt('month', '6'), day: +opt('day', '4'), minutes: hh * 60 + mm }, cab: at.length === 3 ? { x: at[0], z: at[1], heading: at[2] } : { x: +x + +w / 2, z: +z + +h / 2, heading: 0 }, ...(opt('quiet', '') ? {} : { traffic: createTraffic }), people: (o) => (crowd = createPeople(o) as Crowd) });
const TINT: Record<string, number> = { walk: 0x40c4ff, run: 0xff5252, idle: 0xffffff, talk: 0xffeb3b, smoke: 0xb0bec5, phone: 0x7c4dff, wait: 0x80ffea, umbrella: 0x2962ff, drunk: 0xff9100, sit: 0xa1887f, dance: 0xff4081, hail: 0xff6d00, dive: 0xff0000, fall: 0xd50000, fist: 0xd500f9, enter: 0x00e676, exit: 0x00e676 };
const p = new Picture(+x, +z, +w, +h, +scale).ground(map), after = +opt('after', '20'), trail = +opt('trail', '3'), last = new Map<number, [number, number]>(); let ms = 0, worst = 0;
for (let t = 0; t < (after + trail) * 60; t++) {
  const t0 = performance.now(); world.step(NO_INPUT); const d = performance.now() - t0; if (t > 60) { ms += d; worst = Math.max(worst, d); }
  if (t > after * 60) for (const q of world.peds) { const l = last.get(q.id); if (l) p.line(l[0], l[1], q.x, q.z, TINT[q.anim] ?? 0xffffff, 0.35); last.set(q.id, [q.x, q.z]); }
}
for (const v of world.vehicles) p.box(v.x, v.z, v.heading, v.length / 2, v.width / 2, v.kind === 'bus' ? 0xc62828 : v.kind === 'cab' ? 0x212121 : 0x90a4ae); const c = world.cab; p.box(c.x, c.z, c.heading, 2.43, 0.94, 0xffc400);
for (const q of world.peds) { p.disc(q.x, q.z, 0.24, TINT[q.anim] ?? 0xffffff); p.line(q.x, q.z, q.x + Math.sin(q.heading) * 0.55, q.z - Math.cos(q.heading) * 0.55, 0x000000, 1, 2); }
p.save(file); const n: Record<string, number> = {}; for (const q of crowd.people) { const k = `${Do[q.doing]}/${Job[q.job]}`; n[k] = (n[k] ?? 0) + 1; }
console.log(file, world.peds.length, 'people', JSON.stringify(n), `${(ms / ((after + trail) * 60 - 60)).toFixed(3)} ms a tick with traffic, worst ${worst.toFixed(1)}`, 'shoves', crowd.dodge.shoves);
