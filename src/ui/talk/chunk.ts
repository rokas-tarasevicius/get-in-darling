/**
 * Cuts a spoken line into pieces that fit on two rows and can be read in one glance.
 * Cuts fall where a person would breathe: after a sentence, then a comma or dash, then before a joining word.
 */
const JOIN = /^(and|but|or|so|because|that|who|which|when|where|while|if|then|than|with|without|from|for|to|in|on|at|of|as|like|until|till|after|before)$/i;

export function chunk(text: string, max: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const total = words.join(' ').length;
  if (total <= max) return [words.join(' ')];
  const pieces = Math.ceil(total / max), ideal = total / pieces;
  // Best cut after word i, by where the words are and how far each piece is from an even share.
  const ends: number[] = []; let n = -1; for (const w of words) ends.push((n += w.length + 1));
  const breath = (i: number): number => { const w = words[i], next = words[i + 1] ?? ''; return /[.!?…]["'’”)]*$/.test(w) ? 0 : /[—–;:]["'’”]*$/.test(w) ? 0.12 : /,["'’”]*$/.test(w) ? 0.2 : JOIN.test(next) && !JOIN.test(w) ? 0.42 : JOIN.test(w) || /^(a|an|the|my|your|his|her|our|their|its|mr|mrs|st)$/i.test(w) ? 1.3 : 0.8; };
  const best: { cost: number; from: number }[] = words.map(() => ({ cost: Infinity, from: -1 }));
  for (let i = 0; i < words.length; i++) for (let from = i; from >= 0; from--) {
    const start = from ? ends[from - 1] + 1 : 0, length = ends[i] - start;
    if (length > max && from < i) break;
    const before = from ? best[from - 1].cost : 0; if (before === Infinity) continue;
    const uneven = Math.abs(length - ideal) / ideal, cost = before + 0.35 + uneven * uneven + (length < 12 ? 0.6 : 0) + (i < words.length - 1 ? breath(i) : 0);
    if (cost < best[i].cost) best[i] = { cost, from };
  }
  const out: string[] = [];
  for (let i = words.length - 1; i >= 0; i = best[i].from - 1) out.unshift(words.slice(best[i].from, i + 1).join(' '));
  return out;
}

/** When each piece gives way to the next, as a share of the whole line, by how long each takes to say. */
export function chunkTimes(pieces: readonly string[]): number[] {
  const weight = pieces.map((p) => p.replace(/[^\p{L}\p{N}]/gu, '').length + 4 * (p.match(/[.!?…—]/g)?.length ?? 0) + 2 * (p.match(/[,;:]/g)?.length ?? 0) + 3), sum = weight.reduce((a, b) => a + b, 0);
  let at = 0; return weight.map((w) => (at += w) / sum);
}
