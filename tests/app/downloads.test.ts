import { describe, expect, it } from 'vitest';
import { Downloads } from '../../src/app/downloads';
import { firstTiles } from '../../src/app/tiles';
import { TILE, type MapManifest } from '../../src/contracts';

const BASE = 'https://cab.example/get-in-darling/', soon = (ms = 0): Promise<void> => new Promise((go) => setTimeout(go, ms));
/** A server that answers when told to, and writes down who asked in which order. */
function line(sizes: Record<string, number>, answer: (path: string, n: number, signal?: AbortSignal | null) => Response | Promise<Response> | null = () => null) {
  const asked: string[] = [], tries = new Map<string, number>(), open = new Map<string, () => void>(); let slow = false;
  const fake = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input).replace(BASE, ''), n = (tries.get(path) ?? 0) + 1; tries.set(path, n); asked.push(path); const own = answer(path, n, init?.signal); if (own) return own;
    if (slow) await new Promise<void>((go, no) => { open.set(path, go); init?.signal?.addEventListener('abort', () => no(new DOMException('gone', 'AbortError'))); });
    return new Response(new Uint8Array(sizes[path] ?? 1), { headers: { 'content-type': 'image/webp', 'content-length': String(sizes[path] ?? 1) } });
  }) as typeof fetch;
  return { fake, asked, tries, slow: () => { slow = true; }, let: async (path: string) => { open.get(path)!(); open.delete(path); await soon(2); }, going: () => [...open.keys()] };
}
const wanted = (sizes: Record<string, number>) => Object.entries(sizes).map(([path, bytes]) => ({ path, bytes }));

describe('downloads', () => {
  it('counts the bytes that have really come and never goes backwards', async () => {
    const need = { 'map/sim.blt': 800, 'textures/a.webp': 200 }, l = line({ ...need, 'map/tiles/0_0.blt': 1000 }), d = new Downloads({ base: BASE, fetch: l.fake }); d.expect('Map', wanted(need)); const seen: number[] = []; d.onChange(() => seen.push(d.share));
    expect(d.progress).toMatchObject({ done: 0, total: 1000, label: 'Map' }); await d.fetch(`${BASE}map/sim.blt`); expect(d.progress.done).toBe(800);
    d.expect('Streets', [{ path: 'map/tiles/0_0.blt', bytes: 1000 }]); expect(d.progress.total).toBe(2000); expect(d.share).toBe(0.8); await d.fetch(`${BASE}textures/a.webp`); await d.fetch(`${BASE}map/tiles/0_0.blt`); expect(d.share).toBe(1); expect(d.waiting).toBe(false); for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeGreaterThanOrEqual(seen[i - 1]);
  });
  it('never waits for something that nobody asks for', async () => {
    const l = line({}), d = new Downloads({ base: BASE, fetch: l.fake }), done = d.expect('Map', wanted({ 'map/sim.blt': 10, 'map/far.blt': 90 })); await d.fetch(`${BASE}map/sim.blt`); expect(d.waiting).toBe(true); done(); expect(d.waiting).toBe(false); expect(d.share).toBe(1); await d.arrived();
    d.expect('More', wanted({ 'textures/x.webp': 5 })); expect(d.waiting).toBe(true); d.enough(); await d.arrived();
  });
  it('keeps the line for what is needed until the wheels turn, and then goes by what matters soonest', async () => {
    const l = line({}); l.slow(); const d = new Downloads({ base: BASE, fetch: l.fake }); d.expect('Map', wanted({ 'map/sim.blt': 1, 'textures/a.webp': 1 })); d.rank = (p) => (p.startsWith('map/') ? 0 : 1);
    const ask = (p: string): void => void d.fetch(BASE + p).catch(() => undefined); ask('models/later.glb'); ask('textures/a.webp'); ask('map/sim.blt'); await soon(2); expect(l.asked).toEqual(['textures/a.webp', 'map/sim.blt']);
    await l.let('map/sim.blt'); await l.let('textures/a.webp'); expect(l.asked).toHaveLength(2); d.rank = (p) => (p === 'audio/first.webm' ? 0 : 5); for (let i = 0; i < 9; i++) ask(`models/m${i}.glb`); ask('audio/first.webm'); d.open(); await soon(2); expect(l.asked[2]).toBe('audio/first.webm'); expect(l.going()).toHaveLength(5);
  });
  it('fetches the city further off with what the line has left over, and never waits for it', async () => {
    const l = line({}, (path) => (path.includes('none') ? new Response('', { status: 404 }) : null)), d = new Downloads({ base: BASE, fetch: l.fake, now: () => 0 }); d.expect('Map', wanted({ 'map/sim.blt': 1 })); await d.fetch(`${BASE}map/sim.blt`);
    void d.fetch(`${BASE}audio/later.webm`); expect((await d.fetch(`${BASE}map/tiles/2_-8.blt`)).ok).toBe(true); expect((await d.fetch(`${BASE}models/landmarks/brunswick.glb`)).ok).toBe(true); expect((await d.fetch(`${BASE}map/beyond/none.blt`)).status).toBe(404); expect(d.progress.trouble).toBeNull(); expect(l.asked).toEqual(['map/sim.blt', 'map/tiles/2_-8.blt', 'models/landmarks/brunswick.glb', 'map/beyond/none.blt']);
  });
  it('gives the city further off two lines at most, after everything that is needed, and starts without it', async () => {
    const l = line({}); l.slow(); const d = new Downloads({ base: BASE, fetch: l.fake, now: () => 0 }), first = ['map/tiles/0_0.blt', 'models/landmarks/eros.glb', 'models/people/a.glb', 'audio/rain.webm', 'textures/a.webp', 'textures/b.webp'], far = ['map/plain/9_9.blt', 'map/tiles/3_3.blt', 'models/landmarks/shard.glb'];
    d.expect('Street', wanted(Object.fromEntries(first.map((p) => [p, 1])))); for (const p of [...far, ...first]) void d.fetch(BASE + p).catch(() => undefined); await soon(2); expect(l.asked).toEqual([...far.slice(0, 2), ...first.slice(0, 3)]);
    for (const p of far.slice(0, 2)) await l.let(p); expect(l.asked.slice(5)).toEqual(first.slice(3, 5)); await l.let('map/tiles/0_0.blt'); expect(l.asked.at(-1)).toBe('textures/b.webp'); for (const p of first.slice(1)) await l.let(p); expect(l.going()).toEqual(['models/landmarks/shard.glb']); await d.arrived(); expect(d.waiting).toBe(false);
  });
  it('has as many small files on their way as make up a large one, where all questions share a line, and leaves most of it to the map', async () => {
    const l = line({}); l.slow(); const d = new Downloads({ base: BASE, fetch: l.fake, wide: true, now: () => 0 }), small = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`map/tiles/${i}_0.blt`, 50_000])), big = { 'models/a.glb': 900_000, 'models/b.glb': 900_000 }; d.rank = (p) => (p === 'map/sim.blt' ? 0 : p.startsWith('map/') ? 1 : 2);
    d.expect('Street', wanted({ 'map/sim.blt': 8e6, ...small, ...big })); for (const p of ['map/sim.blt', ...Object.keys(small), ...Object.keys(big)]) void d.fetch(BASE + p).catch(() => undefined); await soon(2); expect(l.asked).toEqual(['map/sim.blt', ...Object.keys(small).slice(0, 5)]);
    await l.let('map/sim.blt'); expect(l.going()).toHaveLength(20); while (l.asked.length < 43) { const [p] = l.going(); await l.let(p!); expect(l.going().length).toBeLessThanOrEqual(24); } d.open(); await soon(2); expect(l.asked).toHaveLength(43);
  });
  it('counts and waits for what was asked for before anybody said that it is needed', async () => {
    const l = line({ 'models/a.glb': 40 }); l.slow(); const d = new Downloads({ base: BASE, fetch: l.fake, now: () => 0 }), got = d.fetch(`${BASE}models/a.glb`); await soon(2); expect(l.asked).toEqual([]); const done = d.expect('Cab', wanted({ 'models/a.glb': 40 })); await soon(2); expect(l.asked).toEqual(['models/a.glb']); done(); expect(d.waiting).toBe(true); await l.let('models/a.glb'); await got; expect(d.progress).toMatchObject({ done: 40, total: 40 }); expect(d.waiting).toBe(false);
  });
  it('lets something else through in the end, in case somebody is waiting for it', async () => {
    let now = 0; const l = line({}), d = new Downloads({ base: BASE, fetch: l.fake, now: () => now }); d.expect('Map', wanted({ 'map/sim.blt': 1 })); let got = false; void d.fetch(`${BASE}models/odd.glb`).then(() => { got = true; }); await soon(5); expect(got).toBe(false); now = 7000; await soon(700); expect(got).toBe(true);
  });
  it('tries again until it comes, says what is wrong, and hurries when the connection is back', async () => {
    const l = line({}, (path, n) => (n < 4 ? Promise.reject(new TypeError('Failed to fetch')) : null)), d = new Downloads({ base: BASE, fetch: l.fake, pause: () => 60, online: () => false }); d.expect('Map', wanted({ 'map/sim.blt': 5 })); const p = d.fetch(`${BASE}map/sim.blt`);
    await soon(5); expect(d.progress.trouble).toBeNull(); d.retryNow(); await soon(5); expect(d.progress.trouble).toBe('offline'); d.retryNow(); await soon(5); d.retryNow(); expect((await p).ok).toBe(true); expect(l.tries.get('map/sim.blt')).toBe(4); expect(d.progress.trouble).toBeNull();
  });
  it('hangs up on a line that has gone quiet, and on a file that was cut short', async () => {
    const l = line({}, (path, n, signal) => (n > 1 ? null : path.includes('quiet') ? new Response(new ReadableStream({ start: (c) => { c.enqueue(new Uint8Array(3)); signal!.addEventListener('abort', () => c.error(new DOMException('gone', 'AbortError'))); } })) : new Response(new Uint8Array(3), { headers: { 'content-length': '9' } })));
    const d = new Downloads({ base: BASE, fetch: l.fake, quiet: 0.03, pause: () => 0.001 }); d.expect('Map', wanted({ 'map/quiet.blt': 1, 'map/short.blt': 1 })); await Promise.all([d.fetch(`${BASE}map/quiet.blt`), d.fetch(`${BASE}map/short.blt`)]); expect(l.tries.get('map/quiet.blt')).toBe(2); expect(l.tries.get('map/short.blt')).toBe(2);
  });
  it('takes a file from another address that packing has made a few bytes longer, and still notices one that was cut short', async () => {
    // GitHub Pages sends map/tiles/-1_-4.blt, 80921 bytes, as 80964 packed ones, and a page on Vercel cannot see that they are packed.
    const far = (bytes: number, promised: number): Response => Object.defineProperty(new Response(new Uint8Array(bytes), { headers: { 'content-length': `${promised}` } }), 'type', { value: 'cors' });
    const l = line({}, (path, n) => (path.includes('packed') ? far(80921, 80964) : far(n > 1 ? 80921 : 70000, 80921))), d = new Downloads({ base: BASE, fetch: l.fake, pause: () => 0.001 }); d.expect('Map', wanted({ 'map/packed.blt': 1, 'map/short.blt': 1 }));
    await Promise.all([d.fetch(`${BASE}map/packed.blt`), d.fetch(`${BASE}map/short.blt`)]); expect(l.tries.get('map/packed.blt')).toBe(1); expect(l.tries.get('map/short.blt')).toBe(2);
  });
  it('gives up on what nobody needs, and passes on a plain 404', async () => {
    const l = line({}, (path) => (path.includes('gone') ? new Response('', { status: 404 }) : Promise.reject(new TypeError('no')))), d = new Downloads({ base: BASE, fetch: l.fake, pause: () => 0.001 }); d.open(); expect((await d.fetch(`${BASE}models/gone.glb`)).status).toBe(404); await expect(d.fetch(`${BASE}models/broken.glb`)).rejects.toThrow('no'); expect(l.tries.get('models/broken.glb')).toBe(4);
  });
  it('goes on asking for a street as long as nothing at all gets through, and says that the line is dead', async () => {
    let dead = true; const l = line({}, (path) => (dead || path.includes('bad') ? Promise.reject(new TypeError('no')) : null)), d = new Downloads({ base: BASE, fetch: l.fake, pause: () => 0.001 }); d.open(); expect(d.dead).toBe(false); let came = false;
    const street = d.fetch(`${BASE}map/tiles/3_3.blt`).then((r) => { came = r.ok; }), picture = d.fetch(`${BASE}textures/x.webp`).catch(() => 'given up'); expect(await picture).toBe('given up'); await soon(40); expect(l.tries.get('map/tiles/3_3.blt')).toBeGreaterThan(6); expect([came, d.dead]).toEqual([false, true]);
    dead = false; await street; expect([came, d.dead]).toEqual([true, false]);
    // One bad file on a good line is given up on.
    const bad = d.fetch(`${BASE}map/tiles/bad.blt`).catch(() => 'given up'); for (let i = 0; i < 12; i++) { await d.fetch(`${BASE}audio/${i}.webm`); await soon(3); } expect(await bad).toBe('given up');
  });
  it('downloads a thing once for two people, and once for whoever fetched it ahead of time', async () => {
    const l = line({ 'textures/a.webp': 7 }), d = new Downloads({ base: BASE, fetch: l.fake }); d.expect('x', wanted({ 'textures/a.webp': 7, 'textures/b.webp': 1 })); const [a, b] = await Promise.all([d.fetch(`${BASE}textures/a.webp`), d.fetch(`${BASE}textures/a.webp`)]); expect((await a.arrayBuffer()).byteLength + (await b.arrayBuffer()).byteLength).toBe(14); expect(l.asked).toHaveLength(1);
    await d.warm(['textures/b.webp']); const r = await d.fetch(`${BASE}textures/b.webp`); expect(r.headers.get('content-type')).toBe('image/webp'); expect(l.asked).toHaveLength(2);
  });
  it('fetches a heavy folder from the site it stands in, whoever asks and however', async () => {
    const sites = { 'textures/skins/': 'get-in-darling-streets', 'audio/voice/': 'get-in-darling-voices' }, there = 'https://cab.example/get-in-darling-streets/textures/skins/a%20b.ktx2?v=1', l = line({}), d = new Downloads({ base: BASE, fetch: ((i: RequestInfo | URL, o?: RequestInit) => l.fake(i instanceof Request ? i.url : i, o)) as typeof fetch, sites }); d.open();
    expect(d.pathOf(`${BASE}textures/skins/a%20b.ktx2`)).toBe('textures/skins/a b.ktx2'); expect(d.pathOf(there)).toBe('textures/skins/a b.ktx2'); expect(d.pathOf('https://cab.example/get-in-darling-streets/README.md')).toBeNull(); expect(d.pathOf('https://cab.example/get-in-darling-voices/textures/skins/x')).toBeNull();
    await d.fetch(`${BASE}textures/skins/a%20b.ktx2?v=1`); await d.fetch(there); await d.fetch(new Request(`${BASE}textures/skins/a%20b.ktx2?v=1`)); expect(l.asked).toEqual([there, there, there]); await d.fetch(`${BASE}textures/city/x.webp`); await d.fetch(`${BASE}audio/voice/index.json`); expect(l.asked.slice(3)).toEqual(['textures/city/x.webp', 'https://cab.example/get-in-darling-voices/audio/voice/index.json']);
  });
  it('gives a site that does not answer one line, and the game the others', async () => {
    const sites = { 'textures/skins/': 'get-in-darling-streets' }, l = line({}, (p) => (p.includes('get-in-darling-streets') ? new Promise<Response>(() => undefined) : null)), d = new Downloads({ base: BASE, fetch: l.fake, sites, quiet: 9 }); d.open(); d.rank = (p) => (p.startsWith('textures/skins') ? 0 : 1);
    for (let i = 0; i < 8; i++) void d.fetch(`${BASE}textures/skins/${i}.ktx2`); await Promise.all([0, 1, 2, 3, 4, 5].map((i) => d.fetch(`${BASE}map/tiles/${i}_0.blt`))); expect(l.asked.filter((p) => p.includes('skins'))).toHaveLength(1); expect(l.asked.filter((p) => p.startsWith('map/'))).toHaveLength(6);
  });
  it('leaves alone what is not ours', async () => { const l = line({}), d = new Downloads({ base: BASE, fetch: l.fake }); expect(d.pathOf('https://elsewhere.example/map/x')).toBeNull(); expect(d.pathOf(`${BASE}assets/index.js`)).toBeNull(); expect(d.pathOf('map/sim.blt?x=1')).toBe('map/sim.blt'); await d.fetch(`${BASE}assets/index.js`); expect(d.bytes).toBe(0); });
});

it('finds the first streets and the ones whose walls stand against them, nearest first', () => {
  const tiles = []; for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) tiles.push({ i, j, bytes: 1, buildings: 0 }); const m = { tiles } as unknown as MapManifest;
  const mid = firstTiles(m, TILE / 2, TILE / 2, 100); expect(mid.filter((t) => t.near)).toHaveLength(1); expect(mid).toHaveLength(9); expect(mid[0].path).toBe('map/tiles/0_0.blt');
  const corner = firstTiles(m, 5, 5, 100); expect(corner.filter((t) => t.near)).toHaveLength(4); expect(corner).toHaveLength(16); expect(firstTiles(m, 99999, 0, 100)).toEqual([]);
});
