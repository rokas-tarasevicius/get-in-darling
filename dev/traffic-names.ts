/** Numbered states and what they are called, so that cards say `Kerb` and not `2`. Read from the code that owns them, when it is there. */
const FILES = import.meta.glob(['/src/sim/people/person.ts']), FIELDS: Record<string, string> = { doing: 'Do', then: 'Do', was: 'Do', job: 'Job' }, known: Record<string, Record<number, string>> = {};
for (const load of Object.values(FILES)) void load().then((m) => { for (const name of new Set(Object.values(FIELDS))) { const e = (m as Record<string, unknown>)[name]; if (e && typeof e === 'object') known[name] = e as Record<number, string>; } }).catch(() => {});

/** The name of a numbered state in the field `f`, or undefined if it is not one. */
export const nameOf = (f: string, v: unknown): string | undefined => (typeof v === 'number' && f in FIELDS ? known[FIELDS[f]]?.[v] : undefined);
