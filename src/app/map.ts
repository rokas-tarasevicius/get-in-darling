import type { SimMap } from '../contracts';
import { measureMap, openMap, type MapMade } from '../map';
import type { MapDone } from './map-worker';

/**
 * The map the simulation drives on. Two thirds of the work of opening it are done by a worker, a third of a second in which this thread builds other things. Where a worker will not
 * start, or stumbles, it is done here: the same work, only later.
 */
export async function readMap(file: Promise<ArrayBuffer>, make: () => Pick<Worker, 'postMessage' | 'terminate' | 'onmessage' | 'onerror'> = () => new Worker(new URL('./map-worker.ts', import.meta.url), { type: 'module', name: 'map' })): Promise<SimMap> {
  let w: ReturnType<typeof make> | null = null; try { w = make(); } catch { /* Then here. */ } let lost = !w; if (w) w.onerror = (e) => { e.preventDefault(); lost = true; };
  try {
    // The worker is hired before the file is here, and gets a copy: if it dies, this thread still has the bytes.
    const bytes = await file, made = lost || !w ? null : await new Promise<MapMade | null>((go) => { w.onmessage = ({ data }: MessageEvent<MapDone>) => go('map' in data ? data.map : null); w.onerror = (e) => { e.preventDefault(); go(null); }; w.postMessage(bytes); }); return openMap(made ?? (await measureMap(bytes)));
  } finally { w?.terminate(); }
}
