/** Unpacks and measures the map away from the thread that draws. Bytes in, plain numbers out, and nothing is copied on the way. */
import { mapBuffers, measureMap, type MapMade } from '../map';

export type MapDone = { map: MapMade } | { error: string };
const port = self as unknown as { onmessage: ((e: MessageEvent<ArrayBuffer>) => void) | null; postMessage(m: MapDone, transfer?: Transferable[]): void };
port.onmessage = async ({ data }) => { try { const map = await measureMap(data); port.postMessage({ map }, mapBuffers(map)); } catch (e) { port.postMessage({ error: String(e) }); } };
