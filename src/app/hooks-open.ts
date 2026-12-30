export interface Hooks { ready: boolean; gpu: string; [name: string]: unknown }
/** `window.__bl`, there from the first moment, so that a script can wait for `ready`. `hooks.ts` fills it once there is a game. */
export function openHooks(): Hooks { const h: Hooks = { ready: false, gpu: 'unknown', state: () => ({ phase: 'loading' }), perf: () => ({}) }; (window as unknown as { __bl: Hooks }).__bl = h; return h; }
