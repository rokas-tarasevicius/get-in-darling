/**
 * Which of the heavy files stay in the browser between visits, and by what they are known. The page brings a list of marks, one for every folder, made from what is in it (`scripts/marks.mjs`);
 * `src/view/core/pantry.ts` keeps the files and says why it is done like this. Pure rules: the release uses them too.
 */
export interface Marks { /** Changes with any of them. */ id: string; /** What `groupOf` gives, and a few letters that change with its contents. */ of: Readonly<Record<string, string>> }

/** Not the voices and the records: hundreds of megabytes, and most of them are heard once. */
const KEPT = /^(?:map|models|textures)\/|^audio\/(?:sfx\/|voice\/index\.json$)/;
/** What a path shares its mark with: its folder two steps down, or nobody when it lies straight in one of the large ones. Null for what is not kept. */
export function groupOf(path: string): string | null { if (!KEPT.test(path)) return null; const [a, b, ...rest] = path.split('/'); return a === 'audio' && b === 'voice' ? path : rest.length ? `${a}/${b}/` : path; }
