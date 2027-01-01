/** Unpacks and measures the map away from the thread that draws: first what is known of the whole city, then square by square. Bytes in, plain numbers out, and nothing is copied on the way. */
import { mapBuffers, measureMap, measurePiece, type MapMade, type PieceHead, type PieceMade } from '../map';

/** `k` is the number of the square, or -1 for the core. */
export interface MapJob { k: number; bytes: ArrayBuffer }
export type MapDone = { k: number } & ({ map: MapMade } | { piece: PieceMade } | { error: string });
const port = self as unknown as { onmessage: ((e: MessageEvent<MapJob>) => void) | null; postMessage(m: MapDone, transfer?: Transferable[]): void };
/** Squares may be here before the core. They are measured by what it says. */ let known!: (h: PieceHead) => void; const head = new Promise<PieceHead>((go) => { known = go; });
port.onmessage = async ({ data: { k, bytes } }) => {
  try {
    if (k < 0) { const map = await measureMap(bytes), { pieces, counts, terrain, cells } = map.head; known({ pieces, counts, terrain, cells }); port.postMessage({ k, map }, mapBuffers(map)); }
    else { const piece = await measurePiece(bytes, k, await head); port.postMessage({ k, piece }, mapBuffers(piece)); }
  } catch (e) { port.postMessage({ k, error: String(e) }); }
};
