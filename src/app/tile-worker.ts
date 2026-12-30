/** Unpacks map tiles away from the thread that draws. Bytes in, `TileData` out, and nothing is copied on the way back. */
import { parseTile, tileBuffers } from '../map';

export interface TileJob { id: number; file: ArrayBuffer }
export interface TileDone { id: number; tile?: Awaited<ReturnType<typeof parseTile>>; error?: string }

const port = self as unknown as { onmessage: ((e: MessageEvent<TileJob>) => void) | null; postMessage(m: TileDone, transfer?: Transferable[]): void };
port.onmessage = async ({ data: { id, file } }) => {
  try { const tile = await parseTile(file); port.postMessage({ id, tile }, tileBuffers(tile)); } catch (e) { port.postMessage({ id, error: String(e) }); }
};
