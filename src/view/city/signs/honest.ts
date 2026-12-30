type Pen = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
/**
 * Whether what is painted on a canvas can be read back. Firefox with `privacy.resistFingerprinting` on, Tor Browser and some extensions hand out coloured noise
 * instead, and noise on a shop front is worse than no name. The permission can come later, so ask again when it matters.
 */
export function honest(pen: Pen | null): boolean {
  if (!pen) return false; pen.save(); pen.setTransform(1, 0, 0, 1, 0, 0); pen.globalAlpha = 1; pen.globalCompositeOperation = 'source-over'; pen.fillStyle = '#000'; pen.fillRect(0, 0, 8, 2); pen.fillStyle = '#fff'; pen.fillRect(2, 0, 3, 2); pen.restore();
  let wrong = 0; try { const d = pen.getImageData(0, 0, 8, 2).data; for (let i = 0; i < 16; i++) if (Math.abs(d[i * 4] - (i % 8 >= 2 && i % 8 < 5 ? 255 : 0)) > 24) wrong++; } catch { return false; } return wrong < 3; // milder protection only changes the last bit of a few
}
