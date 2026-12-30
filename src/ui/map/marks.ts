/** Things laid on top of the printed map: marker pen, cotton, pins, the cab, and the way the sat-nav would have gone. */
export type Pen = CanvasRenderingContext2D;
type At = (x: number, z: number) => [number, number];

export function trace(g: Pen, pts: ArrayLike<number>, step: 2 | 3, at: At): void { g.beginPath(); for (let i = 0; i < pts.length; i += step) { const [x, y] = at(pts[i], pts[i + step - 1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); } }
/** Fluorescent pen, gone over once. */
export function marker(g: Pen, pts: ArrayLike<number>, step: 2 | 3, at: At, width: number, safe: boolean, done = 0): void {
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(255,70,150,.8)'; g.lineWidth = width;
  if (safe) {
    // A paper-white rim keeps the ink clear of rivers, railway lines and the dark lettering.
    g.lineWidth += 3; g.strokeStyle = '#fff';
    trace(g, done > 0 ? cutFrom(pts, step, done) : pts, step, at); g.stroke();
    g.lineWidth = width; g.strokeStyle = '#2149b6'; g.stroke(); g.restore(); return;
  }
  trace(g, done > 0 ? cutFrom(pts, step, done) : pts, step, at); g.stroke(); g.restore();
}
/** What is left of a line after `metres` of it. */
export function cutFrom(pts: ArrayLike<number>, step: 2 | 3, metres: number): number[] {
  const out: number[] = []; let run = 0, started = false; const z = step - 1;
  for (let i = step; i < pts.length; i += step) { const dx = pts[i] - pts[i - step], dz = pts[i + z] - pts[i - step + z], l = Math.hypot(dx, dz); if (!started && run + l >= metres) { const f = l ? (metres - run) / l : 0; out.push(pts[i - step] + dx * f); if (step === 3) out.push(0); out.push(pts[i - step + z] + dz * f); started = true; } if (started) { out.push(pts[i]); if (step === 3) out.push(0); out.push(pts[i + z]); } run += l; }
  return out;
}
/** Waxed cotton pulled tight between two pins, with a little shadow because it does not quite touch the paper. */
export function cotton(g: Pen, a: [number, number], b: [number, number], k: number, colour = '#c3202c'): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, sag = Math.min(7 * k, l * 0.012); g.save(); g.lineCap = 'round';
  const line = (dx: number, dy: number): void => { g.beginPath(); g.moveTo(a[0] + dx, a[1] + dy); g.quadraticCurveTo((a[0] + b[0]) / 2 + nx * sag + dx, (a[1] + b[1]) / 2 + ny * sag + dy, b[0] + dx, b[1] + dy); };
  g.strokeStyle = 'rgba(30,20,10,.28)'; g.lineWidth = 2.4 * k; line(1.6 * k, 2.6 * k); g.stroke(); g.strokeStyle = colour; g.lineWidth = 2.3 * k; line(0, 0); g.stroke(); g.strokeStyle = 'rgba(255,220,210,.45)'; g.lineWidth = 0.8 * k; g.setLineDash([2 * k, 2.5 * k]); line(-0.3 * k, -0.4 * k); g.stroke(); g.restore();
}
export function pin(g: Pen, x: number, y: number, k: number, colour: 'red' | 'green' | 'blue' | 'cream' = 'red'): void {
  const [hi, mid, lo] = { red: ['#ff9a8c', '#d3202a', '#7d0d14'], green: ['#bff0d2', '#1f7a4c', '#0c3a24'], blue: ['#bfe0ff', '#2465b1', '#0e2f5c'], cream: ['#ffffff', '#efe6cf', '#a99c7c'] }[colour]; g.save();
  g.strokeStyle = 'rgba(20,14,8,.35)'; g.lineWidth = 2.6 * k; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 9 * k, y - 7 * k); g.stroke(); g.fillStyle = 'rgba(20,14,8,.22)'; g.beginPath(); g.ellipse(x + 13 * k, y - 9 * k, 6 * k, 4.4 * k, -0.5, 0, 7); g.fill();
  g.strokeStyle = '#d8d8d8'; g.lineWidth = 1.7 * k; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4 * k, y - 15 * k); g.stroke(); const cx = x + 5 * k, cy = y - 20 * k, r = 6.6 * k, s = g.createRadialGradient(cx - 2.2 * k, cy - 2.6 * k, 0.6 * k, cx, cy, r); s.addColorStop(0, hi); s.addColorStop(0.45, mid); s.addColorStop(1, lo); g.fillStyle = s; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.restore();
}
/** The cab from above, nose up before turning. `s` is its length in pixels. */
export function cab(g: Pen, x: number, y: number, heading: number, s: number): void {
  const k = s / 48; g.save(); g.translate(x, y); g.rotate(heading); g.scale(k, k); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 6 * k; g.shadowOffsetY = 1.5 * k;
  g.fillStyle = '#fffdf6'; g.beginPath(); g.roundRect(-11.5, -25.5, 23, 51, 8); g.fill(); g.shadowColor = 'transparent'; g.fillStyle = '#17171a'; g.beginPath(); g.roundRect(-9.6, -23.6, 19.2, 47.2, [8, 8, 5, 5]); g.fill();
  g.fillStyle = '#8fa9bb'; g.beginPath(); g.moveTo(-7.6, -9); g.quadraticCurveTo(0, -13.5, 7.6, -9); g.lineTo(6.4, -4); g.quadraticCurveTo(0, -6.4, -6.4, -4); g.closePath(); g.fill(); g.beginPath(); g.moveTo(-6.6, 18); g.lineTo(6.6, 18); g.lineTo(7.4, 21); g.lineTo(-7.4, 21); g.closePath(); g.fill();
  g.fillStyle = '#ffa226'; g.beginPath(); g.roundRect(-5, -2.6, 10, 3.6, 1.2); g.fill(); g.fillStyle = '#fff1c9'; g.beginPath(); g.ellipse(-6.6, -22, 1.9, 1.3, 0.4, 0, 7); g.ellipse(6.6, -22, 1.9, 1.3, -0.4, 0, 7); g.fill(); g.restore();
}
/** Clean, thin, evenly dotted: nobody drew this by hand. */
export function satnavLine(g: Pen, pts: ArrayLike<number>, at: At, k: number): void {
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; trace(g, pts, 3, at); g.strokeStyle = '#5f7f95'; g.lineWidth = 5.6 * k; g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = 3.6 * k; g.stroke(); g.setLineDash([0.01, 7 * k]); g.strokeStyle = '#3d6b88'; g.lineWidth = 2 * k; g.stroke(); g.restore();
}
