/** "Out." A story is a lot to lose by one slip of a finger, so it is held for a second, or pressed a second time while the question is up. */
export const HOLD = 0.9, AGAIN = 4;

export class Ejector {
  /** 0 to 1 while it is held. */ fill = 0;
  private down = false; private left = 0;
  /** The question is up. */
  get asking(): boolean { return this.down || this.left > 0; }
  /** True when that was the second time, and they really have to go. */
  press(): boolean { if (this.left > 0) { this.drop(); return true; } this.down = true; this.fill = 0; return false; }
  release(): void { if (!this.down) return; this.down = false; this.fill = 0; this.left = AGAIN; }
  /** Once a frame. True when it has been held long enough. */
  tick(seconds: number): boolean {
    if (this.down) { this.fill = Math.min(1, this.fill + seconds / HOLD); if (this.fill >= 1) { this.drop(); return true; } } else if (this.left > 0) this.left = Math.max(0, this.left - seconds);
    return false;
  }
  /** Never mind: we are moving again, or they have gone. */
  drop(): void { this.down = false; this.fill = this.left = 0; }
}
