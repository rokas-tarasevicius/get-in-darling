import type { SimEvents } from '../contracts';

/** Events raised during a tick are held and delivered at the end of it, so listeners always see a finished world. */
export class EventQueue {
  private readonly listeners = new Map<keyof SimEvents, Set<(e: never) => void>>();
  private queue: [keyof SimEvents, SimEvents[keyof SimEvents]][] = [];
  emit = <K extends keyof SimEvents>(k: K, e: SimEvents[K]): void => { if (this.listeners.get(k)?.size) this.queue.push([k, e]); };
  on<K extends keyof SimEvents>(k: K, fn: (e: SimEvents[K]) => void): () => void {
    let set = this.listeners.get(k); if (!set) this.listeners.set(k, (set = new Set()));
    set.add(fn as (e: never) => void); return () => void set.delete(fn as (e: never) => void);
  }
  flush(): void {
    if (!this.queue.length) return;
    const now = this.queue; this.queue = [];
    for (const [k, e] of now) for (const fn of [...(this.listeners.get(k) ?? [])]) fn(e as never);
  }
}
