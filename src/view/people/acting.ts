import type { Emotion } from '../../contracts/story';

export type Vowel = 'aa' | 'ee' | 'oh' | 'press';
/** Non-overlapping seconds relative to the start of this line. */
export interface MouthCue {
  start: number;
  end: number;
  shape: Vowel;
  weight?: number;
}
export interface Performance {
  emotion?: Emotion;
  /** Linear RMS, normalised 0..1. Zero is silence, including during a timing track. */
  level?: number;
  cues?: readonly MouthCue[];
  elapsed?: number;
  gaze?: 'driver' | 'window' | 'down' | 'left' | 'right';
  action?: 'eyeliner' | 'rest';
}

export const shapes = [
  'aa',
  'ee',
  'oh',
  'press',
  'blink',
  'wide',
  'brow',
  'knit',
  'arch',
  'squint',
  'cheek',
  'smile',
  'smirk',
  'frown',
  'puff',
  'pout',
] as const;
type Face = Record<(typeof shapes)[number], number>;
type Direction = Partial<Face> & { pitch?: number; roll?: number; yaw?: number };
const direction: Record<Emotion, Direction> = {
  neutral: {},
  happy: { smile: 0.78, cheek: 0.42, squint: 0.17, arch: 0.17 },
  laugh: { smile: 0.95, cheek: 0.65, squint: 0.66, pitch: -0.16, aa: 0.31 },
  sad: { brow: 0.68, frown: 0.52, blink: 0.21, pitch: 0.16 },
  cry: { brow: 0.92, knit: 0.23, frown: 0.84, squint: 0.67, pitch: 0.23, roll: -0.09 },
  angry: { knit: 0.84, squint: 0.33, frown: 0.4, pitch: 0.08 },
  scared: { wide: 0.91, brow: 0.8, arch: 0.43, frown: 0.38, yaw: -0.19 },
  flirt: { smirk: 0.77, arch: 0.48, blink: 0.17, roll: -0.12, yaw: 0.17 },
  drunk: { blink: 0.31, smile: 0.48, roll: 0.16, yaw: -0.11 },
  high: { blink: 0.38, smirk: 0.48, pitch: -0.1, roll: -0.1 },
  tired: { blink: 0.36, frown: 0.16, pitch: 0.13, roll: 0.09 },
  smug: { smirk: 0.89, arch: 0.56, squint: 0.38, pitch: -0.09 },
  shocked: { aa: 0.29, wide: 1, brow: 0.91, arch: 0.6, pitch: -0.1 },
  whisper: { squint: 0.32, pout: 0.25, knit: 0.23, pitch: 0.12, yaw: -0.16 },
  shout: { knit: 0.9, wide: 0.63, aa: 0.21, pitch: -0.12 },
  sick: { puff: 0.57, frown: 0.41, knit: 0.55, blink: 0.39, pitch: 0.45, roll: 0.14 },
  asleep: { blink: 1, pitch: 0.39, roll: -0.37, yaw: 0.22, aa: 0.047 },
};
const clamp = (v: number) => Math.min(1, Math.max(0, v));
export function faceAt(p: Performance, time: number, seed: number) {
  const mood = p.emotion ?? 'neutral';
  const d = direction[mood],
    t = time + seed;
  const face = {} as Face;
  for (const key of shapes) face[key] = d[key] ?? 0;
  const cycle = (t + 1.3) % (3.1 + 0.9 * Math.sin(seed));
  const blink = clamp(Math.min(cycle / 0.065, (0.205 - cycle) / 0.14));
  face.blink = Math.max(face.blink, blink);
  if (mood === 'laugh') face.aa += Math.sin(t * 16) * 0.13;
  if (mood === 'cry') face.blink = Math.max(face.blink, 0.46 + 0.37 * Math.sin(t * 4));
  if (mood !== 'asleep') {
    const s = p.elapsed ?? time;
    const cue = p.cues?.find((c) => c.start <= s && c.end > s);
    const volume = clamp(p.level ?? (cue ? 1 : 0)) * (mood === 'whisper' ? 0.38 : 1);
    if (cue) {
      const envelope = clamp(Math.min(s - cue.start, cue.end - s) * 42);
      face[cue.shape] += (cue.weight ?? 0.62) * envelope * volume;
    } else if (!p.cues && volume) {
      const round = 0.5 + 0.5 * Math.sin(13 * s),
        spread = 0.5 + 0.5 * Math.sin(27 * s);
      face.oh += 0.54 * round * volume;
      face.ee += 0.52 * (1 - round) * spread * volume;
      face.aa += 0.48 * (1 - round) * (1 - spread) * volume;
    }
  }
  face.aa = Math.min(0.58, face.aa);
  face.wide *= 1 - face.blink;
  face.squint *= 1 - face.blink;
  const speaking = mood !== 'asleep' ? clamp(p.level ?? 0) : 0;
  const emphasis = speaking * Math.max(0, Math.sin(t * 4.17 + 0.35 * Math.cos(t * 8))) ** 2;
  if (speaking && ['happy', 'smug', 'neutral', 'flirt', 'laugh'].includes(mood)) {
    face.smirk = clamp(face.smirk + emphasis * 0.32);
    face.cheek = clamp(face.cheek + emphasis * 0.14);
  }
  face.arch = clamp(face.arch + emphasis * 0.26);
  const window = p.gaze === 'window' || (!p.gaze && Math.sin(t * 0.71) > 0.87 && !speaking && mood !== 'asleep');
  const side = window ? (seed % 2 < 1 ? 1 : -1) * 0.89 : p.gaze === 'left' ? -0.52 : p.gaze === 'right' ? 0.52 : 0;
  const glance = Math.sin(Math.floor(t * 1.68) * 19 + seed);
  const pitch = (d.pitch ?? 0) + (p.gaze === 'down' ? 0.35 : 0) + 0.024 * Math.sin(t * 2.6) - emphasis * 0.072;
  const roll = (d.roll ?? 0) + (mood === 'drunk' ? 0.18 : 0.022) * Math.sin(t * 1.27) + emphasis * 0.047 * Math.sin(seed);
  const yaw = (d.yaw ?? 0) + side + 0.048 * Math.sin(t * 0.97);
  const focus = p.gaze === 'driver';
  return {
    face,
    pitch,
    roll,
    yaw,
    eyeX: focus ? -0.84 * yaw + 0.011 * glance : 0.23 * side + 0.065 * glance,
    eyeY: (focus ? -0.73 : -0.33) * pitch + (focus ? 0.009 : 0.03) * Math.sin(12 * glance),
  };
}
