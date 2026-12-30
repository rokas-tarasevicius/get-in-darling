/**
 * The title's backdrop: a wet windscreen with London out of focus behind it. The street is one of our own frames, blurred
 * until it weighs 16 KB; every drop on the glass is drawn here and shows the street upside down, as real ones do.
 * When the city is ready the wipers come across once and take the picture with them.
 */
import { canvas, seeded } from '../materials';

interface Drop { x: number; y: number; r: number; v: number; next: number }
export class WetGlass {
  private readonly picture: CanvasRenderingContext2D; private readonly water: CanvasRenderingContext2D; private readonly blades: HTMLElement[];
  private tiny: HTMLCanvasElement | null = null; private w = 0; private h = 0; private k = 1; private count = 0; private runners: Drop[] = []; private due = 0; private sweep: { t: number; last: number; all: boolean; done?: () => void } | null = null; private idle = 5; private readonly r = seeded(1931); gone = false;
  constructor(private readonly box: HTMLElement, private readonly image: HTMLImageElement, private readonly still: boolean) {
    const add = (): CanvasRenderingContext2D => { const [c, g] = canvas(1, 1); box.append(c); return g; };
    this.picture = add(); this.water = add(); this.blades = [0, 1].map(() => { const b = document.createElement('i'); box.append(b); return b; });
    this.fit();
  }
  /** Two pivots under the bottom edge, working in step like the pair on a cab. One is enough on an upright phone. */
  private pivots(): { x: number; y: number; reach: number }[] { const { w, h } = this; return w > h ? [{ x: w * 0.3, y: h * 1.06, reach: Math.hypot(w * 0.44, h * 1.02) }, { x: w * 0.76, y: h * 1.06, reach: Math.hypot(w * 0.44, h * 1.02) }] : [{ x: w * 0.5, y: h * 1.04, reach: h * 1.02 }]; }
  fit(): void {
    const w = this.box.clientWidth, h = this.box.clientHeight; if (!w || !h || !this.image.naturalWidth || (w === this.w && h === this.h)) return;
    this.k = Math.min(1.5, devicePixelRatio || 1); this.w = Math.round(w * this.k); this.h = Math.round(h * this.k); this.count = 0; this.runners = [];
    for (const g of [this.picture, this.water]) { g.canvas.width = this.w; g.canvas.height = this.h; }
    const i = this.image, s = Math.max(this.w / i.naturalWidth, this.h / i.naturalHeight), dw = i.naturalWidth * s, dh = i.naturalHeight * s;
    this.picture.imageSmoothingQuality = 'high'; this.picture.drawImage(i, (this.w - dw) / 2, (this.h - dh) / 2, dw, dh);
    const [c, g] = canvas(56, Math.max(8, (56 * this.h) / this.w)); g.filter = 'brightness(1.35) contrast(1.15)'; g.translate(c.width, c.height); g.scale(-1, -1); g.drawImage(this.picture.canvas, 0, 0, c.width, c.height); this.tiny = c;
    for (let n = (this.w * this.h) / (this.k * this.k * 1500); n > 0; n--) this.fall();
  }
  private drop(x: number, y: number, r: number, tall = 1): void {
    const g = this.water, t = this.tiny; if (!t) return; const k = this.k;
    // Drizzle: too small to see a street in, just a prick of light with a dark side.
    if (r < 1.9 * k) { g.fillStyle = 'rgba(6,8,14,.34)'; g.beginPath(); g.arc(x, y - r * 0.2, r, 0, 7); g.fill(); g.fillStyle = 'rgba(255,240,214,.42)'; g.beginPath(); g.arc(x, y + r * 0.35, r * 0.62, 0, 7); g.fill(); return; }
    const wob = this.r() * 0.5 - 0.25, shape = (): void => { g.beginPath(); g.moveTo(x - r, y); g.bezierCurveTo(x - r * (1 + wob * 0.3), y + r * tall * 1.24, x + r * (1 - wob * 0.3), y + r * tall * 1.24, x + r, y); g.bezierCurveTo(x + r * (0.96 + wob * 0.3), y - r * tall * 1.2, x - r * (0.96 - wob * 0.3), y - r * tall * 1.2, x - r, y); };
    g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = r * 0.7; g.shadowOffsetY = r * 0.25; g.fillStyle = 'rgba(8,10,16,.8)'; shape(); g.fill(); g.restore();
    g.save(); shape(); g.clip();
    const sw = t.width * 0.7, sh = t.height * 0.7, u = 1 - x / this.w, v = 1 - y / this.h; g.drawImage(t, Math.max(0, Math.min(t.width - sw, u * t.width - sw / 2)), Math.max(0, Math.min(t.height - sh, v * t.height - sh / 2)), sw, sh, x - r * 1.1, y - r * tall * 1.1, r * 2.2, r * tall * 2.2);
    const s = g.createLinearGradient(0, y - r * tall, 0, y + r * tall); s.addColorStop(0, 'rgba(3,5,10,.62)'); s.addColorStop(0.42, 'rgba(3,5,10,.12)'); s.addColorStop(0.75, 'rgba(255,240,214,.1)'); s.addColorStop(1, 'rgba(255,240,214,.42)'); g.fillStyle = s; g.fillRect(x - r * 1.2, y - r * tall * 1.3, r * 2.4, r * tall * 2.6); g.restore();
    if (r > 2.6 * k) { g.fillStyle = 'rgba(255,252,244,.85)'; g.beginPath(); g.ellipse(x - r * 0.36, y - r * tall * 0.4, r * 0.15, r * 0.1, -0.6, 0, 7); g.fill(); }
  }
  private fall(): void {
    const r = this.r, dice = r(), size = (dice < 0.72 ? 0.5 + r() * 1.2 : dice < 0.95 ? 1.9 + r() * 2.6 : 4.5 + r() * 5.2) * this.k; this.drop(r() * this.w, r() * this.h, size, 1 + r() * 0.22); this.count++;
  }
  private angle(t: number): number { return -1.36 + 2.62 * t; }
  /** Clears what a blade passed over between two moments of the sweep. */
  private clear(from: number, to: number, all: boolean): void {
    for (const p of this.pivots()) for (const g of all ? [this.water, this.picture] : [this.water]) { g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); const a = Math.min(from, to) - Math.PI / 2 - 0.012, b = Math.max(from, to) - Math.PI / 2 + 0.012; g.arc(p.x, p.y, p.reach, a, b); g.arc(p.x, p.y, p.reach * 0.1, b, a, true); g.closePath(); g.fill(); g.restore(); }
  }
  /** One pass that takes the picture too, so whatever is behind the interface shows. */
  wipe(done: () => void): void { if (this.gone) return done(); if (this.still || !this.w) { this.finish(); return done(); } this.sweep = { t: 0, last: 0, all: true, done }; }
  private finish(): void { this.gone = true; this.box.classList.add('gone'); }
  step(dt: number): void {
    if (dt <= 0 || this.gone || this.still || !this.w) return;
    const { r, k } = this, s = this.sweep;
    if (s) {
      s.t += dt / (s.all ? 0.72 : 0.62); const ease = (x: number): number => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, x)), there = s.all ? ease(s.t) : s.t < 1 ? ease(s.t) : 1 - ease(s.t - 1), at = this.angle(1 - there);
      if (s.t <= 1 || !s.all) this.clear(s.last || this.angle(1), at, s.all); s.last = at; this.pivots().forEach((p, i) => { const b = this.blades[i]; b.style.cssText = `display:block;left:${p.x / k}px;top:${(p.y - p.reach) / k}px;height:${(p.reach * 0.98) / k}px;transform:rotate(${at}rad)`; });
      this.runners = this.runners.filter(() => false);
      if (s.t >= (s.all ? 1 : 2)) { this.sweep = null; this.count = 0; this.idle = 7 + r() * 4; for (const b of this.blades) b.style.display = 'none'; if (s.all) { this.finish(); s.done?.(); } }
      return;
    }
    if ((this.idle -= dt) < 0) { this.sweep = { t: 0, last: 0, all: false }; return; }
    this.due += dt * 120; while (this.due > 1) { this.due--; if (this.count < 1500) this.fall(); }
    if (this.runners.length < 5 && r() < dt * 1.4) this.runners.push({ x: r() * this.w, y: r() * this.h * 0.5, r: (3.6 + r() * 3.4) * k, v: 40 * k, next: 0 });
    for (const d of this.runners) {
      const old = d.y; d.v += (r() < 0.04 ? -d.v * 0.8 : 190 * k * dt * (0.4 + r())); d.y += d.v * dt; d.x += (r() - 0.5) * 0.7 * k; const g = this.water;
      g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.ellipse(d.x, old, d.r * 1.12, d.r * 2.3 + (d.y - old), 0, 0, 7); g.fill(); g.restore();
      if ((d.next -= d.y - old) < 0) { d.next = (9 + r() * 26) * k; this.drop(d.x + (r() - 0.5) * d.r * 0.5, old - d.r * 2.5, d.r * (0.16 + r() * 0.26)); }
      this.drop(d.x, d.y, d.r, 1.28);
    }
    this.runners = this.runners.filter((d) => d.y < this.h + 30);
  }
  dispose(): void { this.box.replaceChildren(); }
}
