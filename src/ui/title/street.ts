/**
 * What stands behind the front page until London has arrived: the same picture, out of focus. It weighs a few kilobytes, lies exactly where the real one will be, and when
 * that is there it only has to come into focus.
 */
import { canvas } from '../materials';
import { signPlace, upright } from './frame';

export class SoftStreet {
  private readonly g: CanvasRenderingContext2D; private w = 0; private h = 0;
  constructor(private readonly box: HTMLElement, private readonly image: HTMLImageElement) { const [c, g] = canvas(1, 1); box.append(c); this.g = g; this.fit(); }
  fit(): void {
    const { box, image: i, g } = this, w = box.clientWidth, h = box.clientHeight, iw = i.naturalWidth, ih = i.naturalHeight; if (!w || !h || !iw || (w === this.w && h === this.h)) return; this.w = g.canvas.width = w; this.h = g.canvas.height = h;
    // The lamp on the roof goes where the page will have it. Whatever that leaves bare at an edge is filled with the same picture, stretched.
    const from = signPlace(iw, ih, true), to = signPlace(w, h, true), s = (to.width * w) / (from.width * iw); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, w, h); g.drawImage(i, to.x * w - from.x * iw * s, to.y * h - from.y * ih * s, iw * s, ih * s);
  }
  wipe(done: () => void): void { this.box.classList.add('gone', 'focus'); done(); }
  step(_dt: number): void { /* Nothing falls. */ }
  dispose(): void { this.box.replaceChildren(); }
}
/** Which of the two pictures fits this screen. */
export const softStreet = (wide: string, tall: string): string => (upright(innerWidth, innerHeight) ? tall : wide);
