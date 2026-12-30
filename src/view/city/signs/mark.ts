/**
 * Logos as outlines. The drawings in `public/textures/signs/brands` only use groups, paths, circles, ellipses and rectangles, so they are read here without a
 * browser's help: a worker has none. Each ink of a logo becomes one grey picture on the lettering page, and the wall paints it in its colour.
 */
type M = readonly [number, number, number, number, number, number];
export interface Shape { tag: 'path' | 'circle' | 'ellipse' | 'rect'; d: string; /** cx cy rx ry, or x y w h. */ n: readonly [number, number, number, number]; m: M; fill: string | null; stroke: string | null; wide: number; rule: 'nonzero' | 'evenodd' }
export interface Art { box: readonly [number, number, number, number]; shapes: Shape[] }

const times = (a: M, b: M): M => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
function transform(s: string | undefined): M {
  let m: M = [1, 0, 0, 1, 0, 0]; for (const [, f, a] of (s ?? '').matchAll(/(\w+)\(([^)]*)\)/g)) { const v = a!.trim().split(/[\s,]+/).map(Number); m = times(m, f === 'translate' ? [1, 0, 0, 1, v[0]!, v[1] ?? 0] : f === 'scale' ? [v[0]!, 0, 0, v[1] ?? v[0]!, 0, 0] : f === 'rotate' ? turn(v) : f === 'matrix' ? (v as unknown as M) : [1, 0, 0, 1, 0, 0]); } return m;
}
const turn = (v: number[]): M => { const a = (v[0]! * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), x = v[1] ?? 0, y = v[2] ?? 0; return times(times([1, 0, 0, 1, x, y], [c, s, -s, c, 0, 0]), [1, 0, 0, 1, -x, -y]); };

export function readMark(svg: string): Art {
  const shapes: Shape[] = []; let box: Art['box'] = [0, 0, 1, 1]; interface State { m: M; fill: string | null; stroke: string | null; wide: number; rule: Shape['rule'] } let now: State = { m: [1, 0, 0, 1, 0, 0], fill: '#000000', stroke: null, wide: 1, rule: 'nonzero' }; const up: State[] = [];
  for (const [, close, tag, raw, empty] of svg.matchAll(/<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g)) {
    if (close) { if (tag === 'g') now = up.pop() ?? now; continue; } const a = Object.fromEntries([...raw!.matchAll(/([\w:-]+)="([^"]*)"/g)].map((q) => [q[1]!, q[2]!])) as Record<string, string | undefined>, num = (k: string, d = 0): number => (a[k] === undefined ? d : parseFloat(a[k]!));
    if (tag === 'svg') { const v = (a.viewBox ?? '').trim().split(/[\s,]+/).map(Number); if (v.length === 4) box = [v[0]!, v[1]!, v[2]!, v[3]!]; continue; }
    const paint = (k: string, was: string | null): string | null => (a[k] === undefined ? was : a[k] === 'none' ? null : a[k]!.toLowerCase()), st: State = { m: times(now.m, transform(a.transform)), fill: paint('fill', now.fill), stroke: paint('stroke', now.stroke), wide: num('stroke-width', now.wide), rule: (a['fill-rule'] as Shape['rule'] | undefined) ?? now.rule };
    if (tag === 'g') { if (!empty) { up.push(now); now = st; } continue; }
    if (tag === 'path') shapes.push({ ...st, tag, d: a.d ?? '', n: [0, 0, 0, 0] }); else if (tag === 'circle') shapes.push({ ...st, tag, d: '', n: [num('cx'), num('cy'), num('r'), num('r')] }); else if (tag === 'ellipse') shapes.push({ ...st, tag, d: '', n: [num('cx'), num('cy'), num('rx'), num('ry')] }); else if (tag === 'rect') shapes.push({ ...st, tag, d: '', n: [num('x'), num('y'), num('width'), num('height')] });
  }
  return { box, shapes };
}

/** White where this ink is to be seen, black where another one covers it. The logo fills the rectangle. */
export function paintMark(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, art: Art, ink: string, w: number, h: number): void {
  const [bx, by, bw, bh] = art.box, c = (q: string): string => (q === ink ? '#fff' : '#000'); ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip(); ctx.scale(w / bw, h / bh); ctx.translate(-bx, -by); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (const s of art.shapes) {
    let p: Path2D; if (s.tag === 'path') p = new Path2D(s.d); else { p = new Path2D(); const [a, b, r, q] = s.n; if (s.tag === 'rect') p.rect(a, b, r, q); else p.ellipse(a, b, r, q, 0, 0, Math.PI * 2); }
    ctx.save(); ctx.transform(...s.m); if (s.fill) { ctx.fillStyle = c(s.fill); ctx.fill(p, s.rule); } if (s.stroke) { ctx.strokeStyle = c(s.stroke); ctx.lineWidth = s.wide; ctx.stroke(p); } ctx.restore();
  }
  ctx.restore();
}
