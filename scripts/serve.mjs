// Serves the built game the way GitHub Pages will: plain files, from a sub-folder, with nothing else at the root. Several sites of one account share an address, as they do there.
//   npm run serve [-- --port 4180]                 dist/, after `npm run build`
//   npm run serve -- --release /tmp/bl-release      everything `npm run release` has made
//   … --mbit 20 [--trip 40]                       a slower line, and the milliseconds an answer takes to come back
//   … --front 1            the same with the page from an address of its own, as on Vercel (only for a release made for one)
//   … --missing get-in-darling-voices   … --dead get-in-darling-streets   … --slow get-in-darling-streets=3000      a site that is not there, never answers, or takes its time
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createSecureServer } from 'node:http2';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Readable, Transform } from 'node:stream';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { words as called } from '../tools/build/name.mjs';
import { fronted } from './front.mjs';

const root = fileURLToPath(new URL('../dist', import.meta.url)), GAME = called().slug;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.ktx2': 'image/ktx2', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.webm': 'video/webm', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.wasm': 'application/wasm' }, /* What Pages packs on the way out: seen in its answers on 25 and 30 December 2026. Pictures and sound go as they are. It says how long the packed file is, which for a dense one is more than the file itself: the game has stumbled over that. */ ZIPPED = /\.(html|js|css|json|txt|md|svg|glb|wasm|blt|bin)$/;

/**
 * One line for everything that is sent, as somebody at home has it: `mbit` megabits a second for all files together, whoever asks for them. Chrome's own slow line
 * (`Network.emulateNetworkConditions`) leaves out what workers fetch, and that made slow starts look twice as fast as they are.
 */
export function wire(mbit) {
  let free = 0; const PIECE = 16384;
  return () => new Transform({ highWaterMark: PIECE, async transform(d, _, done) {
    for (let i = 0; i < d.length; i += PIECE) { const p = d.subarray(i, i + PIECE), now = performance.now(); free = Math.max(free, now - 5) + (p.length * 8) / (mbit * 1000); if (free > now + 2) await new Promise((go) => setTimeout(go, free - now)); if (this.destroyed) return; this.push(p); } done();
  } });
}

/**
 * A server of one kind or the other: plain, or with `tls` (`{ key, cert }`) one that speaks HTTP/2 like Pages and Vercel do. Plain ones get six lines from a browser and no more, and with hundreds
 * of small files that alone makes a start look seconds slower than it is.
 */
export function doors(tls, answer) {
  if (!tls) return createServer(answer); const server = createSecureServer({ ...tls, allowHTTP1: true }, answer), open = new Set(); server.on('session', (s) => { open.add(s); s.on('close', () => open.delete(s)); }); server.on('sessionError', () => undefined); server.closeAllConnections = () => { for (const s of open) s.destroy(); }; return server;
}

/** Pages says of every file that it is as old as the last time its site was published. */ const PUBLISHED = new Date().toUTCString();

/** Site by name → the folder it serves, for a folder made by `npm run release`. */
export const sitesOf = (out) => Object.fromEntries(Object.entries(JSON.parse(readFileSync(join(out, 'manifest.json'), 'utf8')).sites).map(([name, s]) => [name, join(resolve(out), s.folder, 'site')]));

/**
 * `sites`: folder by site name. `trip(path, request, response, site)` may answer a request itself, for playing out bad connections; it returns true when it has.
 * `sent(site, path, bytes, status)` hears what went over the wire, headers left out. Resolves to the address of the game and a way to stop.
 */
export async function published({ port = 0, folder = root, sites = { [GAME]: folder }, trip, sent, age = 600, mbit = 0, late = mbit ? 40 : 0, tls = null } = {}) {
  if (!existsSync(join(sites[GAME], 'index.html'))) throw new Error('Nothing is built yet: npm run build');
  const line = mbit ? wire(mbit) : null, server = doors(tls, late ? (q, r) => void setTimeout(() => answer(q, r), late) : (q, r) => answer(q, r)); async function answer(q, r) {
    const path = decodeURIComponent(new URL(q.url, 'http://x').pathname), [, site, ...rest] = path.split('/'), home = Object.hasOwn(sites, site) ? sites[site] : null, inside = rest.join('/') || 'index.html';
    const missing = () => { const page = home && join(home, '404.html'); r.writeHead(404, { 'content-type': 'text/html; charset=utf-8', 'access-control-allow-origin': '*' }); r.end(page && existsSync(page) ? readFileSync(page) : '<h1>404</h1>'); sent?.(site, inside, 0, 404); };
    if (!home) return missing(); if (path === `/${site}`) { r.writeHead(301, { location: `/${site}/` }); return r.end(); }
    if (trip?.(inside, q, r, site)) return; const file = join(home, normalize(inside));
    if (!file.startsWith(home + sep) || !existsSync(file) || !statSync(file).isFile()) return missing();
    const { size, mtimeMs } = statSync(file), etag = `"${size.toString(16)}-${Math.round(mtimeMs).toString(16)}"`, head = { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': `max-age=${age}`, etag, 'last-modified': PUBLISHED, 'access-control-allow-origin': '*' };
    if (q.headers['if-none-match']?.replace(/^W\//, '') === etag) { r.writeHead(304, head); sent?.(site, inside, 0, 304); return r.end(); }
    const zip = ZIPPED.test(file) && /gzip/.test(q.headers['accept-encoding'] ?? ''), whole = zip ? await promisify(gzip)(readFileSync(file)) : null; r.writeHead(200, { ...head, 'content-length': whole?.length ?? size, ...(zip ? { 'content-encoding': 'gzip', vary: 'accept-encoding' } : {}) });
    if (q.method === 'HEAD') return r.end(); const s = whole ? Readable.from([whole]) : createReadStream(file), out = line ? s.pipe(line()) : s; let n = 0; out.on('data', (d) => { n += d.length; }); s.on('error', () => r.destroy()); r.on('close', () => sent?.(site, inside, n, 200)); out.pipe(r);
  }
  await new Promise((ok, no) => { server.once('error', no); server.listen(port, '127.0.0.1', ok); });
  return { url: `${tls ? 'https' : 'http'}://127.0.0.1:${server.address().port}/${GAME}/`, /** For another server that shares it (scripts/front.mjs). */ line, stop: () => new Promise((ok) => { server.closeAllConnections(); server.close(ok); }) };
}

/** Bad days, by the names of the options above. */
export function weather({ missing, dead, slow } = {}) {
  const [late, ms] = (slow ?? '').split('='), held = new WeakSet();
  return (inside, q, r, site) => {
    if (missing && site === missing) { r.writeHead(404, { 'content-type': 'text/html' }); r.end('<h1>404</h1>'); return true; }
    if (dead && site === dead) return true; // and nobody ever says a word
    if (slow && site === late && !held.has(q)) { held.add(q); setTimeout(() => q.socket.server.emit('request', q, r), Number(ms)); return true; } return false;
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const o = {}; process.argv.slice(2).forEach((a, i, all) => { if (a.startsWith('--')) o[a.slice(2)] = all[i + 1]; });
  /* Not waited for at the top: front.mjs takes `doors` from this file, and would wait for it to be read to the end. */ void (async () => { const s = await published({ port: Number(o.port ?? 4180), ...(o.release ? { sites: sitesOf(o.release) } : {}), trip: weather(o), mbit: Number(o.mbit ?? 0), ...(o.trip ? { late: Number(o.trip) } : {}) }); console.log(`The published game: ${s.url}`); if (o.front) console.log(`The page as Vercel serves it: ${(await fronted({ release: o.release, behind: s.url, port: Number(o.port ?? 4180) + 1, line: s.line, trip: weather(o) })).url}`); })();
}
