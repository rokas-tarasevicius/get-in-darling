import { Texture } from 'three';
import type { GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

let longest = Infinity;
/** Longest side of a picture on anything that is loaded from now on, in pixels. Phones have a picture of 700 x 340 and no room for more. */
export const slimTo = (pixels: number): void => { longest = pixels; };
/** The size a picture is kept at, or null if it may stay as it is. */
export function slimmed(w: number, h: number, most: number): [number, number] | null { const k = most / Math.max(w, h); return k < 1 ? [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))] : null; }
/** Has a loader make the pictures of its models smaller before they reach the graphics chip. */
export function slim(loader: GLTFLoader): GLTFLoader {
  return loader.register((parser) => ({
    name: 'slim',
    async afterRoot(_: GLTF) {
      if (longest === Infinity) return; const most = longest, all = new Map<Texture['source'], Texture>(); for (const o of parser.associations.keys()) if (o instanceof Texture) all.set(o.source, o);
      await Promise.all([...all.keys()].map(async (s) => {
        const was = s.data as ImageBitmap; if (typeof ImageBitmap === 'undefined' || !(was instanceof ImageBitmap)) return; const to = slimmed(was.width, was.height, most); if (!to) return;
        try { s.data = await createImageBitmap(was, { resizeWidth: to[0], resizeHeight: to[1], resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); s.needsUpdate = true; was.close(); } catch { /* Then it stays big. */ }
      }));
    },
  }));
}
/**
 * For a picture painted once and never again: its canvas is emptied as soon as the graphics chip has it. A canvas is two and a half megabytes that the browser takes for a
 * few bytes, so Safari is in no hurry to clear it away: in ten minutes of passers-by whose faces are painted as they come near, a thousand of them were lying about.
 */
export function once<T extends Texture>(t: T): T {
  const empty = (): void => { t.onUpdate = null; t.removeEventListener('dispose', empty); const c = t.image as HTMLCanvasElement; c.width = c.height = 0; };
  t.onUpdate = empty; t.addEventListener('dispose', empty); return t;
}
