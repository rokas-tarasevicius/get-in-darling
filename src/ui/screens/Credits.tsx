/** The small print in the back of the map book. Keep the notices legible even if the file cannot be fetched. */
import type { JSX } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { PhotoCredit } from './Photographers';
import { Back, Press, Scope } from '../parts';
import { sorted, type Asset, type Street } from './sources';
import { useUi } from '../core';
import { NAME } from '../../contracts/name';

const publicFile = (path: string): string => new URL(import.meta.env.BASE_URL + path, document.baseURI).href;
/** On GitHub Pages the address itself says where the source is. For any other host the release writes it in (`VITE_SOURCE`). */
export const sourceOf = (host: string, path: string): string | null => { const owner = /^([\w-]+)\.github\.io$/i.exec(host)?.[1], site = path.split('/')[1]; return owner && site ? `https://github.com/${owner}/${site}` : null; };
const home: string | null = import.meta.env.VITE_SOURCE || (typeof location === 'undefined' ? null : sourceOf(location.hostname, location.pathname));
function Source({ asset: a }: { asset: Asset }): JSX.Element {
  const file = a.notice && /^(fonts|licences|models|map)\/[\w./-]+\.(txt|md|json)$/i.test(a.notice);
  const url = a.source.match(/^https?:\/\/[^\s]+/)?.[0];
  const detail = url ? a.source.slice(url.length) : '';
  return <li><b>{a.name}</b><span>{a.author}</span>
    {url ? <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`Source for ${a.name}`}>{new URL(url).hostname.replace(/^www\./, '')}</a> : a.source}{detail}
    <i>{a.licence}</i>
    {file && a.notice ? <a class="notice-link" href={publicFile(a.notice)} target="_blank" rel="noopener noreferrer">{a.notice.endsWith('.json') ? 'Photographs by contributor' : 'Licence text'}</a> : a.notice && <span>{a.notice}</span>}
  </li>;
}

/** A line with everything behind it: press it to read the lot. */
function Fold({ words, under, children, class: c }: { words: string; under: string; children: () => JSX.Element; class?: string }): JSX.Element {
  const [open, setOpen] = useState(false);
  return <><Press class={`fold ${c ?? ''} ${open ? 'open' : ''}`} aria-expanded={open} onPress={() => setOpen(!open)}><b>{words}</b><span>{under}</span></Press>{open && children()}</>;
}
const count = (n: number, one: string, many = `${one}s`): string => `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;
function Streets({ streets }: { streets: Street[] }): JSX.Element {
  return <Fold class="fold-all" words="Streets measured from photographs" under={`${count(streets.length, 'place')}, ${count(streets.reduce((n, s) => n + s.photographs.length, 0), 'photograph')}. Every one of them has its own line in here.`}>
    {() => <div class="fold-streets">{streets.map((s) => <Fold key={s.name} words={s.name} under={count(s.photographs.length, 'photograph')}>{() => <ul>{s.photographs.map((a, i) => <Source key={i} asset={a} />)}</ul>}</Fold>)}</div>}
  </Fold>;
}

export function Credits({ onLeave, next }: { onLeave?: () => void; next?: string } = {}): JSX.Element {
  const ui = useUi(), [assets, setAssets] = useState<Asset[] | null>(null);
  useEffect(() => {
    const request = new AbortController();
    fetch(publicFile('credits.json'), { signal: request.signal }).then((r) => r.json())
      .then((j: { assets: Asset[] }) => setAssets(Array.isArray(j.assets) ? j.assets : []))
      .catch(() => { if (!request.signal.aborted) setAssets([]); });
    return () => request.abort();
  }, []);
  const list = useMemo(() => sorted(assets ?? []), [assets]), leave = onLeave ?? (() => ui.close());
  const year = ui.state.year.value;
  if (!next && year?.over && ui.state.screen.value === 'year') next = year.ending === 'again' ? 'Round again' : '2 January';
  const days = year?.months.filter(m => m.day === 'done').length ?? 0, nights = year?.months.filter(m => m.night === 'done').length ?? 0;
  return <Scope class={next ? 'credits final' : 'credits'} onBack={onLeave}><div class="dim" /><Back words={next} onPress={onLeave} />
    <div class="az-page credits-page" tabIndex={0} data-scroll="" role="region" aria-label="Acknowledgements">
      <header><span class="az-tab">321</span><h1>Acknowledgements</h1></header>
      {next && <p class="credits-lead">2027 · {days} by day, {nights} by night. {ui.state.map.value.cotton?.length ?? 0} cottons on the wall.</p>}
      <p class="credits-lead">{NAME} is a game about a city and the people who drive it. The streets are real. The passengers are invented. Any resemblance to somebody you have had in the back of your cab is their problem.</p>
      {next && <div class="credits-on"><p class="credits-end">Be lucky.</p><Press class="photo-names" first data-read="" onPress={leave}>{next}</Press></div>}
      <p class="credits-lead">Made by fans of London. Not connected with, or approved by, Transport for London, LEVC or any other business you drive past. Names and marks belong to their owners.</p>
      {location.hostname.endsWith('.vercel.app') && <p class="credits-lead">Visits to this page are counted by Vercel, without cookies. What you do in the game stays in your browser.</p>}
      <section class="credits-map"><h2>London on the map</h2>
        <p>Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>, under the Open Database Licence (ODbL 1.0).</p>
        <p>Contains OS data © Crown copyright and database right 2026. Ordnance Survey and Environment Agency data contain public sector information licensed under the <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" target="_blank" rel="noopener noreferrer">Open Government Licence v3.0 (OGL v3)</a>.</p>
        <p>Powered by TfL Open Data. Contains Transport for London data.</p>
        <p>What was measured or made from street photographs (house fronts, signs, junctions, the pictures on walls and roads) is shared under <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>.</p>
      </section>
      <PhotoCredit first={!next} />
      <p class="credits-lead">The code is open, under the MIT licence. The story, the characters, the voices, the music and the drawn art are free to play, to film, to stream and to show, but not to be used in other works. The map and the photographs keep the licences they came with.{home && <> All of it: <a href={home} target="_blank" rel="noopener noreferrer">source</a>, <a href={`${home}/blob/main/LICENCES.md`} target="_blank" rel="noopener noreferrer">licences</a>.</>}</p>
      {home && <p class="credits-lead">A house or a shop is wrong, or something here is yours and you want it out? <a href={`${home}/issues/new/choose`} target="_blank" rel="noopener noreferrer">Say so</a>. What is yours goes, without a reason.</p>}
      {assets === null ? <p role="status">Turning the page…</p> : assets.length
        ? <><ul>{list.single.map((a, i) => <Source key={i} asset={a} />)}</ul>{list.streets.length > 0 && <Streets streets={list.streets} />}</>
        : <p role="status">The list of contributors didn’t load. <a href={publicFile('credits.json')}>Open the credits file</a></p>}
      {!next && <p class="credits-end">Be lucky.</p>}
      <Press class="form-word" onPress={leave}>{next ?? 'Close the book'}</Press>
    </div></Scope>;
}
