/** Words a player can turn off. Used when the writers have not given a clean version of a line. */
// Keep in step with the story checker. Place names such as Arsenal and Cockspur Street survive.
const ROOTS = /\b(?:mother)?(fuck|bullshit|shit|cunt|wank|twat|bollock|arse(?!nal)|piss|bastard|prick|tosser|dickhead|dick\b|tits?\b|bitch|goddamn|jesus christ|cock(?=s?\b|suck)|slag|bugger)[a-z]*/gi;
export const hasSwearing = (text: string): boolean => { ROOTS.lastIndex = 0; return ROOTS.test(text); };
/** Keeps the first letter and the length, so the rhythm of the line survives. */
export const bleep = (text: string): string => text.replace(ROOTS, (w) => w[0] + '—'.repeat(Math.max(1, Math.round(w.length / 3))));

/** Only for plain display records like the receipt, never action arguments or game data. */
export function cleanWords<T>(v: T): T {
  if (typeof v === 'string') return bleep(v) as T;
  if (Array.isArray(v)) return v.map(cleanWords) as T;
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, cleanWords(x)])) as T;
  return v;
}
