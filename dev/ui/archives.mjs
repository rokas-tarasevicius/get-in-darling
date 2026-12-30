// The surveyors sometimes have the link and the licence but no copy of the
// credit line. Read only the public catalogue, never the picture or its EXIF.
import { setTimeout as wait } from 'node:timers/promises';
const text = html => html?.replace(/<[^>]*>/g, '').replace(/&(#x[\da-f]+|#\d+|amp|apos|quot|nbsp|lt|gt);/gi, (_, key) =>
  key.startsWith('#') ? String.fromCodePoint(key[1] === 'x' ? parseInt(key.slice(2), 16) : Number(key.slice(1)))
    : ({ amp: '&', apos: "'", quot: '"', nbsp: ' ', lt: '<', gt: '>' })[key]).replace(/\s+/g, ' ').trim();

async function get(url) {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(url, {
      headers: { 'User-Agent': 'PhotoCredits/1.0 (public photograph attribution)' },
      signal: AbortSignal.timeout(20000),
    });
    if (response.ok) return response;
    await response.body?.cancel();
    const after = response.headers.get('Retry-After');
    const delay = !after ? 15000 * (attempt + 1)
      : /^\d+$/.test(after) ? Number(after) * 1000 : Math.max(0, Date.parse(after) - Date.now());
    // A longer closure is a job for a later run. Leave the existing credit list intact.
    if (response.status !== 429 || attempt >= 2 || !Number.isFinite(delay) || delay > 60000)
      throw Error('The photography catalogue returned ' + response.status + '. The previous credits have been kept.');
    await wait(delay);
  }
}

/** Resolve the original artist, not the account which uploaded a file. The
 * corresponding Geograph record takes precedence over the Commons mirror. */
export async function lookup(urls) {
  const results = new Map(), pageids = new Map(), titles = new Map();
  const add = (url, name, provider, licence) => {
    if (url && name && licence && !/https?:|@\w+\.|&\w+;/.test(name) && name.length <= 110)
      results.set(url, { name, provider, licence });
  };
  for (const url of urls) {
    const file = new URL(url);
    if (file.hostname === 'commons.wikimedia.org') {
      const id = file.searchParams.get('curid');
      if (id && /^\d+$/.test(id)) pageids.set(id, url);
      if (file.pathname.startsWith('/wiki/File:')) titles.set(decodeURIComponent(file.pathname.slice(6)).replaceAll('_', ' '), url);
    } else if (/^(?:www\.)?geograph\.org\.uk$/.test(file.hostname) && /^\/photo\/\d+$/.test(file.pathname)) {
      const html = await (await get('https://www.geograph.org.uk' + file.pathname)).text();
      const by = html.match(/property="cc:attributionName"[^>]*>([^<]+)</);
      if (by && html.includes('creativecommons.org/licenses/by-sa/2.0')) add(url, text(by[1]), 'Geograph', 'CC BY-SA 2.0');
    }
  }
  for (const [param, files] of [['pageids', pageids], ['titles', titles]]) {
    const keys = [...files.keys()];
    for (let i = 0; i < keys.length; i += 24) {
      const query = new URLSearchParams({
        action: 'query', format: 'json', prop: 'imageinfo', iiprop: 'extmetadata',
        iiextmetadatafilter: 'Artist|LicenseShortName|Credit', redirects: '1', [param]: keys.slice(i, i + 24).join('|'),
      });
      const { query: data } = await (await get('https://commons.wikimedia.org/w/api.php?' + query)).json();
      if (!data?.pages) throw Error('The photography catalogue supplied no file records');
      for (const { from, to } of [...data.normalized ?? [], ...data.redirects ?? []]) if (files.has(from)) files.set(to, files.get(from));
      for (const [id, page] of Object.entries(data.pages)) {
        const meta = page.imageinfo?.[0]?.extmetadata, artist = meta?.Artist?.value;
        const provider = /geograph\.org\.uk/.test(artist + meta?.Credit?.value) ? 'Geograph' : 'Wikimedia Commons';
        add(files.get(param === 'titles' ? page.title : id), text(artist), provider, meta?.LicenseShortName?.value);
      }
    }
  }
  return results;
}
