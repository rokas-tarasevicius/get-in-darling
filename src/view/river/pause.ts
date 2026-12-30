/** Lets the page draw before going on. */
export const pause = (): Promise<void> => new Promise((f) => setTimeout(f, 0));
/** Long work on the page's own thread, a few milliseconds at a time: `if (turn.over()) await turn.next();` */
export class Turn {
  private from = performance.now();
  constructor(private readonly ms = 4) {}
  over(): boolean { return performance.now() - this.from > this.ms; }
  async next(): Promise<void> { await pause(); this.from = performance.now(); }
}
