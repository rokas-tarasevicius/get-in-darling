/**
 * What the browser can ask for before it has read a line of the program. One part of the program names the next, and only the last of them asks for the map: on an ordinary line that chain
 * is half a second of waiting for answers. So the page itself names all of it. The map, though, only where it has not stayed from the last visit (`src/view/core/pantry.ts`).
 * Whoever has never been here begins on Westminster Bridge: for them it names the squares of the map and the streets there as well (`src/app/opening-files.json`), behind the program and the map, and fetches the program of the workers.
 * The list names the files of a release. An ordinary build has its landmarks whole and no small files for the skyline (`PLAIN` in vite.config.ts).
 */
import { readFileSync } from 'node:fs';
import { addressOf } from '../../src/contracts/sites.ts';
import { words } from './name.mjs';

const MAP = ['map/sim/core.blt', 'map/manifest.json'];
export const early = (sites) => ({
  name: 'asked-for-early', apply: 'build',
  transformIndexHtml: { order: 'post', handler(html, { bundle }) {
    if (!bundle) return html; const all = Object.values(bundle).filter((c) => c.type === 'chunk'), by = (end) => all.find((c) => c.facadeModuleId?.replaceAll('\\', '/').endsWith(end)), files = new Set(), styles = new Set();
    const take = (c) => { if (!c || files.has(c.fileName) || c.isEntry) return; files.add(c.fileName); for (const s of c.viteMetadata?.importedCss ?? []) styles.add(s); for (const f of c.imports) take(bundle[f]); }; take(by('/src/main.ts')); const first = new Set(files); for (const end of ['/src/app/prepare.ts', '/src/story/all.ts']) take(by(end));
    const links = [...[...styles].map((f) => `<link rel="preload" as="style" crossorigin href="./${f}" />`), ...[...files].map((f) => `<link rel="modulepreload"${first.has(f) ? ' data-first' : ''} crossorigin href="./${f}" />`)].join('\n    ');
    // The address of a file beside the page stays relative; one at another host is a full one.
    const here = 'http://x/x/', address = (f) => { const a = addressOf(here, f, sites); return a.startsWith(here) ? `./${a.slice(here.length)}` : a.startsWith('http://x/') ? `../${a.slice(9)}` : a; }, at = MAP.map(address);
    const bridge = JSON.parse(readFileSync(new URL('../../src/app/opening-files.json', import.meta.url), 'utf8')).filter((f) => process.env.PLAIN || !f.startsWith('map/plain/')).map((f) => address(process.env.PLAIN ? f : f.replace('-far.glb', '.glb'))), hands = Object.keys(bundle).filter((f) => /^assets\/(worker|map-worker)-[^/]*\.js$/.test(f)).map((f) => `./${f}`);
    // Not before the part of the program is in that draws the front page, its style and its lettering: servers do not care which question is the urgent one, and sharing the line kept the buttons away for two seconds more.
    // Only for the plain address, or one that somebody else has hung his own words on: `?at=` begins elsewhere.
    const script = `<script>try{var q=location.search,s='${words().slug}',k=document.querySelector('meta[name="kept"]'),i=k&&JSON.parse(k.content).id,had=localStorage.getItem(s+'.kept'),ask=function(u,p){var l=document.createElement('link');l.rel='preload';l.as='fetch';l.crossOrigin='anonymous';if(p)l.fetchPriority=p;l.href=u;document.head.append(l)};if(!/[?&](shot|fixture)\\b/.test(q)&&(!i||had!==i)){${JSON.stringify(at)}.forEach(function(u){ask(u)});if(!had&&!localStorage.getItem(s+'.where')&&!/[?&](at|shift|ride|bot|time|month|weather|q)\\b/.test(q)){var gone=0,left=[].filter.call(document.querySelectorAll('link[data-first],link[as=style],link[as=font]'),function(l){return!performance.getEntriesByName(l.href).length}),n=left.length,go=function(){if(gone++)return;${JSON.stringify(bridge)}.forEach(function(u){ask(u,'low')});${JSON.stringify(hands)}.forEach(function(u){fetch(u,{priority:'low'}).then(function(r){return r.blob()}).catch(function(){})})};left.forEach(function(l){l.onload=l.onerror=function(){if(!--n)go()}});if(!n)go();if(!document.createElement('link').relList.supports('modulepreload'))addEventListener('load',go)}}}catch(e){}</script>`;
    return html.replace('</head>', `  ${links}\n    ${script}\n  </head>`);
  } },
});
