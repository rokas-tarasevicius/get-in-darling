import type { CharacterId } from './story';

/** `public/audio/voice/index.json`, written by tools/voice. The file for a line is `<line id>.webm`: fetch it, then `decodeAudioData`. Never an <audio> element: old iPhones only decode it in Web Audio.
 * All at -19 LUFS. Lines with `via` phone, radio or outside, and the radio's callers, already sound like it. */
export interface VoiceIndex { version: 1; /** By line id. A line nobody has recorded yet is not here: show its words and carry on. */ clips: Record<string, VoiceClip>; /** How each voice was made, for the credits. */ voices: Record<CharacterId, string> }
export interface VoiceClip { /** Seconds. */ s: number; /** The mouth: see `mouthCues`. */ m: string; /** Where the swearing is, as [from, to] in seconds: mute these when swearing is off and the line has no `cleanId`. */ x?: [number, number][] }

/** Lips and jaw for one stretch of a line, in seconds from its start. The shapes are the ones the passengers' faces have. */
export interface VoiceMouthCue { start: number; end: number; shape: 'aa' | 'ee' | 'oh' | 'press'; weight: number }
const SHAPES = { a: 'aa', e: 'ee', o: 'oh', p: 'press' } as const;
/** Reads a mouth string such as "-6A4e3p2": a shape and how many fiftieths of a second it lasts. A dash is a resting mouth, a capital a strong move. */
export function mouthCues(m: string): VoiceMouthCue[] {
  const out: VoiceMouthCue[] = [];
  let at = 0;
  for (const [, c, n] of m.matchAll(/([-aeop])(\d+)/gi)) {
    const start = at / 50, end = (at += Number(n)) / 50, shape = SHAPES[c.toLowerCase() as keyof typeof SHAPES], last = out[out.length - 1];
    if (!shape) continue;
    const weight = shape === 'press' ? 0.8 : c === c.toUpperCase() ? 0.75 : 0.5;
    // One vowel is one move: two cues in a row would close the mouth between them.
    if (last && last.shape === shape && last.end === start) { last.end = end; last.weight = Math.max(last.weight, weight); } else out.push({ start, end, shape, weight });
  }
  return out;
}
