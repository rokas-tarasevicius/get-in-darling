/** Reads `content/radio/` from disk, and makes the list of lines for whoever records them. */
import { readFileSync } from 'node:fs';
import type { Character, Line } from '../../../src/contracts';
import { guessSeconds, linesOf, parseRadio, STATIONS } from '../../../src/audio/radio/format';
import { parseRequests } from '../../../src/audio/radio/requests';

export const DIR = 'content/radio';
const read = (f: string): string => readFileSync(`${DIR}/${f}`, 'utf8');
export const readRadio = () => ({ scripts: STATIONS.map((id) => ({ file: `${DIR}/${id}.txt`, ...parseRadio(read(`${id}.txt`)) })), requests: parseRequests(read('requests.txt')), cast: JSON.parse(read('cast.json')) as Character[] });

export interface VoiceLine extends Line { seconds: number; station: string; item: string; /** Its place in the item, so the reader knows what they are answering. */ part: number; of: number; after?: string }
/** The same shape as `npm run story -- lines --json`, plus where each line sits. */
export function voiceList({ scripts, requests, cast }: ReturnType<typeof readRadio>): { characters: Record<string, Character>; lines: VoiceLine[] } {
  const lines = new Map<string, VoiceLine>(), add = (l: Line, x: Omit<VoiceLine, keyof Line | 'seconds'>): void => { if (!lines.has(l.id)) lines.set(l.id, { ...l, seconds: Number(guessSeconds(l).toFixed(1)), ...x }); };
  for (const s of scripts) for (const x of s.items) { const said = linesOf([x]); said.forEach((l, i) => add(l, { station: s.station, item: x.id, part: i + 1, of: said.length, ...(i ? { after: said[i - 1].text } : {}) })); }
  for (const mood of ['ask', 'thanks', 'sulk'] as const) for (const r of requests[mood]) add(r.line, { station: 'cab', item: mood, part: 1, of: 1 });
  return { characters: Object.fromEntries(cast.map((c) => [c.id, c])), lines: [...lines.values()] };
}
