/** Teaches by doing: at most one short prompt at a time, gone the moment it has been done, and never twice. The words are the interface's. */
import type { CabFittings } from '../contracts';

export type LessonId = 'go' | 'steer' | 'light' | 'hail' | 'answer' | 'savoy' | 'map' | 'buslane' | 'drop' | 'satnav' | 'knowledge' | 'view' | /** At the edge of the map: how to turn round. Comes back every time, unlike the rest. */ 'edge' | /** Nose against a wall: how to get away from it. Comes back too. */ 'back' | keyof CabFittings;
export interface Lesson { id: LessonId; /** 0 to 1. */ done: number }
export interface Now { speed: number; steer: number; light: boolean; fare: boolean; riding: boolean; /** To the nearest arm in the air, or to the booking. */ toPickup: number; /** They ask for the Savoy turn, and it has never been done. */ turn: boolean; toDrop: number; asked: boolean; boarded: boolean; arrived: boolean; fares: number; seconds: number; satnav: boolean; /** The parts the cab has. */ fittings?: CabFittings; /** On the pedal for a while, and something solid in front does not give. */ stuck?: boolean }
/** Shown for this long, then taken as read. */
const READ: Partial<Record<LessonId, number>> = { buslane: 7, satnav: 9, knowledge: 7, map: 8, view: 8, savoy: 14, edge: 8, back: 8, mirror: 8, lights: 8, jump: 8, brassHorn: 8 };
/** The parts of the cab, in the order they are worth a word. One a ride at most, once somebody has sat in the back for so many seconds, and never on the first ride: there is enough to learn on that. */
const PARTS = ['mirror', 'jump', 'brassHorn', 'lights'] as const, SETTLED = 45, isPart = (id?: LessonId): boolean => (PARTS as readonly (LessonId | undefined)[]).includes(id);

export class Lessons {
  now: Lesson | null = null; private t = 0; private linger = 0; private shown = 0; /** Seconds with somebody in the back. */ private aboard = 0; private told = false;
  constructor(/** Kept in the save. */ private readonly learned: string[]) {}
  private want(id: LessonId): void { if (!this.now && !this.learned.includes(id)) { this.now = { id, done: 0 }; this.t = 0; } }
  /** The player has done it, however they found out. */
  did(id: LessonId): void { if (this.now?.id === id) { this.now = { id, done: 1 }; this.linger = 0.9; } if (id !== 'edge' && id !== 'back' && !this.learned.includes(id)) this.learned.push(id); }
  /** The road ends here. This cannot wait for whatever else is up. */
  turnBack(): void { this.now = { id: 'edge', done: 0 }; this.t = this.linger = 0; }
  /** Something came up that is worth a word. */
  hint(id: LessonId): void { this.want(id); }
  /** Ten times a second while driving. */
  step(dt: number, n: Now): void {
    this.t += dt; this.shown += dt;
    if (n.stuck && this.now?.id !== 'back' && this.now?.id !== 'edge') { this.now = { id: 'back', done: 0 }; this.t = this.linger = 0; }
    if (this.linger > 0) { this.linger -= dt; if (this.linger <= 0) this.now = null; return; }
    // It may have gone past unread at the kerb. When a passenger asks for it, it stays until it has been done.
    if (n.turn && this.now?.id !== 'savoy' && this.now?.id !== 'edge' && this.now?.id !== 'back') { this.now = { id: 'savoy', done: 0 }; this.t = 0; }
    // On a straight street nobody has to steer. An arm in the air, a question or the kerb they want matters more.
    const pressing = n.asked ? 'answer' : n.riding && n.toDrop < 130 ? 'drop' : !n.fare && n.toPickup < 110 ? 'hail' : null;
    if (this.now?.id === 'steer' && pressing && !this.learned.includes(pressing)) this.now = null;
    // Nor does anybody have to know what a switch is for. It comes back when there is nothing to answer.
    if (n.riding) this.aboard += dt; else { this.aboard = 0; this.told = false; }
    if (isPart(this.now?.id) && (pressing || !n.riding)) { this.now = null; this.told = false; }
    const l = this.now;
    if (l) {
      const read = l.id === 'savoy' && n.turn ? 0 : READ[l.id]; let done = l.done;
      if (l.id === 'go') done = Math.min(1, Math.max(done, Math.abs(n.speed) / 5)); else if (l.id === 'steer') done = Math.min(1, done + Math.abs(n.steer) * dt * 0.9);
      else if (l.id === 'hail') { if (n.boarded) done = 1; else if (n.toPickup > 220) { this.now = null; return; } } else if (l.id === 'answer') { if (!n.asked) done = 1; } else if (l.id === 'drop') { if (n.arrived) done = 1; else if (!n.riding) { this.now = null; return; } }
      else if (l.id === 'light') { if (n.light || n.fare) done = 1; } else if (l.id === 'knowledge' && n.satnav) done = 1; else if (l.id === 'back') { if (Math.abs(n.speed) > 0.5) done = 1; else if (n.stuck) this.t = 0; }
      if (read && this.t > read) done = 1;
      if (done !== l.done) { if (done >= 1) this.did(l.id); else this.now = { id: l.id, done }; }
      return;
    }
    if (n.seconds > 1) this.want('go');
    if (n.asked) this.want('answer'); else if (n.riding && n.toDrop < 130) this.want('drop'); else if (!n.fare && n.toPickup < 150 && this.learned.includes('go')) this.want('hail');
    if (this.learned.includes('go')) this.want('steer');
    if (!n.fare && !n.light && n.seconds > 20) this.want('light');
    if (n.fares >= 1 && !n.fare && Math.abs(n.speed) < 4 && n.seconds > 60) this.want('savoy'); if (n.fares >= 2 && !n.fare) this.want('map'); if (n.fares >= 3 && !n.fare) this.want('view');
    const part = !this.now && !this.told && !pressing && n.fares >= 1 && this.aboard > SETTLED && PARTS.find((p) => n.fittings?.[p] && !this.learned.includes(p)); if (part) { this.want(part); this.told = true; }
  }
}
