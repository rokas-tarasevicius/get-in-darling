/** Waiting for the connection to come back. A browser that says it is online may still have no way through, so somebody has to answer first. */
export interface Dialling { online(): boolean; /** True if our own page answers. */ ask(): Promise<boolean>; wait(seconds: number): Promise<void> }

/** Resolves once somebody answers: true if the line had really been dead until then, false if it was fine all along. */
export async function lineBack(o: Dialling): Promise<boolean> {
  for (let n = 0; ; n++) { if (o.online() && (await o.ask().catch(() => false))) return n > 0; await o.wait(Math.min(8, 1 + n)); }
}

export const dialling: Dialling = {
  online: () => navigator.onLine,
  ask: async () => (await fetch(location.href.split('#')[0], { method: 'HEAD', cache: 'no-store' })).ok,
  // The browser saying that it is back cuts the wait short.
  wait: (seconds) => new Promise((go) => { const over = (): void => { clearTimeout(t); removeEventListener('online', over); go(); }, t = setTimeout(over, seconds * 1000); addEventListener('online', over); }),
};
