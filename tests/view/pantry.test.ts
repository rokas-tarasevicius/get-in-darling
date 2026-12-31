import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { Downloads } from '../../src/app/downloads';
import { groupOf, type Marks } from '../../src/contracts/kept';
import { Pantry } from '../../src/view/core/pantry';

const SITE = 'https://files.example/game/', V1: Marks = { id: 'one', of: { 'map/sim.blt': 'a1', 'map/tiles/': 'b1' } }, V2: Marks = { id: 'two', of: { 'map/sim.blt': 'a1', 'map/tiles/': 'b2' } }, DAY = 86_400_000, T1 = Date.parse('2027-01-01T10:00:00Z'), T2 = T1 + DAY, http = (t: number): string => new Date(t).toUTCString();
/** The browser's boxes, as far as they are used. */
function shelf({ full = false } = {}) {
  const all = new Map<string, Map<string, Response>>(), url = (r: RequestInfo | URL): string => (typeof r === 'string' ? r : r instanceof URL ? r.href : r.url);
  const open = (n: string) => { let m = all.get(n); if (!m) all.set(n, (m = new Map())); const box = m; return { match: async (r: RequestInfo | URL) => box.get(url(r))?.clone(), put: async (r: RequestInfo | URL, x: Response) => { if (full) throw new DOMException('no room', 'QuotaExceededError'); box.set(url(r), x); }, delete: async (r: RequestInfo | URL) => box.delete(url(r)), keys: async () => [...box.keys()].map((k) => ({ url: k }) as Request) }; };
  return { all, keys: () => [...all.values()].flatMap((m) => [...m.keys()]).sort(), boxes: () => ({ has: async (n: string) => all.has(n), delete: async (n: string) => all.delete(n), open: async (n: string) => open(n) as unknown as Cache }) };
}
/** The site with the files, which holds one version and says since when. */
const site = (id: string, since: number) => (async () => new Response(JSON.stringify({ id }), { headers: { 'last-modified': http(since) } })) as typeof fetch;
const body = (t: string): Blob => new Blob([t], { type: 'model/x' }), text = async (r: Response | null): Promise<string | null> => r && r.text();
const make = (s: ReturnType<typeof shelf>, marks: Marks | null, at: typeof fetch, usage = 0): Pantry => new Pantry({ name: 'cab', marks, boxes: s.boxes, fetch: at, estimate: async () => ({ usage, quota: 1e10 }) });

describe('what stays in the browser between visits', () => {
  it('has on the second visit what the first one fetched, and nothing before the wheels turned', async () => {
    const s = shelf(), a = make(s, V1, site('one', T1)); a.put(`${SITE}map/sim.blt`, http(T1 + 9000), body('the map')); a.put(`${SITE}audio/voice/x.webm`, http(T1), body('hello')); expect(s.keys()).toEqual([]); await a.release(); expect(s.keys()).toEqual([`${SITE}map/sim.blt?kept=a1`]);
    const r = await make(s, V1, site('one', T1)).get(`${SITE}map/sim.blt`); expect(r!.headers.get('content-type')).toBe('model/x'); expect(await text(r)).toBe('the map');
  });
  it('never gives a file of another version, keeps those that have not changed, and throws the others away', async () => {
    const s = shelf(), a = make(s, V1, site('one', T1)); a.put(`${SITE}map/sim.blt`, http(T1), body('map')); a.put(`${SITE}map/tiles/0_0.blt`, http(T1), body('old street')); await a.release();
    const b = make(s, V2, site('two', T2)); expect(await b.get(`${SITE}map/tiles/0_0.blt`)).toBeNull(); expect(await text(await b.get(`${SITE}map/sim.blt`))).toBe('map'); await b.release(); expect(s.keys()).toEqual([`${SITE}map/sim.blt?kept=a1`]);
  });
  it('puts nothing away while the page and the files are of different versions, nor what the site sent before it had this one', async () => {
    const s = shelf(), early = make(s, V2, site('one', T1)); early.put(`${SITE}map/tiles/0_0.blt`, http(T1), body('old street')); await early.release(); expect(s.keys()).toEqual([]);
    const later = make(s, V2, site('two', T2)); later.put(`${SITE}map/tiles/0_0.blt`, http(T1), body('old street, from a cache on the way')); later.put(`${SITE}map/tiles/0_1.blt`, http(T2 - 20_000), body('new street')); later.put(`${SITE}map/tiles/0_2.blt`, null, body('nobody knows')); await later.release(); expect(s.keys()).toEqual([`${SITE}map/tiles/0_1.blt?kept=b2`]);
  });
  it('does without: no list, no boxes, no room, a broken file', async () => {
    const s = shelf(), none = make(s, null, site('one', T1)); none.put(`${SITE}map/sim.blt`, http(T1), body('map')); await none.release(); expect(s.keys()).toEqual([]);
    const shy = new Pantry({ name: 'cab', marks: V1, boxes: () => { throw new DOMException('private', 'SecurityError'); } }); shy.put(`${SITE}map/sim.blt`, http(T1), body('map')); await shy.release(); expect(await shy.get(`${SITE}map/sim.blt`)).toBeNull();
    let done = 0; const f = shelf({ full: true }), p = new Pantry({ name: 'cab', marks: V1, boxes: f.boxes, fetch: site('one', T1), estimate: async () => ({}), done: () => { done++; } }); p.put(`${SITE}map/sim.blt`, http(T1), body('map')); await p.release(); expect(done).toBe(0);
    const a = make(s, V1, site('one', T1)); a.put(`${SITE}map/sim.blt`, http(T1), body('map')); await a.release(); s.all.get('cab.start')!.set(`${SITE}map/sim.blt?kept=a1`, new Response('m', { headers: { 'x-bytes': '3' } })); expect(await make(s, V1, site('one', T1)).get(`${SITE}map/sim.blt`)).toBeNull();
  });
  it('clears what was fetched on the road when it has become too much, and only then the rest', async () => {
    const s = shelf(), a = make(s, V1, site('one', T1)); a.put(`${SITE}map/sim.blt`, http(T1), body('map')); await a.release(); a.put(`${SITE}map/tiles/0_0.blt`, http(T1), body('street')); await new Promise((go) => setTimeout(go, 20)); expect([...s.all.keys()]).toEqual(['cab.start', 'cab.road']);
    await make(s, V1, site('one', T1), 3e8).release(); expect([...s.all.keys()]).toEqual(['cab.start', 'cab.road']);
    let asked = 0; await new Pantry({ name: 'cab', marks: V1, boxes: s.boxes, fetch: site('one', T1), estimate: async () => ({ usage: asked++ < 1 ? 5e8 : 1e8, quota: 1e10 }) }).release(); expect([...s.all.keys()]).toEqual(['cab.start']);
    await make(s, V1, site('one', T1), 5e8).release(); expect([...s.all.keys()]).toEqual([]);
  });
  it('spares the line everything that is here, and the meter knows', async () => {
    const s = shelf(), asked: string[] = [], net = (async (i: RequestInfo | URL) => { asked.push(String(i)); return new Response('0123456789', { headers: { 'content-length': '10', 'last-modified': http(T1) } }); }) as typeof fetch, visit = (): Downloads => { const d = new Downloads({ base: SITE, sites: {}, fetch: net, pantry: make(s, V1, site('one', T1)) }); d.expect('Map', [{ path: 'map/sim.blt', bytes: 10 }]); return d; };
    const one = visit(); expect(await (await one.fetch(`${SITE}map/sim.blt`)).text()).toBe('0123456789'); one.open(); await new Promise((go) => setTimeout(go, 20)); const two = visit(); expect(await (await two.fetch(`${SITE}map/sim.blt`)).text()).toBe('0123456789'); expect(asked).toHaveLength(1); expect(two.progress).toMatchObject({ done: 10, total: 10 }); expect(two.waiting).toBe(false); expect(two.bytes).toBe(0);
  });
});

const m = (await import('../../scripts/marks.mjs' as string)) as { marksOf(h: string[]): Marks; stamp(h: string[], m: Marks): void; withMarks(html: string, m: Marks): string }, home = mkdtempSync(join(tmpdir(), 'marks-')); afterAll(() => rmSync(home, { recursive: true, force: true }));
describe('the marks', () => {
  const put = (f: string, t: string): void => { mkdirSync(join(home, f, '..'), { recursive: true }); writeFileSync(join(home, f), t); };
  it('change with what is in a folder, and with nothing else', () => {
    put('map/sim.blt', 'x'); put('map/tiles/0_0.blt', 'y'); put('audio/voice/a.webm', 'z'); put('index.html', '<p>'); const a = m.marksOf([home]); expect(Object.keys(a.of)).toEqual(['map/sim.blt', 'map/tiles/']); put('index.html', '<b>'); put('audio/voice/a.webm', 'w'); expect(m.marksOf([home])).toEqual(a);
    put('map/tiles/0_0.blt', 'Y'); const b = m.marksOf([home]); expect(b.of['map/sim.blt']).toBe(a.of['map/sim.blt']); expect(b.of['map/tiles/']).not.toBe(a.of['map/tiles/']); expect(b.id).not.toBe(a.id); put('map/tiles/0_1.blt', ''); expect(m.marksOf([home]).id).not.toBe(b.id);
    m.stamp([home], b); expect(JSON.parse(readFileSync(join(home, 'kept.json'), 'utf8'))).toEqual({ id: b.id });
  });
  it('stand in the page once, before anything that looks for them', () => { const h = m.withMarks(m.withMarks('<head>\n    <meta name="viewport" content="x" /><script></script></head>', V1), V2); expect(h.match(/name="kept"/g)).toHaveLength(1); expect(h).toContain(JSON.stringify(V2)); expect(h.indexOf('kept')).toBeLessThan(h.indexOf('<script')); });
  it('go by folder, and leave the voices and the records out', () => { expect(['map/sim.blt', 'map/tiles/0_0.blt', 'textures/city/alb/512/brick.ktx2', 'audio/sfx/a.webm', 'audio/voice/index.json'].map(groupOf)).toEqual(['map/sim.blt', 'map/tiles/', 'textures/city/', 'audio/sfx/', 'audio/voice/index.json']); for (const p of ['audio/voice/a.webm', 'audio/radio/x.webm', 'fonts/a.woff2', 'index.html']) expect(groupOf(p)).toBeNull(); });
});
