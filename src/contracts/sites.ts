/**
 * Where the published files stand. A site on GitHub Pages holds 1 GB at the most, so heavy folders can move into further sites of the same account, which
 * are the same origin: `/get-in-darling-voices/audio/voice/…` beside `/get-in-darling/`. One table says which folder stands where (`sites.json`); it is given when the game is built
 * (`SITES=sites.json`, read in vite.config.ts), and without it everything comes from one folder. Everybody goes on naming files by their path in `public/`,
 * which they keep in the other site too. Only whoever hands out a real address asks here: `Downloads` for this thread, the city for its workers.
 *
 * Today everything stands in our own site, and the table names it: that keeps those folders off the branch with the source.
 *
 * A folder may stand in one site, or in several that share it: `"textures/skins": ["get-in-darling-streets", "get-in-darling-streets-2"]`. Then the tile in a file's name decides (for voices the ride),
 * and whoever has only the address of the folder asks `rightful` for the one of the file. A site further down the list takes its share evenly from the others, and nothing else moves. Instead of a name
 * there may be the full address of another host, `"https://files.example.org/get-in-darling/"`, if it lets other pages read its files (CORS). Pure rules, no node and no browser: the release uses them too.
 */
declare const __SITES__: Sites | undefined;
/** Folder in `public/`, with its slash, and the site that holds it: a name beside ours, an address with its slash, or several of them. */
export type Sites = Readonly<Record<string, string | readonly string[]>>;
export const SITES: Sites = typeof __SITES__ === 'undefined' ? {} : __SITES__;

/** A full address and not the name of a site beside ours. */ export const isHost = (site: string): boolean => /^https?:\/\//.test(site);
/** The table as people write it in `sites.json`, with every slash in its place. */
export function tableOf(written: Sites): Sites {
  return Object.fromEntries(Object.entries(written).map(([folder, to]) => {
    const list = [to].flat().map((s) => (isHost(s) ? `${s.replace(/\/+$/, '')}/` : s)); if (!list.length || list.some((s) => !isHost(s) && !/^[\w.-]+$/.test(s))) throw new Error(`sites.json: ${folder} needs the name of a site or a full address`);
    if (new Set(list).size < list.length) throw new Error(`sites.json: ${folder} names a site twice`); if (isHost(list[0]!) && list.some((s) => !isHost(s))) throw new Error(`sites.json: ${folder}: names of sites come before full addresses`);
    return [`${folder.replace(/\/+$/, '')}/`, list.length > 1 ? list : list[0]!];
  }));
}

/** What keeps files together: the tile they belong to, or the ride a voice speaks in. Nothing for lists and licences, which stand in the first site. */
const bundle = (name: string): string => /(?:^|\/)(-?\d+_-?\d+)(?=[-./]|$)/.exec(name)?.[1] ?? /^([^./]+)\.[^./]+\./.exec(name)?.[1] ?? '';
/** A number for some letters that has nothing to do with the numbers of similar ones. */
function dice(t: string): number { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193); h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; }
/**
 * Every site throws its own dice for a tile and the highest gets it: a further site only takes, and nothing moves between the ones that were there. The word is the one of thirty
 * with which two and three sites came out most even on the photographs of 25 December (within one in a hundred). Whoever changes it moves everything.
 */
function pick(name: string, list: readonly string[]): string { const b = bundle(name); if (!b) return list[0]!; let best = 0, most = -1; for (let i = 0; i < list.length; i++) { const d = dice(`knowledge${i}/${b}`); if (d > most) { most = d; best = i; } } return list[best]!; }

/** Every site that holds something of a folder, or of the folder this path is in. None: our own. */
export function sitesOf(path: string, sites: Sites = SITES): readonly string[] { for (const folder in sites) if (path.startsWith(folder)) return [sites[folder]!].flat(); return []; }
/** The site that holds this path, or null when it stands in our own. */
export function siteOf(path: string, sites: Sites = SITES): string | null { for (const folder in sites) if (path.startsWith(folder)) { const to = sites[folder]!; return typeof to === 'string' ? to : pick(path.slice(folder.length), to); } return null; }
const rootOf = (base: string, site: string): string => (isHost(site) ? site : new URL(`../${site}/`, base).href);
/** The full address of one of our files, or of a folder with its slash (of the first site that holds it: see `rightful`). `base` is the full address of the game's own folder. */
export function addressOf(base: string, path: string, sites: Sites = SITES): string { const site = siteOf(path, sites); return (site === null ? base : rootOf(base, site)) + path; }
/** The other way round: the path in `public/` behind a full address, wherever it stands, or null for somebody else's. */
export function pathAt(base: string, address: string, sites: Sites = SITES): string | null {
  if (address.startsWith(base)) return address.slice(base.length);
  for (const folder in sites) for (const site of [sites[folder]!].flat()) { const there = rootOf(base, site); if (address.startsWith(there + folder)) return address.slice(there.length); }
  return null;
}
/** An address made of a folder's address and a file's name, put right: at the site where that file really stands. For workers, which only know addresses. */
export function rightful(address: string, sites: Sites = SITES): string {
  for (const folder in sites) {
    const list = sites[folder]!; if (typeof list === 'string') continue; const first = list[0]!, mark = isHost(first) ? first + folder : `/${first}/${folder}`, at = isHost(first) ? (address.startsWith(mark) ? 0 : -1) : address.indexOf(mark); if (at < 0) continue;
    const name = address.slice(at + mark.length), to = pick(name, list); return isHost(to) ? to + folder + name : `${address.slice(0, at)}/${to}/${folder}${name}`;
  } return address;
}
