/** How loud a recording is, near enough to LUFS: as ears weigh it, over the parts in which somebody speaks. */
const KNOWN = new WeakMap<AudioBuffer, number>();
export function loudness(b: AudioBuffer): number {
  const had = KNOWN.get(b); if (had !== undefined) return had;
  const d = b.getChannelData(0), sr = b.sampleRate, block = Math.round(sr / 10), n = Math.max(1, Math.floor(d.length / block)), power = new Float64Array(n);
  // Two one-pole filters stand in for the K curve: little below a hundred hertz, four decibels more above two thousand.
  const low = 1 - Math.exp((-2 * Math.PI * 100) / sr), high = 1 - Math.exp((-2 * Math.PI * 2000) / sr); let bass = 0, dull = 0;
  for (let i = 0; i < Math.min(d.length, n * block); i++) { bass += low * (d[i] - bass); const x = d[i] - bass; dull += high * (x - dull); const y = dull + 1.585 * (x - dull); power[Math.floor(i / block)] += (y * y) / block; }
  const mean = (over: number): number => { let s = 0, k = 0; for (const p of power) if (p > over) { s += p; k++; } return k ? s / k : 0; }, db = 10 * Math.log10(mean(mean(1e-7) / 10) + 1e-12) - 0.7;
  KNOWN.set(b, db); return db;
}
/** Every station levels its voices, so a woman who never raises hers is as loud as a man on a building site. What brings a recording to `to`, dB; never more than 10 up. */
export const levelled = (b: AudioBuffer, to: number): number => Math.max(-6, Math.min(10, to - loudness(b)));
