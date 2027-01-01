// Whose is it? Every published file and the credits it rests on, and every credit and what rests on it. `npm run rights` prints what is wrong.
//   npm run rights              faults only
//   npm run rights -- --files   every kind of file with its licence and how many credits it has
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), json = (f) => JSON.parse(readFileSync(f, 'utf8'));
export const walk = (dir, at = '') => readdirSync(join(dir, at), { withFileTypes: true }).filter((e) => e.name !== '.DS_Store').flatMap((e) => (e.isDirectory() ? walk(dir, join(at, e.name)) : [join(at, e.name)]));

/** Licences that may be in the game, and the address of their text. */
export const LICENCES = {
  'CC0 1.0': 'https://creativecommons.org/publicdomain/zero/1.0/', 'Public domain': null, 'CC BY 2.0': 'https://creativecommons.org/licenses/by/2.0/', 'CC BY 3.0': 'https://creativecommons.org/licenses/by/3.0/', 'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
  'CC BY-SA 2.0': 'https://creativecommons.org/licenses/by-sa/2.0/', 'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/', 'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/', 'MIT': 'https://opensource.org/license/mit', 'ISC': 'https://opensource.org/license/isc-license-txt',
  'BSD-3-Clause': 'https://opensource.org/license/bsd-3-clause', 'Apache-2.0': 'https://www.apache.org/licenses/LICENSE-2.0', 'OFL-1.1': 'https://openfontlicense.org/', 'ODbL 1.0': 'https://opendatacommons.org/licenses/odbl/1-0/', 'Open Government Licence v3.0': 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/', 'CDLA Permissive 2.0': 'https://cdla.dev/permissive-2-0/',
  'Ours': null,
};
/** The same licence is written in several ways in the credits. */
export function licenceOf(words) {
  const w = words.replace(/\s*\(source imagery\)$/, '').replace(/^CC-BY(-SA)?-/, (_, sa) => `CC BY${sa ?? ''} `).replace(/^CC0(-1\.0)?$/, 'CC0 1.0');
  if (/^(Original|Own work|Own drawings)/.test(w)) return 'Ours'; return w in LICENCES ? w : null;
}

/** Which model each vehicle was made from (`tools/assets/vehicles/adapt`). The others are built from nothing by our own scripts. */
const VEHICLES = {
  suv: /Hyundai Tucson/, crossover: /Mini Countryman/, offroad: /Dacia/, police: /Audi Q7/, hatch: /NISSAN MICRA/, saloon: /Volvo S90/, compact: /Fiat 500 Abarth/, ev: /Honda E/, estate: /SHC MC Free/, van: /Fiat Ducato/,
  luton: /CARLA Sprinter/, ambulance: /CARLA Sprinter/, lorry: /CARLA European_HGV/, 'bin-lorry': /CARLA European_HGV/, fire: /CARLA Firetruck/,
};
/** Libraries that ship inside the game, as they are called in the credits. */
const CODE = { three: 'three.js', preact: 'Preact', '@preact/signals': 'Preact Signals', inkjs: 'inkjs', earcut: 'earcut' };
const OWN_VEHICLES = ['cab', 'bus', 'taxi', 'taxi-old', 'cycle', 'ebike', 'moped'];
/** Scans inside our own materials (`tools/assets/textures`, `tools/assets/trees`). */
const YELLOW = /^Brown Brick 02/, OLD_RED = /^Brick 4/, PRESSED = /^Red Brick/, SOOTY = /^Brick Wall 005/, PLASTER = /^Painted Plaster Wall/, GRANITE = /^Granite 002 A/;
const SCANS = {
  concrete: [/^Concrete 047/], grass: [/^Grass 001/, /^Grass 004/], gravel: [/^Gravel 022/], bark: [/^Japanese Sycamore/], asphalt: [/^Asphalt Pit Lane/], 'asphalt-old': [/^Asphalt 02/], 'footway-asphalt': [/^Asphalt 04/],
  'brick-stock': [YELLOW, OLD_RED, SOOTY], 'brick-dark': [YELLOW, OLD_RED, SOOTY], 'brick-red': [OLD_RED, PRESSED], 'brick-modern': [PRESSED, OLD_RED], 'brick-painted': [YELLOW, OLD_RED, PLASTER],
  stucco: [PLASTER], 'stone-ashlar': [PLASTER], 'stone-smooth': [PLASTER], yorkstone: [/^Sandstone Cracks/], granite: [GRANITE], kerb: [GRANITE], 'granite-plaza': [GRANITE], setts: [/^Granite 005 A/],
};
/** Pictures that measured something, or tools that helped: what came of them is in the measurements, not in a file of their own. */
const measured = (c) => /^London signs — (business address cross-checks|shopfront observations)|^YOLOX/.test(c.name) || (/(mapillary\.com|geograph\.org\.uk|commons\.wikimedia\.org|panoramax\.xyz)\//.test(c.source) && !/^Sound|^London signs — /.test(c.name));
/** Things that are not in `public/`, but in the code. */
const IN_CODE = [[/^Mapillary logo/, 'src/ui/screens/mapillary.svg']];
/** Folders that the public source leaves out: they stand with the finished game only (sites.json). Their credits stay. */
const ELSEWHERE = [['textures/skins/', /^House fronts from street photographs/], ['textures/floor/', /\broads?\b.*photograph|photographed road/i], ['audio/voice/', /^(The voices are performed|All voices are synthetic)/]];
/** Only in the workshop pages under `dev/`, never in the game. */
const WORKSHOP = /contact sheets|cab workshop/i;

export function rights({ pub = join(root, 'public'), tools = join(root, 'tools'), content = join(root, 'content') } = {}) {
  const credits = json(join(pub, 'credits.json')).assets, files = walk(pub), have = new Set(files), faults = [], claimed = new Set(), out = new Map();
  const fault = (t) => faults.push(t), find = (test) => credits.flatMap((c, i) => (test(c) ? [i] : []));
  /** `file` rests on every credit that one of `tests` finds, and each of them has to find one. */
  const claim = (file, licence, ...tests) => {
    const got = new Set(); for (const t of tests) { const found = find(t instanceof RegExp ? (c) => t.test(c.name) : t); if (!found.length) fault(`${file}: no credit for ${t instanceof RegExp ? t.source : 'its source'}`); for (const i of found) { got.add(i); claimed.add(i); } }
    out.set(file, { licence, credits: [...got] });
  };
  const ours = (file) => out.set(file, { licence: 'Ours', credits: [] }), notice = (file, text) => { if (!have.has(text)) fault(`${file}: its licence text ${text} is missing`); }, text = (f) => (have.has(f) ? readFileSync(join(pub, f), 'utf8') : '');

  for (const c of credits) {
    if (!c.name || !c.author || !c.source || !c.licence) fault(`credits.json: "${c.name ?? c.source}" is not complete`); else if (!licenceOf(c.licence)) fault(`credits.json: "${c.name}" has a licence we do not know: ${c.licence}`);
    if (c.notice && /^[\w-]+\/[\w./-]+\.(txt|md|json)$/.test(c.notice) && !have.has(c.notice)) fault(`credits.json: "${c.name}" points to ${c.notice}, which is not there`);
  }

  // ---- Whose photographs: every name in a file made from them has to be on the page of photographers.
  const names = new Set([...(have.has('textures/signs/photographs.json') ? Object.keys(json(join(pub, 'textures/signs/photographs.json'))) : []), ...json(join(pub, 'photographers.json')).map((p) => (typeof p === 'string' ? p : p.name)),
    ...credits.filter((c) => /mapillary\.com\//.test(c.source)).flatMap((c) => c.author.replace(/^Mapillary contributors?\s+/i, '').replace(/ on Mapillary$/i, '').split(',').map((n) => n.trim().replace(/^@/, '')))]);
  const named = (file, who) => { for (const n of who) if (!names.has(n)) fault(`${file}: the photographer ${n} is not in photographers.json`); };

  // ---- Read off photographs, but not in public/: station entrances and junctions.
  const stations = join(content, 'stations.json'), junctions = join(tools, 'map/junctions');
  for (const [file, who, test] of [...(existsSync(stations) ? [['content/stations.json', new Set(json(stations).entrances.flatMap((e) => e.by ?? [])), /^Station entrances/]] : []), ...(existsSync(junctions) ? readdirSync(junctions).filter((f) => f.endsWith('.json')).map((f) => [`tools/map/junctions/${f}`, json(join(junctions, f)).by ?? [], /^Road junctions/]) : [])]) { named(file, who); const found = find((c) => test.test(c.name)); if (!found.length) fault(`${file}: no credit for ${test.source}`); found.forEach((i) => claimed.add(i)); }

  // ---- Fonts: the licence file beside them says which is which.
  const plain = text('fonts/OFL.txt').split(/\n\s*\n/).map((b) => { const f = /files:\s*(.+)/.exec(b); return f && { name: b.trim().split('\n')[0].trim(), files: f[1].split(',').map((x) => x.trim()) }; }).filter(Boolean), signs = new Map([...text('fonts/signs/LICENSES.txt').matchAll(/^(\S+\.woff2)\s+\((BL [^)]+)\)/gm)].map((m) => [m[1], m[2]]));
  // ---- Sounds: the code that makes each one says which recordings it cuts from.
  const sounds = soundsFrom(tools), recordings = existsSync(join(tools, 'audio/sources.json')) ? new Map(json(join(tools, 'audio/sources.json')).map((s) => [s.file, s.page])) : new Map();
  const pages = new Map(); // pictures of walls and road, by the list that names them
  for (const kind of ['skins', 'floor']) for (const f of files.filter((x) => x.startsWith(`textures/${kind}/`) && x.endsWith('.json') && !x.endsWith('index.json'))) {
    const j = json(join(pub, f)); if (!j.by?.length) fault(`${f}: does not say whose photographs it is made of`); named(f, j.by ?? []); for (const p of j.pages) for (const n of [p.file, p.half]) pages.set(`textures/${kind}/${n}`, f); if (j.trust) pages.set(`textures/${kind}/${j.trust}`, f);
  }
  for (const [p, f] of pages) if (!have.has(p)) fault(`${f}: names ${p}, which is not there`);

  for (const f of files) {
    const base = f.split('/').at(-1), id = base.replace(/\.\w+$/, ''); let m;
    if (/^(credits|photographers)\.json$|^licences\/|^textures\/signs\/photographs\.json$|^map\/fronts\/sources\.json$|^fonts\/(OFL|signs\/LICENSES)\.txt$|LICENSE\.md$|(^|\/)LICENCE\.txt$/.test(f)) out.set(f, { licence: null, credits: [] });
    else if (/^(cab[-\w]*\.(svg|png)|share[-\w]*\.jpg|fonts\/signs\/fonts\.json)$/.test(f)) ours(f);
    else if (f.startsWith('basis/')) { claim(f, 'Apache-2.0', /^Basis Universal/); notice(f, 'licences/Apache-2.0.txt'); }
    else if (f.startsWith('fonts/signs/')) { const n = signs.get(base); if (!n) fault(`${f}: not in fonts/signs/LICENSES.txt`); else claim(f, 'OFL-1.1', (c) => new RegExp(`shipped as .*${n}\\b`).test(c.name)); }
    else if (f.startsWith('fonts/')) { const n = plain.find((b) => b.files.includes(base)); if (!n) fault(`${f}: not in fonts/OFL.txt`); else claim(f, 'OFL-1.1', (c) => c.name.startsWith(n.name) && c.notice === 'fonts/OFL.txt'); }
    else if (f.startsWith('models/people/')) { claim(f, 'MIT', /^Microsoft Rocketbox/); notice(f, 'models/people/ROCKETBOX-LICENSE.md'); }
    else if (f.startsWith('models/landmarks/')) ours(f);
    else if (f === 'models/river/bed.bin') claim(f, 'ODbL 1.0', /^Piers, moorings, houseboats/);
    else if (f.startsWith('models/river/')) claim(f, 'Ours', /^Boats, ships and piers of the Thames/);
    else if ((m = /^models\/vehicles\/(.+)-\d\.glb$/.exec(f))) { if (VEHICLES[m[1]]) claim(f, 'CC BY 4.0', VEHICLES[m[1]]); else if (OWN_VEHICLES.includes(m[1])) ours(f); else fault(`${f}: nobody has said what this vehicle was made from (VEHICLES in scripts/rights.mjs)`); }
    else if (f.startsWith('models/vehicles/') || f === 'textures/first/surface.webp') ours(f);
    else if (/^textures\/city\/(alb|hgt|nrm)\w*\//.test(f)) claim(f, 'Ours', /^Wall, roof and road materials/, ...(SCANS[id] ?? []));
    else if (f.startsWith('textures/city/rooms')) claim(f, 'Ours', /^Rooms behind windows/);
    else if (/^textures\/(city|first)\/(print|screens)/.test(f)) claim(f, 'Ours', /^Print atlas and screens/, /lettering in print atlas/, /rendered into|rendered, then repainted|product renders/);
    else if (/^textures\/(city|first)\/leaves/.test(f)) claim(f, 'Ours', /^Leaf, twig/, /^Bark (Brown|Platanus)/);
    else if (/^textures\/(city|first)\/(macro|materials)/.test(f)) claim(f, 'Ours', /^Wall, roof and road materials/);
    else if ((m = /^textures\/signs\/brands\/(commons|photographs)\/(.+)$/.exec(f))) { const c = credits.find((x) => x.name.endsWith(f)); claim(f, (c && licenceOf(c.licence)) ?? 'CC BY-SA 4.0', (x) => x.name.endsWith(f)); }
    else if (f.startsWith('textures/signs/brands/')) claim(f, 'Ours', /brand wordmarks and transport symbols/);
    else if ((m = /^textures\/signs\/(-?\d+_-?\d+\.webp)$/.exec(f))) claim(f, 'CC BY-SA 4.0', (c) => c.name.startsWith(`London signs — ${m[1]}`));
    else if (f.startsWith('textures/signs/')) claim(f, 'ODbL 1.0', /business names, brands and house numbers/, /food business names/);
    else if (/^textures\/(skins|floor)\/index\.json$/.test(f)) out.set(f, { licence: 'CC BY-SA 4.0', credits: [] });
    else if (/^textures\/(skins|floor)\//.test(f)) { if (!f.endsWith('.json') && !pages.has(f)) fault(`${f}: no list in its folder names it`); claim(f, 'CC BY-SA 4.0', f.startsWith('textures/skins') ? /^House fronts from street photographs/ : (c) => /mapillary\.com/.test(c.source) && /\broads?\b.*photograph|photographed road/i.test(c.name)); }
    else if (f.startsWith('audio/sfx/')) {
      const from = sounds.get(id); if (!from) fault(`${f}: nothing in tools/audio makes it`);
      else if (from === 'original') claim(f, 'Ours', (c) => /made for the game with OpenAI Sound/.test(c.source)); else if (from.length) claim(f, null, ...from.map((r) => (c) => c.source === recordings.get(r))); else ours(f);
      const own = out.get(f); if (own && !own.licence) own.licence = own.credits.map((i) => licenceOf(credits[i].licence)).find((l) => l?.startsWith('CC BY')) ?? 'CC0 1.0';
    } else if (f === 'audio/radio/manifest.json') ours(f);
    else if (f.startsWith('audio/radio/')) claim(f, 'Ours', /^Radio music, some records/, /^Radio music, the other records/, /^VSCO 2/);
    else if (f.startsWith('audio/voice/')) claim(f, 'Ours', /^The voices are performed by VoxCPM2/, /^All voices are synthetic/);
    else if (f.startsWith('map/fronts/')) claim(f, 'CC BY-SA 4.0', measured);
    else if (f.startsWith('map/cards/')) claim(f, 'ODbL 1.0', /^OpenStreetMap, Greater London/, /^LIDAR Composite/, /^Building cards/);
    else if (f.startsWith('map/')) claim(f, 'ODbL 1.0', /^OpenStreetMap, Greater London/, /^LIDAR Composite/, /^London Public Realm Trees/);
    else fault(`${f}: nobody has said whose this is (scripts/rights.mjs)`);
  }
  const manifest = have.has('audio/radio/manifest.json') ? text('audio/radio/manifest.json') : ''; for (const f of files) if (/^audio\/radio\/.*webm$/.test(f) && !manifest.includes(`"${f.split('/').at(-1)}"`)) fault(`${f}: not in the radio's manifest`);
  if (have.has('map/fronts/sources.json')) named('map/fronts/sources.json', new Set(Object.values(json(join(pub, 'map/fronts/sources.json')).photographers ?? {})));

  // ---- The other way round: a credit for something that is not there.
  const code = text('licences/code.txt'); for (const lib of Object.keys(json(join(root, 'package.json')).dependencies)) if (!CODE[lib] || !code.includes(`\n${CODE[lib]}\n`) || !credits.some((c) => c.name === `Code: ${CODE[lib]}`)) fault(`package.json: ${lib} ships inside the game, but its licence is not in licences/code.txt and credits.json`);
  const london = files.some((f) => f.startsWith('map/fronts/'));
  credits.forEach((c, i) => {
    const inside = IN_CODE.find(([t]) => t.test(c.name)); if (inside) { if (!existsSync(join(root, inside[1]))) fault(`credits.json: "${c.name}" is for ${inside[1]}, which is not there`); return; }
    if (ELSEWHERE.some(([folder, t]) => t.test(c.name) && !files.some((f) => f.startsWith(folder)))) return;
    if (claimed.has(i) || WORKSHOP.test(c.name) || (london && measured(c))) return;
    if (c.notice === 'licences/code.txt') { if (!code.includes(c.name.replace(/^Code: /, ''))) fault(`credits.json: "${c.name}" is not in licences/code.txt`); return; }
    fault(`credits.json: nothing in public/ rests on "${c.name}"`);
  });
  return { files: out, credits, faults };
}

/** Sound by file name → the recordings in it, 'original' for the effects from OpenAI Sound, [] for those made by our own code. Read out of the Python that makes them. */
function soundsFrom(tools) {
  const all = new Map(), dir = join(tools, 'audio'); if (!existsSync(dir)) return all;
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.py'))) {
    const source = readFileSync(join(dir, f), 'utf8'), known = new Map();
    for (const m of source.matchAll(/^([A-Z][A-Z0-9_]*(?:, *[A-Z][A-Z0-9_]*)*) = \(?\s*((?:'[^'\n]+'(?:,\s*)?)+)\)?$/gm)) { const values = [...m[2].matchAll(/'([^']+)'/g)].map((x) => x[1]); m[1].split(/, */).forEach((n, i) => known.set(n, values[i])); }
    const at = [...source.matchAll(/(?:shot|loop|hold)\('([a-z]+(?:\/[a-z0-9-]+)?)'|many\('\w+', '([a-z]+(?:\/[a-z0-9-]+)?)'/g)];
    at.forEach((m, i) => {
      const line = source.slice(source.lastIndexOf('\n', m.index) + 1, source.indexOf('\n', m.index)), body = line + source.slice(m.index, at[i + 1] ? source.lastIndexOf('\n', at[i + 1].index) : undefined), names = new Set();
      for (const [n, v] of known) if (/\.(ogg|oga|mp3|wav)$/.test(v ?? '') && new RegExp(`\\b${n}\\b`).test(body)) names.add(v); for (const q of body.matchAll(/'([^'\n]+\.(?:ogg|oga|mp3))'/g)) names.add(q[1]);
      all.set((m[1] ?? m[2]).replace('/', '-'), f === 'winter.py' && /\bcut\(/.test(body) ? 'original' : [...names]);
    });
    for (const m of source.matchAll(/'([a-z]+\/[a-z0-9-]+)': \(([A-Z][A-Z0-9_]*),/g)) if (known.has(m[2])) all.set(m[1].replace('/', '-'), [known.get(m[2])]); // a table of short cuts
  }
  const get = all.get.bind(all); all.get = (id) => get(id) ?? get(id.replace(/-\d+$/, '')); return all;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const r = rights(); for (const f of r.faults) console.log(f);
  if (process.argv.includes('--files')) { const kinds = new Map(); for (const [f, { licence, credits }] of r.files) { const k = `${f.split('/').slice(0, f.startsWith('textures/signs/brands') ? 4 : 2).filter((p, i, a) => i < a.length - 1 || a.length === 1 || !p.includes('.')).join('/')} · ${licence}`, n = kinds.get(k) ?? { files: 0, credits: new Set() }; n.files++; credits.forEach((c) => n.credits.add(c)); kinds.set(k, n); } for (const [k, n] of [...kinds].sort()) console.log(`${String(n.files).padStart(5)} files, ${String(n.credits.size).padStart(4)} credits  ${k}`); }
  console.log(r.faults.length ? `${r.faults.length} faults.` : `${r.files.size} files and ${r.credits.length} credits agree.`); process.exitCode = r.faults.length ? 1 : 0;
}
