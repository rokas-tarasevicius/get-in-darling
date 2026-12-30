/** Unpacks pictures away from the main thread, for browsers that would do it there: see `decode.ts`. */
export interface Packed { id: number; b: Blob; o: ImageBitmapOptions; /** Take it to pieces with `ImageDecoder`: in Firefox the other way is by the main thread, whoever asks. */ apart?: boolean }
export interface Unpacked { id: number; m: ImageBitmap | null }
const port = self as unknown as { onmessage: ((e: MessageEvent<Packed>) => void) | null; postMessage(m: Unpacked, move?: Transferable[]): void };
/** The parts of `ImageDecoder` that are used here. TypeScript does not know it yet. */
interface Frame { codedWidth: number; codedHeight: number; copyTo(to: Uint8ClampedArray, o: { format: 'RGBA' }): Promise<unknown>; close(): void }
type Opener = new (o: { data: ArrayBuffer; type: string; premultiplyAlpha: 'none'; colorSpaceConversion: 'none' }) => { decode(): Promise<{ image: Frame }>; close(): void };

/** Null for a picture with see-through parts: the colour under them does not come out right this way. */
async function takeApart(b: Blob, o: ImageBitmapOptions): Promise<ImageBitmap | null> {
  const by = new (globalThis as unknown as { ImageDecoder: Opener }).ImageDecoder({ data: await b.arrayBuffer(), type: b.type, premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  try {
    const { image } = await by.decode(), { codedWidth: w, codedHeight: h } = image, all = new Uint8ClampedArray(w * h * 4); try { await image.copyTo(all, { format: 'RGBA' }); } finally { image.close(); }
    for (let k = 3; k < all.length; k += 4) if (all[k]! < 255) return null; return await createImageBitmap(new ImageData(all, w, h), o);
  } finally { by.close(); }
}
port.onmessage = ({ data: { id, b, o, apart } }) => {
  (apart ? takeApart(b, o).catch(() => null) : Promise.resolve(null)).then((m) => m ?? createImageBitmap(b, o)).then((m) => port.postMessage({ id, m }, [m]), () => port.postMessage({ id, m: null }));
};
