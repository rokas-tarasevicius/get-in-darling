/** The credits file has an entry for every photograph that something was measured from: over a thousand. On the page they are one line per street, with all of them behind it. */
export interface Asset { name: string; author: string; source: string; licence: string; notice?: string }
export interface Street { name: string; photographs: Asset[] }

const PHOTOGRAPHS = /^https?:\/\/(?:[\w-]+\.)*(?:mapillary\.com|geograph\.org\.uk|commons\.wikimedia\.org|panoramax\.xyz)\/./i;
/** What the surveys were looking at there, which is no part of the street's name. */
const LOOKED_AT = / (?:kerbs?|corner|trees?|cycle symbols|crossing markings|alder group|granite block|market (?:pitches|paving|produce)|shopfront|archive|sightlines?|on Mapillary|school|approach|ground|tower and globe)\b.*$/i;
/** Which street a photograph belongs to, from the ways the surveys have named them. */
export function streetOf(name: string): string {
  if (/^London signs\b/.test(name)) return 'Signs and shop fronts'; if (/\bThames\b/.test(name)) return 'The Thames';
  const own = /^(?:Street|Landmark) measurements · ([^·]+)/.exec(name) ?? /^(.+?) (?:street )?(?:survey|facade reference|measurements from Mapillary)\b/.exec(name) ?? /^(.+?)(?: \([^)]*\))?, /.exec(name) ?? /^(.+?)(?: \(| pier reference| forecourt)/.exec(name);
  const street = own?.[1].replace(/,.*$/, '').replace(LOOKED_AT, '').replace(/^Strand (?:East|West|Central)$/, 'Strand').replace(/(?<=Street) (?:North|South|East|West)$/, '').replace(/\b(Paul) S\b/, '$1’s').trim();
  return street && !/^(?:Street|Landmark|Supplementary|London (?:street|facade))\b/.test(street) ? street : 'All over town';
}
/** What is listed by itself, and what goes under a street. Nothing is left out and nothing is there twice. */
export function sorted(assets: readonly Asset[]): { single: Asset[]; streets: Street[] } {
  const single: Asset[] = [], streets = new Map<string, Asset[]>();
  for (const a of assets) { if (/^Sound\b/.test(a.name) || !PHOTOGRAPHS.test(a.source)) { single.push(a); continue; } const s = streetOf(a.name), all = streets.get(s); if (all) all.push(a); else streets.set(s, [a]); }
  const order = new Intl.Collator('en-GB', { numeric: true, sensitivity: 'base' });
  return { single, streets: [...streets].map(([name, photographs]) => ({ name, photographs })).sort((a, b) => order.compare(a.name, b.name)) };
}
