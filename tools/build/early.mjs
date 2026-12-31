/**
 * What the browser can ask for before it has read a line of the program. One part of the program names the next, and only the last of them asks for the map: on an ordinary line that chain
 * is half a second of waiting for answers. So the page itself names all of it. The map, though, only where it has not stayed from the last visit (`src/view/core/pantry.ts`).
 */
import { addressOf } from '../../src/contracts/sites.ts';
import { words } from './name.mjs';

const MAP = ['map/sim.blt', 'map/manifest.json'];
export const early = (sites) => ({
  name: 'asked-for-early', apply: 'build',
  transformIndexHtml: { order: 'post', handler(html, { bundle }) {
    if (!bundle) return html; const all = Object.values(bundle).filter((c) => c.type === 'chunk'), by = (end) => all.find((c) => c.facadeModuleId?.replaceAll('\\', '/').endsWith(end)), files = new Set(), styles = new Set();
    const take = (c) => { if (!c || files.has(c.fileName) || c.isEntry) return; files.add(c.fileName); for (const s of c.viteMetadata?.importedCss ?? []) styles.add(s); for (const f of c.imports) take(bundle[f]); }; for (const end of ['/src/main.ts', '/src/app/prepare.ts', '/src/story/all.ts']) take(by(end));
    const links = [...[...styles].map((f) => `<link rel="preload" as="style" crossorigin href="./${f}" />`), ...[...files].map((f) => `<link rel="modulepreload" crossorigin href="./${f}" />`)].join('\n    ');
    // The address of a file beside the page stays relative; one at another host is a full one.
    const here = 'http://x/x/', at = MAP.map((f) => { const a = addressOf(here, f, sites); return a.startsWith(here) ? `./${a.slice(here.length)}` : a.startsWith('http://x/') ? `../${a.slice(9)}` : a; });
    const script = `<script>try{var k=document.querySelector('meta[name="kept"]'),i=k&&JSON.parse(k.content).id;if(!/[?&](shot|fixture)\\b/.test(location.search)&&(!i||localStorage.getItem('${words().slug}.kept')!==i))${JSON.stringify(at)}.forEach(function(u){var l=document.createElement('link');l.rel='preload';l.as='fetch';l.crossOrigin='anonymous';l.href=u;document.head.append(l)})}catch(e){}</script>`;
    return html.replace('</head>', `  ${links}\n    ${script}\n  </head>`);
  } },
});
