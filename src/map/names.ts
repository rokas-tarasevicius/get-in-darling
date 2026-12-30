/**
 * Streets that the source map spells in two ways, or calls something no sign says. One street has one name, or it changes on the way and counts twice among
 * those a driver has learned. Used wherever names are read, so it holds for every new bake; a name that is not here stays as it is.
 */
const SIGN: Readonly<Record<string, string>> = {
  'Grays Inn Road': 'Gray\'s Inn Road',
  'Dukes Road': 'Duke\'s Road',
  'Masons Yard': 'Mason\'s Yard',
  'Bishops Bridge Road': 'Bishop\'s Bridge Road',
  'Shorts Gardens': 'Short\'s Gardens',
  'Queens Gardens': 'Queen\'s Gardens',
  'Coopers Row': 'Cooper\'s Row',
  'Hyde Park Place Bayswater Road': 'Bayswater Road',
};
export const spelled = (name: string): string => (Object.hasOwn(SIGN, name) ? SIGN[name]! : name);
/** For each of a map's names the number under which its street goes, and the names themselves. */
export function oneName(names: readonly string[]): { names: string[]; of: number[] } {
  const at = new Map(names.map((n, i) => [n, i])), out = [...names], of = names.map((n, i) => { const s = spelled(n); if (s === n) return i; const k = at.get(s); if (k !== undefined) return k; at.set(s, i); out[i] = s; return i; });
  return { names: out, of };
}
