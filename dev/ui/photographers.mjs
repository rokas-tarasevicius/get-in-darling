// node dev/ui/photographers.mjs <photos directory> [output.json] [--lookup]
// Archive survey records can say just “credited on the linked file”. Reuse the
// published Artist by URL. Add --lookup to check missing bylines against the
// public Commons and Geograph catalogues.
// Keep public bylines and licences only. Never publish local paths, camera metadata or coordinates.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { lookup } from './archives.mjs';

const [root, output = 'public/photographers.json'] = process.argv.slice(2).filter(arg => arg !== '--lookup');
if (!root) throw Error('Supply the photos directory');
const handles = new Set(), others = new Map();
async function read(path) {
  try { return JSON.parse(await readFile(path, 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return null; throw Error('Could not read a photograph sidecar'); }
}
async function eachFolder(path, visit, filter = () => true) {
  let folders;
  try { folders = await readdir(path, { withFileTypes: true }); }
  catch (error) { if (error.code === 'ENOENT') return; throw error; }
  for (const d of folders) if (d.isDirectory() && filter(d.name)) await visit(join(path, d.name));
}
function add(owner, provider = 'Mapillary', licence, url) {
  if (typeof owner !== 'string' || !owner.trim()) return;
  const name = owner.trim().replace(/^@/, '');
  if (/^Mapillary$/i.test(provider)) {
    if (!/^Mapillary contributors?$/i.test(name) && !/[\/@\n]/.test(name)) handles.add(name);
    return;
  }
  if (provider === 'Commons') provider = 'Wikimedia Commons';
  if (!licence || !['Wikimedia Commons', 'Geograph', 'Panoramax'].includes(provider)) throw Error('Check the photo provider and licence');
  const key = JSON.stringify([provider, name, licence]);
  if (!others.has(key)) others.set(key, { name, provider, licence, sources: new Set() });
  if (url && /^https:\/\/(?:commons\.wikimedia\.org|(?:www\.)?geograph\.org\.uk|panoramax\.xyz)\//i.test(url)) others.get(key).sources.add(url);
}
await eachFolder(root, async tile => eachFolder(tile, async front => {
  const data = await read(join(front, 'meta.json'));
  for (const p of data?.pictures ?? []) add(p.owner, p.provider, p.licence ?? data.licence, p.url);
}), name => /^-?\d+_-?\d+$/.test(name));
if (!handles.size) throw Error('No photographer handles found. Kept the existing list.');
await eachFolder(join(root, '../twin/photos'), async shot => {
  const data = await read(join(shot, 'source.json'));
  if (data) add(data.owner, data.provider, data.licence, data.url);
});
await eachFolder(join(root, '../hand'), async street => {
  const data = await read(join(street, 'street.json'));
  for (const p of data?.shots ?? []) add(p.by, p.provider, p.licence, p.url);
});
// Include the exact set of registered walls and sign observations shipped in this build.
const published = await read('public/map/fronts/sources.json');
for (const owner of Object.values(published?.photographers ?? {})) add(owner);
for (const owner of Object.keys(await read('public/textures/signs/photographs.json') ?? {})) add(owner);
const verified = new Map(), photographs = new Set();
for (const row of (await read(output)) ?? []) {
  if (typeof row !== 'object' || !row?.name || !row.licence) continue;
  for (const url of row.sources ?? []) verified.set(url, row);
}
// The named, individually licensed references are recorded in the asset list by the surveyors.
for (const a of (await read('public/credits.json')).assets) {
  if (/^https:\/\/(?:www\.)?mapillary\.com\//i.test(a.source)) {
    const profile = /\/app\/user\/([\w.-]+)/.exec(a.source);
    if (profile) add(profile[1]);
    else for (const h of a.author.replace(/^Mapillary contributors?\s+/i, '').replace(/ on Mapillary$/i, '').split(',')) {
      if (/^@?[\w.-]+$/.test(h.trim())) add(h.trim());
    }
  }
  if (!/survey|facade reference|archive comparison|street measurements|street photography/i.test(a.name) &&
    !/source imagery/i.test(a.licence)) continue;
  if (!/^https:\/\/(?:commons\.wikimedia\.org\/(?:wiki\/File:|\?curid=)|(?:www\.)?geograph\.org\.uk\/photo\/)/.test(a.source)) continue;
  photographs.add(a.source);
}
const missing = [...photographs].filter(url => !verified.has(url));
if (missing.length && process.argv.includes('--lookup')) {
  for (const [url, row] of await lookup(missing)) verified.set(url, row);
}
let pending = 0;
for (const url of photographs) {
  const row = verified.get(url);
  if (row) add(row.name, row.provider, row.licence, url);
  else pending++;
}
if (pending) console.warn('Archive photographs still needing an artist credit', pending, '— run with --lookup');
const bylines = [...others.keys()].sort().map(key => {
  const row = others.get(key);
  return { ...row, sources: [...row.sources].sort() };
});
await writeFile(output, JSON.stringify([...handles].sort().concat(bylines), null, 2) + '\n');
console.log('Mapillary handles', handles.size, 'other bylines and licences', bylines.length);
