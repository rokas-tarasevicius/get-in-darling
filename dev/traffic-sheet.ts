import type { Ctx } from './traffic-ground';

/** Numbered, time-stamped pictures side by side: a minute of traffic at a glance. */
export class Sheet {
  private readonly c: OffscreenCanvas; private readonly k: OffscreenCanvasRenderingContext2D; private n = 0;
  constructor(private readonly cols: number, count: number, readonly w: number, readonly h: number, title: string, private readonly gap = 6, private readonly top = 34) {
    this.c = new OffscreenCanvas(cols * (w + gap) + gap, top + Math.ceil(count / cols) * (h + gap) + 28); this.k = this.c.getContext('2d')!;
    this.k.fillStyle = '#121417'; this.k.fillRect(0, 0, this.c.width, this.c.height); this.text(title, gap + 4, top / 2, '600 15px system-ui', '#f4f1e8');
  }
  private text(t: string, x: number, y: number, font: string, colour: string, align: CanvasTextAlign = 'left'): void { const { k } = this; k.font = font; k.fillStyle = colour; k.textAlign = align; k.textBaseline = 'middle'; k.fillText(t, x, y); }

  /** Something wrong in this picture gets it a pink frame, so that it is easy to find; something wrong out of view is only mentioned. */
  add(draw: (c: Ctx) => void, time: string, alarm: { here: string; elsewhere: string }): void {
    const { k, w, h, gap } = this, x = gap + (this.n % this.cols) * (w + gap), y = this.top + Math.floor(this.n / this.cols) * (h + gap), one = new OffscreenCanvas(w, h); draw(one.getContext('2d')!); k.drawImage(one, x, y); this.n++;
    const label = `${this.n}`, tag = (t: string, right: boolean, back: string, ink: string): void => { k.font = '700 12px system-ui'; const tw = k.measureText(t).width + 12, tx = right ? x + w - tw - 4 : x + 4; k.fillStyle = back; k.beginPath(); k.roundRect(tx, y + 4, tw, 19, 5); k.fill(); this.text(t, tx + 6, y + 14, '700 12px system-ui', ink); };
    tag(`${label}   ${time}`, false, 'rgba(14,16,19,.86)', '#ffb548'); if (alarm.elsewhere && !alarm.here) tag(`out of view: ${alarm.elsewhere}`, true, 'rgba(14,16,19,.8)', '#d9a9cf'); if (alarm.here) { tag(alarm.here, true, '#ff2bd6', '#fff'); k.strokeStyle = '#ff2bd6'; k.lineWidth = 3; k.strokeRect(x - 1.5, y - 1.5, w + 3, h + 3); }
  }
  /** A last line under the pictures. */
  foot(t: string): void { const y = this.c.height - 14; this.k.fillStyle = '#121417'; this.k.fillRect(0, y - 14, this.c.width, 28); this.text(t, this.gap + 4, y, '500 13px system-ui', '#b9b4a8'); }
  /** The picture as base64, for whoever is driving the page. */
  async png(): Promise<string> {
    const bytes = new Uint8Array(await (await this.c.convertToBlob({ type: 'image/png' })).arrayBuffer()); let out = '';
    for (let i = 0; i < bytes.length; i += 32768) out += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(out);
  }
}
