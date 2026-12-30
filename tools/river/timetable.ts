// Finds departures at which none of the boats ever gets in another one's way:  node tools/run.mjs tools/river/timetable.ts   writes src/sim/river/timetable.json
// With names behind the seconds only those are laid anew, round all the others:  node tools/run.mjs tools/river/timetable.ts 60 greenwich,charter
import { writeFileSync } from 'node:fs';
import { departures, services, type Service } from '../../src/sim/river/services';
import { bodies, gap, HOUR, type Body } from '../../src/sim/river/convoy';

/** Seconds between two looks, and metres of water that have to stay between two hulls. */
const EVERY = 2, CLEAR = 3, anew = process.argv[3]?.split(',');
interface Placed { id: string; at: number; more: number; b: Body[]; band?: string }
let where = ''; const memo = new Map<string, Body[]>();
const own = (s: Service, more = 0): Body[] => memo.get(`${s.id}/${more}`) ?? memo.set(`${s.id}/${more}`, bodies(s, EVERY, more)).get(`${s.id}/${more}`)!;
function clash(A: Placed, B: Placed): boolean {
  if (A.band && B.band && A.band !== B.band) return false; const H = HOUR / EVERY, d0 = Math.round((B.at - A.at) / EVERY);
  for (const a of A.b) for (const b of B.b) { const from = Math.ceil((-b.x.length - d0) / H), to = Math.floor((a.x.length - d0) / H); for (let k = from; k <= to; k++) { const off = d0 + k * H; if (A === B && off === 0) continue; for (let i = Math.max(0, off); i < a.x.length && i - off < b.x.length; i++) if (gap(a, i, b, i - off) < CLEAR) { where = `${a.x[i].toFixed(0)},${a.z[i].toFixed(0)}, ${A.id} ${i * EVERY}s and ${B.id} ${(i - off) * EVERY}s`; return true; } } }
  return false;
}
const rand = ((q: number) => () => (q = (q * 16807) % 2147483647) / 2147483647)(41);
const stay: Placed[] = anew ? services.filter((s) => !anew.includes(s.id)).flatMap((s) => (departures[s.id] ?? []).map(([at, more]) => ({ id: s.id, at, more, band: s.band, b: own(s, more) }))) : [];
function lay(order: readonly Service[]): Placed[] {
  const placed = [...stay];
  for (const s of order) if (!anew || anew.includes(s.id)) for (let n = 0; n < s.each; n++) {
    const want = (n * HOUR) / s.each + ((s.id.length * 137) % 300); let found = false;
    for (let step = 0; step < HOUR / s.each / 1.7 && !found; step += 12) for (const sign of step ? [1, -1] : [1]) for (let more = 0; more <= (s.spare === undefined ? 0 : 360) && !found; more += 40) {
      const at = Math.round((((want + sign * step) % HOUR) + HOUR) % HOUR / EVERY) * EVERY, p: Placed = { id: s.id, at, b: own(s, more), band: s.band, more }; if (clash(p, p) || placed.some((q) => clash(q, p))) continue; placed.push(p); found = true;
    }
  } return placed;
}
const rank = (s: Service): number => (s.tow?.length ?? 0) * 1e5 + (s.id.startsWith('fast') ? 1e9 : 0) + (s.id.startsWith('commute') ? 5e8 : 0) + s.each * own(s)[0].x.length, worth = (id: string): number => (id.startsWith('fast') ? 3 : id === 'tour' || id === 'circular' ? 2 : 1), all = services.reduce((n, s) => n + s.each * worth(s.id) + 5, 0), sum = (l: Placed[]): number => l.reduce((n, p) => n + worth(p.id), 0) + new Set(l.map((p) => p.id)).size * 5;
let best: Placed[] = []; const until = Date.now() + Number(process.argv[2] ?? 60) * 1000;
for (let k = 0; Date.now() < until && sum(best) < all; k++) { const shake = new Map(services.map((s) => [s, Math.log(rank(s)) + (k ? rand() * 6 : 0)])), got = lay([...services].sort((p, q) => shake.get(q)! - shake.get(p)!)); if (sum(got) > sum(best)) { best = got; console.log(`try ${k}: ${sum(got)} of ${all}`); } }
const out: Record<string, [number, number][]> = {};
for (const s of services) { out[s.id] = best.filter((p) => p.id === s.id).map((p): [number, number] => [p.at, p.more]).sort((p, q) => p[0] - q[0]); console.log(s.id.padEnd(16), `${out[s.id].length} of ${s.each}`.padEnd(8), `${Math.round((own(s)[0].x.length * EVERY) / 60)} min`, JSON.stringify(out[s.id])); }
writeFileSync('src/sim/river/timetable.json', JSON.stringify(out)); void where;
