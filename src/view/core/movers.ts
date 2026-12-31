import { Matrix4, type Vector3 } from 'three';

/** Vehicles whose way the temporal pass can follow at once. */
export const MOVERS = 16;
/** Metres from the camera beyond which it is not worth it. */
const NEAR = 60;
interface Mover { now: Matrix4; was: Matrix4; width: number; length: number; far: number; at: number }

/**
 * Where vehicles are and where they were a picture ago. Everything with a coat of its own is marked as moving in the picture, and the temporal pass then hardly believes what
 * it saw there before. For a vehicle it need not guess: this says where the same bit of paint was, so cars come out as finely as houses, parked ones too.
 */
export class Movers {
  private readonly all = new Map<unknown, Mover>(); private turn = 0; private readonly close: Mover[] = []; private readonly m = new Matrix4(); private readonly shift = new Matrix4();
  /** From a point next to the camera to the vehicle's own metres; the two empty places hold half its width and half its length. */ readonly inside = Array.from({ length: MOVERS }, () => new Matrix4());
  /** From the same point to where it was in the last picture. */ readonly back = Array.from({ length: MOVERS }, () => new Matrix4()); count = 0;
  /** `who` is anything that stays the same from picture to picture. */
  tell(who: unknown, at: Matrix4, width: number, length: number, eye: Vector3): void {
    const e = at.elements, far = Math.hypot(e[12] - eye.x, e[13] - eye.y, e[14] - eye.z) - length / 2; if (far > NEAR) return;
    let o = this.all.get(who); if (!o) this.all.set(who, (o = { now: new Matrix4(), was: new Matrix4().copy(at), width, length, far, at: 0 })); o.now.copy(at); o.far = far; o.at = this.turn;
  }
  /** `prev` takes a point next to the camera to the last picture. Call once for every picture. */
  pack(eye: Vector3, prev: Matrix4): void {
    const c = this.close; c.length = 0; for (const o of this.all.values()) if (o.at === this.turn) c.push(o); c.sort((a, b) => a.far - b.far); this.count = Math.min(MOVERS, c.length); this.shift.makeTranslation(eye.x, eye.y, eye.z);
    for (let i = 0; i < this.count; i++) { const o = c[i], n = this.inside[i].copy(o.now).invert().multiply(this.shift); this.back[i].copy(o.was).multiply(n).premultiply(this.m.makeTranslation(-eye.x, -eye.y, -eye.z)).premultiply(prev); n.elements[3] = o.width / 2 + .25; n.elements[7] = o.length / 2 + .25; }
    for (const [who, o] of this.all) if (o.at < this.turn) this.all.delete(who); else o.was.copy(o.now); this.turn++;
  }
}
