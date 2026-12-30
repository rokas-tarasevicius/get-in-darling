import type { VoiceClip } from '../contracts/voice';
import type { Radio } from './radio';

export type Ranges = NonNullable<VoiceClip['x']>;
const FADE = 0.008;

/** The markers delimit the whole word, so both ramps sit outside it. Times are on the audio clock. */
export function silence(gain: AudioParam, now: number, spans: Ranges): void {
  gain.cancelScheduledValues(now);
  const merged: Ranges = [];
  for (const [start, end] of spans.sort(([a], [b]) => a - b)) {
    if (!(end > now && end > start)) continue;
    const tail = merged.at(-1);
    if (tail && start <= tail[1] + 2 * FADE) tail[1] = Math.max(tail[1], end);
    else merged.push([start, end]);
  }
  gain.setValueAtTime(merged.length && merged[0][0] <= now ? 0 : 1, now);
  for (const [start, end] of merged) {
    if (start > now) {
      gain.setValueAtTime(1, Math.max(now, start - FADE));
      gain.linearRampToValueAtTime(0, start);
    }
    gain.setValueAtTime(0, end);
    gain.linearRampToValueAtTime(1, end + FADE);
  }
}

/** The programme can slip while a file loads or stop while the player pauses. Schedule against
 * its public running order, ahead of playback, including the compressor's short lookahead. */
export class RadioSilence {
  readonly input: GainNode;
  private last = '';
  constructor(out: AudioNode) { this.input = out.context.createGain(); this.input.connect(out); }

  update(radio: Radio, markers?: (id: string) => Ranges | undefined): void {
    if (!markers && !this.last) return;
    const { player } = radio, now = this.input.context.currentTime, offset = now - player.time;
    const spans: Ranges = [];
    if (markers && radio.state.on) for (const part of player.order) {
      if (part.kind !== 'talk') continue;
      for (const { at, step } of part.cues) {
        if (step.kind !== 'line' || step.line.cleanId) continue;
        for (const [a, b] of markers(step.line.id) ?? []) {
          // A late source can start up to 20 ms behind the clock. Leave room for its last consonant.
          spans.push([offset + at + a, offset + at + b + 0.03]);
        }
      }
    }
    const key = spans.map(([a, b]) => a.toFixed(4) + '/' + b.toFixed(4)).join(',');
    if (key === this.last) return;
    this.last = key;
    silence(this.input.gain, now, spans);
  }
}
