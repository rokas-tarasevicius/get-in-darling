/** A small state store: read `state`, `set` a patch, `subscribe` to changes. The page can wrap it in signals or anything else. */
export interface ReadStore<T extends object> { readonly state: Readonly<T>; subscribe(fn: (now: Readonly<T>, before: Readonly<T>) => void): () => void }
export interface Store<T extends object> extends ReadStore<T> { set(patch: Partial<T>): void }

export function createStore<T extends object>(initial: T): Store<T> {
  let state: Readonly<T> = initial;
  const listeners = new Set<(now: Readonly<T>, before: Readonly<T>) => void>();
  return {
    get state() { return state; },
    set(patch) {
      let changed = false;
      for (const k in patch) if (!Object.is(patch[k], state[k])) { changed = true; break; }
      if (!changed) return;
      const before = state; state = { ...state, ...patch };
      for (const fn of [...listeners]) fn(state, before);
    },
    subscribe(fn) { listeners.add(fn); return () => void listeners.delete(fn); },
  };
}

/** Named things that happen once: a sound, a receipt, a street learned. */
export interface Emitter<E> { on<K extends keyof E>(k: K, fn: (e: E[K]) => void): () => void }
export class Events<E> implements Emitter<E> {
  private readonly listeners = new Map<keyof E, Set<(e: never) => void>>();
  on<K extends keyof E>(k: K, fn: (e: E[K]) => void): () => void { let s = this.listeners.get(k); if (!s) this.listeners.set(k, (s = new Set())); s.add(fn as (e: never) => void); return () => void s!.delete(fn as (e: never) => void); }
  emit<K extends keyof E>(k: K, e: E[K]): void { for (const fn of [...(this.listeners.get(k) ?? [])]) (fn as (e: E[K]) => void)(e); }
}
