/** Mouths that move with the words, for as long as there are no recordings to move them. */
import type { MouthCue } from '../view/cabin';

type Vowel = MouthCue['shape'];

/** How long letters take to say, next to one another. */
const LONG = { vowel: 1.5, consonant: 0.72, space: 0.55, comma: 3.2, stop: 5.2 };
const VOWELS: Record<string, Vowel> = { a: 'aa', e: 'ee', i: 'ee', o: 'oh', u: 'oh', y: 'ee' }, SHUT = new Set(['m', 'b', 'p']);

/** Splits a line into mouth shapes spread over `seconds`, in the order they are said, with the mouth closed for commas and full stops. */
export function lips(text: string, seconds: number): MouthCue[] {
  const letters = [...text.toLowerCase()], parts: { shape: Vowel | null; weight: number; size: number }[] = [];
  for (let i = 0; i < letters.length; i++) {
    const c = letters[i], v = VOWELS[c], last = parts.at(-1);
    // Two vowels in a row are one sound: "ou", "ea".
    if (v && last?.shape && last.shape !== 'press' && VOWELS[letters[i - 1]]) { last.size += LONG.vowel * 0.5; if (c === 'u' || c === 'o') last.shape = 'oh'; continue; }
    parts.push(v ? { shape: v, weight: v === 'aa' ? 0.72 : 0.6, size: LONG.vowel } : SHUT.has(c) ? { shape: 'press', weight: 0.75, size: LONG.consonant } : { shape: null, weight: 0, size: /[.!?…—]/.test(c) ? LONG.stop : /[,;:]/.test(c) ? LONG.comma : /\s/.test(c) ? LONG.space : /\p{L}|\p{N}/u.test(c) ? LONG.consonant : 0 });
  }
  const all = parts.reduce((n, p) => n + p.size, 0) || 1, cues: MouthCue[] = []; let at = 0;
  for (const p of parts) { const long = (p.size / all) * seconds; if (p.shape) cues.push({ start: at, end: at + long * 1.15, shape: p.shape, weight: p.weight }); at += long; }
  for (let i = 1; i < cues.length; i++) cues[i - 1].end = Math.min(cues[i - 1].end, cues[i].start);
  return cues;
}
