import { Vector3, type PerspectiveCamera } from 'three';
import type { CabState } from '../../contracts';
import { mounted } from './onboard';

let veil: HTMLCanvasElement | undefined, backing: HTMLStyleElement | undefined;
const at = new Vector3();
// Trace the light guide around each cluster on the sculpted cab, in cab space.
// The mesh pivots are well behind the glass. The top edge rises towards the outside.
const guide = [
  [0.732, 0.64, -2.276], [0.8, 0.64, -2.19], [0.781, 0.993, -2.18],
  [0.739, 0.959, -2.248], [0.722, 0.925, -2.268],
] as const;

/** Expose only the rear lenses, the edge of the boot and the road immediately behind the cab.
 * Keep the veil between the city and the controls so that a driver can always turn the lamps back on.
 * The model's running lights go out with the headlights, so relight the two lenses here. */
export function afterglow(camera: PerspectiveCamera, cab?: CabState): void {
  if (!cab) {
    if (veil) { veil.remove(); veil = undefined; backing?.remove(); backing = undefined; }
    return;
  }
  if (typeof document === 'undefined') return;
  if (!veil) {
    const view = document.getElementById('view'); if (!view) return;
    veil = document.createElement('canvas');
    veil.setAttribute('aria-hidden', 'true');
    veil.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none';
    view.after(veil);
    // The HUD supplies plain black for a view without a tunnel camera. Let the camera
    // supply that background while it is active, keeping subtitles and answers on top.
    backing = document.createElement('style');
    backing.textContent = '[data-tunnel="dark"] #ui .hud { background-color: transparent; }';
    document.head.append(backing);
  }
  const ctx = veil.getContext('2d'); if (!ctx) return;
  const scale = Math.min(1, 1440 / Math.max(innerWidth, innerHeight));
  const w = Math.round(innerWidth * scale), h = Math.round(innerHeight * scale);
  if (veil.width !== w || veil.height !== h) { veil.width = w; veil.height = h; }
  ctx.fillStyle = 'black'; ctx.fillRect(0, 0, w, h);
  camera.updateMatrixWorld();
  const pool = (x: number, y: number, rx: number, ry: number, colour: string): void => {
    ctx.save(); ctx.translate(x, y); ctx.scale(rx, ry);
    const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    light.addColorStop(0, colour); light.addColorStop(1, 'transparent');
    ctx.fillStyle = light; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
  };
  for (const side of [-1, 1]) {
    mounted(cab, cab.pitch, cab.roll, side * 0.761, 0.8, -2.23, at);
    at.applyMatrix4(camera.matrixWorldInverse); if (at.z > -0.25) continue;
    const m = Math.min(h, -h * camera.projectionMatrix.elements[5] / (2 * at.z));
    at.applyMatrix4(camera.projectionMatrix);
    const x = (at.x + 1) * w / 2, y = (1 - at.y) * h / 2;
    mounted(cab, cab.pitch, cab.roll, side * 0.761, 0, -3.1, at); at.project(camera);
    const tx = (at.x + 1) * w / 2, ty = (1 - at.y) * h / 2;
    ctx.globalCompositeOperation = 'destination-out';
    pool(x, y, m * 1.15, m * 0.95, '#0009');
    pool(tx, ty, m * 1.45, m * 0.62, '#0005');
    ctx.globalCompositeOperation = 'source-over';
    pool(tx, ty, m * 1.3, m * 0.56, '#ce120656');
    pool(x, y, m * 0.63, m * 0.65, '#ff130777');
    pool(x, y, m * 0.17, m * 0.35, '#ff170ab0');
    ctx.beginPath();
    for (const [right, up, ahead] of guide) {
      mounted(cab, cab.pitch, cab.roll, side * right, up, ahead, at); at.project(camera);
      ctx.lineTo((at.x + 1) * w / 2, (1 - at.y) * h / 2);
    }
    ctx.closePath(); ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(1.5, 0.029 * m); ctx.strokeStyle = '#ff2913'; ctx.stroke();
    ctx.lineWidth = Math.max(0.5, 0.009 * m); ctx.strokeStyle = '#ff9454'; ctx.stroke();
  }
}
