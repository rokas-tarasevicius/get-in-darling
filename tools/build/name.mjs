/**
 * Puts the name of the game (`name.json`) into the pages, where {{name}}, {{slug}}, {{tagline}} or {{title}} stands, and makes the list a phone reads when somebody puts the game on their home screen.
 */
import { readFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url), given = () => JSON.parse(readFileSync(new URL('name.json', root), 'utf8'));
/** Every word that may stand between double braces. */
export const words = (n = given()) => ({ name: n.name, slug: n.slug, tagline: n.tagline, title: `${n.name} · ${n.tagline.replace(/\.$/, '')}` });
export const fillIn = (text, w = words()) => text.replace(/\{\{(name|slug|tagline|title)\}\}/g, (_, k) => w[k]);
export const manifest = (w = words()) => `${JSON.stringify({
  name: w.name, short_name: w.name, description: w.tagline, lang: 'en-GB', start_url: './', scope: './', id: './', display: 'fullscreen', display_override: ['fullscreen', 'standalone'], orientation: 'any',
  background_color: '#0b0d10', theme_color: '#0b0d10', categories: ['games', 'entertainment'],
  icons: [{ src: './cab.svg', sizes: 'any', type: 'image/svg+xml' }, { src: './cab-192.png', sizes: '192x192', type: 'image/png' }, { src: './cab-512.png', sizes: '512x512', type: 'image/png' }, { src: './cab-512-safe.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
}, null, 2)}\n`;
const FILE = 'cab.webmanifest';
export const named = () => ({
  name: 'name-of-the-game',
  transformIndexHtml: { order: 'pre', handler: (html) => fillIn(html) },
  configureServer(server) { server.middlewares.use((q, r, next) => { if (q.url?.split('?')[0].endsWith(`/${FILE}`)) { r.setHeader('content-type', 'application/manifest+json'); r.end(manifest()); } else next(); }); },
  generateBundle() { this.emitFile({ type: 'asset', fileName: FILE, source: manifest() }); },
});
