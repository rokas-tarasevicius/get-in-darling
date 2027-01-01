// The game as Vercel serves it: the page, the program and whatever is small, about 14 MB. Everything heavy comes from the sites on GitHub Pages (`src/contracts/sites.ts`).
// Vercel's free plan takes 100 MB at a time and pauses a site after 100 GB a month, so nothing heavy may stand there. Here is also a server that behaves like the two of them together.
import { constants, cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { gzipSync } from 'node:zlib';
import { isHost } from '../src/contracts/sites.ts';

/** Folders of `public/` that never stand on Vercel: what `Downloads` looks after, and so what may come from anywhere. */
export const HEAVY = ['map', 'models', 'textures', 'audio'];
/** Where the sites of an account on GitHub stand. */ export const pagesOf = (owner) => `https://${owner.toLowerCase()}.github.io/`;
export const isHeavy = (path) => HEAVY.some((f) => path.startsWith(`${f}/`));
/**
 * `sites.json` for a page that stands on another host than its files: every site beside ours gets its full address, and the heavy folders of our own site come from there too. `pages` is the address all those
 * sites share, `game` the name of our own among them. The special rows stay first: the first that fits a path decides.
 */
export function frontTable(sites, pages, game) {
  const at = (s) => (isHost(s) ? s : `${pages.replace(/\/+$/, '')}/${s}/`);
  return { ...Object.fromEntries(Object.entries(sites).map(([folder, to]) => [folder, typeof to === 'string' ? at(to) : to.map(at)])), ...Object.fromEntries(HEAVY.map((f) => `${f}/`).filter((f) => !(f in sites)).map((f) => [f, at(game)])) };
}

const YEAR = 'public, max-age=31536000, immutable', DAY = 'public, max-age=86400', MINUTES = 'public, max-age=600';
/**
 * `.vercel/output/config.json`, version 3 of Vercel's Build Output API. What the build has named after its contents is kept for a year; lettering and the unpacker for a day; lists for ten minutes, like everything
 * on GitHub Pages. The page itself is asked for every time (Vercel's own rule). These rules count only for files that are there: "not here" kept for a year would outlive a way back.
 * Whoever asks here for something heavy (a link in the credits, an old bookmark) is sent on.
 */
export const rules = (pages, game) => ({
  version: 3,
  routes: [
    { src: `^/(${HEAVY.join('|')})/(.*)$`, status: 307, headers: { Location: `${pages}${game}/$1/$2`, 'Access-Control-Allow-Origin': '*' } },
    { src: '^/.*$', headers: { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' }, continue: true },
    { handle: 'hit' },
    { src: '^/assets/.*$', headers: { 'Cache-Control': YEAR }, continue: true },
    { src: '^/(fonts|basis|licences)/.*$', headers: { 'Cache-Control': DAY }, continue: true },
    { src: '^/[^/]+\\.(json|txt|jpg|png|svg|webmanifest)$', headers: { 'Cache-Control': MINUTES }, continue: true },
    { handle: 'error' },
    { src: '^/.*$', status: 404, dest: '/404.html' },
  ],
});
/** What Vercel makes of a request, by those rules: enough of its routing for ours. `there(path)` says whether a file is. */
export function route({ routes }, path, there) {
  const file = path === '/' ? '/index.html' : path, headers = {}, phase = (name) => { const from = name ? routes.findIndex((r) => r.handle === name) + 1 : 0, to = routes.findIndex((r, i) => i >= from && r.handle); return name && !from ? [] : routes.slice(from, to < 0 ? undefined : to); };
  const go = (list) => { for (const r of list) { const m = new RegExp(r.src).exec(path); if (!m) continue; for (const [k, v] of Object.entries(r.headers ?? {})) headers[k.toLowerCase()] = v.replace(/\$(\d)/g, (_, n) => m[n] ?? ''); if (!r.continue) return r; } return null; };
  const early = go(phase('')); if (early?.status >= 300 && early.status < 400) return { status: early.status, headers, file: null };
  if (there(file)) { headers['cache-control'] = 'public, max-age=0, must-revalidate'; go(phase('hit')); return { status: 200, headers, file }; }
  headers['cache-control'] = 'public, max-age=0, must-revalidate'; const end = go(phase('error')); return { status: end?.status ?? 404, headers, file: end?.dest ?? null };
}

/** The page's own words for the front: it says early where the heavy files come from. */
export const early = (html, pages) => html.replace('<meta name="viewport"', `<link rel="preconnect" href="${pages.replace(/\/$/, '')}" crossorigin />\n    <meta name="viewport"`);
/**
 * Vercel counts the visits to the page (Web Analytics, switched on by the owner of the project): how many, from which site, country and kind of device, without cookies. Only the page on Vercel carries this, neither the
 * copy on GitHub nor anybody's own build. What stands behind the question mark of the address is not sent, our own test browsers are not counted, and whoever has `va-disable` in the storage of the page is not either.
 */
export const withVisits = (html) => html.replace('</head>', `  <script>
      window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
      window.va('beforeSend', function (e) { try { if (navigator.webdriver || localStorage.getItem('va-disable')) return null; } catch (_) { /* no storage, then count */ } return Object.assign({}, e, { url: e.url.split(/[?#]/)[0] }); });
    </script>
    <script defer src="/_vercel/insights/script.js"></script>
  </head>`);
/** Writes the front in the shape of Vercel's Build Output API, which our server at home reads as well. `files`: path → text or bytes. */
export function write(folder, config, files) { const out = join(folder, '.vercel/output'), put = (to, body) => { mkdirSync(join(to, '..'), { recursive: true }); writeFileSync(to, body); }; put(join(out, 'config.json'), `${JSON.stringify(config, null, 2)}\n`); for (const [f, body] of Object.entries(files)) put(join(out, 'static', f), body); return join(out, 'static'); }

/**
 * The same front as an ordinary project, for the upload: finished files and `vercel.json` with the same rules, nothing to build. With `--prebuilt` Vercel leaves its own counter of visits out (`/_vercel/insights` is
 * "not here", 31 December 2026), and with this it is there.
 */
export function ordinary(folder) {
  const from = join(folder, '.vercel/output'), to = join(folder, 'upload'), { routes, overrides = {} } = JSON.parse(readFileSync(join(from, 'config.json'), 'utf8')), first = routes.findIndex((r) => r.continue);
  const kinds = Object.entries(overrides).filter(([, o]) => o.contentType).map(([f, o]) => ({ src: `^/${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, headers: { 'Content-Type': o.contentType }, continue: true }));
  rmSync(to, { recursive: true, force: true }); cpSync(join(from, 'static'), join(to, 'static'), { recursive: true, mode: constants.COPYFILE_FICLONE });
  writeFileSync(join(to, 'vercel.json'), `${JSON.stringify({ framework: null, installCommand: '', buildCommand: '', outputDirectory: 'static', routes: [...routes.slice(0, first + 1), ...kinds, ...routes.slice(first + 1)] }, null, 2)}\n`); return to;
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' }, ZIPPED = /\.(html|js|css|json|txt|md|svg|wasm)$/;
/**
 * Serves a release at home from two addresses, as it will be: the front here, the heavy sites wherever `published` (scripts/serve.mjs) has put them. The program holds their public address, so on its way out
 * that one is changed for the one at home; nothing else is touched. `sent` and `trip` are the ones of `published`, `line` is what it returns (one slow line for both), and the front is the site "vercel".
 */
export async function fronted({ release, behind, port = 0, sent, trip, line = null, late = 0, tls = null }) {
  const made = JSON.parse(readFileSync(join(release, 'manifest.json'), 'utf8')).front; if (!made) throw new Error('This release has no front for Vercel: npm run release -- --address https://<name>.vercel.app/ --owner <login on GitHub>');
  const out = join(resolve(release), made.folder, '.vercel/output'), home = join(out, 'static'), config = JSON.parse(readFileSync(join(out, 'config.json'), 'utf8')), near = `${new URL(behind).origin}/`, moved = new Map(), swap = (t) => t.replaceAll(made.pages, near);
  const body = (file) => { let b = moved.get(file); if (!b) moved.set(file, (b = /\.(html|js|json)$/.test(file) ? Buffer.from(swap(readFileSync(file, 'utf8'))) : readFileSync(file))); return b; };
  const { doors } = await import('./serve.mjs'), server = doors(tls, late ? (q, r) => void setTimeout(() => answer(q, r), late) : (q, r) => answer(q, r)); function answer(q, r) {
    const path = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (trip?.(path.slice(1), q, r, 'vercel')) return;
    const a = route(config, path, (f) => { const at = join(home, normalize(f)); return at.startsWith(home + sep) && existsSync(at) && statSync(at).isFile(); }), head = { ...a.headers, 'access-control-allow-origin': '*' }; if (head.location) head.location = swap(head.location);
    if (!a.file) { r.writeHead(a.status, head); sent?.('vercel', path.slice(1), 0, a.status); return r.end(); }
    const at = join(home, normalize(a.file)), b = body(at), etag = `"${b.length.toString(16)}-${Math.round(statSync(at).mtimeMs).toString(16)}"`; head['content-type'] = TYPES[extname(at)] ?? 'application/octet-stream';
    if (a.status === 200) { head.etag = etag; if (q.headers['if-none-match']?.replace(/^W\//, '') === etag) { r.writeHead(304, head); sent?.('vercel', a.file.slice(1), 0, 304); return r.end(); } }
    const zip = ZIPPED.test(at) && /gzip/.test(q.headers['accept-encoding'] ?? ''), it = zip ? gzipSync(b) : b; r.writeHead(a.status, { ...head, 'content-length': it.length, ...(zip ? { 'content-encoding': 'gzip', vary: 'accept-encoding' } : {}) }); sent?.('vercel', a.file.slice(1), it.length, a.status); if (q.method === 'HEAD' || !line) r.end(q.method === 'HEAD' ? undefined : it); else { const slow = line(); slow.pipe(r); slow.end(it); }
  }
  await new Promise((ok, no) => { server.once('error', no); server.listen(port, '127.0.0.1', ok); });
  return { url: `${tls ? 'https' : 'http'}://127.0.0.1:${server.address().port}/`, stop: () => new Promise((ok) => { server.closeAllConnections(); server.close(ok); }) };
}
