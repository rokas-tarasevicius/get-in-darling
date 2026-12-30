/** The list can run to thousands of photographers. Fetch it only on opening this page. */
import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { Back, Press, Scope } from '../parts';
import { useUi } from '../core';
import { addressOf } from '../../contracts/sites';
import logo from './mapillary.svg';

export function PhotoCredit({ first = true }: { first?: boolean }): JSX.Element {
  const ui = useUi();
  return <section class="mapillary">
    <a class="mapillary-logo" href="https://www.mapillary.com/" target="_blank" rel="noopener noreferrer"><img src={logo} width={44} height={44} alt="Mapillary" /></a>
    <p>Street photographs: Mapillary contributors, <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a></p>
    <Press class="photo-names" first={first} data-read={first ? '' : undefined} onPress={() => ui.open('photographers')}>Photographers</Press>
    <p class="owners">The shops, signs and logos in the streets belong to their owners and appear as they stand in London. Nobody at those businesses is involved in the game.</p>
  </section>;
}

const file = (name: string): string => addressOf(new URL(import.meta.env.BASE_URL, document.baseURI).href, name);
const observations = 'textures/signs/photographs.json';

// Whoever took the pictures that kerbs and walls were measured from can have a credit without an entry in the sign painters’ index.
export function creditedHandles(assets: { source: string; author: string }[]): string[] {
  const handles: string[] = [];
  for (const { source, author } of assets) {
    if (!/^https?:\/\/(?:www\.)?mapillary\.com\//i.test(source)) continue;
    const profile = /\/app\/user\/([\w.-]+)/.exec(source);
    if (profile) { handles.push(profile[1]); continue; }
    const by = author.replace(/^Mapillary contributors?\s+/i, '').replace(/ on Mapillary$/i, '');
    for (const name of by.split(',')) {
      const handle = name.trim().replace(/^@/, '');
      if (/^[\w.-]+$/.test(handle)) handles.push(handle);
    }
  }
  return handles;
}

interface Byline { name: string; provider: string; licence: string; sources: string[] }
function byline(row: unknown): row is Byline {
  if (!row || typeof row !== 'object') return false;
  const item = row as Byline;
  return [item.name, item.provider, item.licence].every(v => typeof v === 'string' && v.trim()) &&
    Array.isArray(item.sources) && item.sources.every(u => typeof u === 'string' && /^https:\/\//.test(u));
}

async function contributors(path: string, signal: AbortSignal): Promise<(string | Byline)[]> {
  const response = await fetch(file(path), { signal });
  if (!response.ok) throw Error();
  const data: unknown = await response.json();
  if (path === 'credits.json' && data && typeof data === 'object' && 'assets' in data && Array.isArray(data.assets)) return creditedHandles(data.assets);
  // The signs team publishes the original image URLs under each contributor’s handle.
  if (path === observations && data && typeof data === 'object' && !Array.isArray(data)) return Object.keys(data);
  if (Array.isArray(data)) return data.filter((s): s is string | Byline => typeof s === 'string' || byline(s));
  throw Error();
}

export function Photographers(): JSX.Element {
  const [bylines, setBylines] = useState<Byline[]>([]);
  const [names, list] = useState<string[] | null>(null), [failed, fail] = useState(false);
  useEffect(() => {
    const request = new AbortController();
    void Promise.allSettled([observations, 'photographers.json', 'credits.json'].map(path => contributors(path, request.signal))).then(results => {
      if (request.signal.aborted) return;
      const rows = results.flatMap(r => r.status === 'fulfilled' ? r.value : []);
      setBylines(rows.filter(byline));
      const handles = rows.filter((r): r is string => typeof r === 'string').map(h => h.trim()).filter(Boolean);
      fail(results.some(r => r.status === 'rejected'));
      list([...new Set(handles)].sort(new Intl.Collator('en-GB', { sensitivity: 'base' }).compare));
    });
    return () => request.abort();
  }, []);
  return <Scope class="credits"><div class="dim" /><Back words="Credits" />
    <section class="az-page credits-page names-page" tabIndex={0} data-first="" data-scroll="" aria-label="Street photographers">
      <header><span class="az-tab">321</span><h1>Photographers</h1></header>
      <h2>Mapillary contributors</h2>
      <p class="credits-lead">Street photographs under CC BY-SA 4.0</p>
      <p><a href={file(observations)} target="_blank" rel="noopener noreferrer">Original photographs by contributor</a></p>
      {failed && <p role="alert">Part of the list didn’t load. Close the page and open it to try again.</p>}
      <p role="status">{!names ? 'Fetching the names…' : names.length ? `${names.length.toLocaleString('en-GB')} ${names.length === 1 ? 'photographer' : 'photographers'}` : failed ? '' : 'No photographers listed in this edition yet.'}</p>
      {!!names?.length && <ul>{names.map((name) => <li key={name}>{name}</li>)}</ul>}
      {!!bylines.length && <><h2>Other street photographs</h2>
        <ul class="bylines">{bylines.map(({ name, provider, licence, sources }) =>
          <li key={JSON.stringify([provider, name, licence])}><b>{name}</b>{provider} · {licence}
            {sources.map((url, i) => <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`Original photograph ${i + 1} by ${name}`} key={url}>{i + 1}</a>)}
          </li>)}</ul></>}
    </section>
  </Scope>;
}
