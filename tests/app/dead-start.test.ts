import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

/** The little script in the head of `index.html`, in a page made of cardboard. `up`: the game has taken over from the name on the black page. */
function page(up = false) {
  const heard = new Map<string, (e: object) => void>(), said: string[] = []; let loads = 0; const script = [...readFileSync('index.html', 'utf8').matchAll(/<script>([^]*?)<\/script>/g)].map((m) => m[1]!).find((t) => t.includes('bl-load-failed'))!;
  const box = { append: (p: { textContent: string }) => void said.push(p.textContent) }, document = { getElementById: () => (up ? null : box), createElement: () => ({}) };
  new Function('document', 'location', 'addEventListener', 'HTMLScriptElement', script)(document, { reload: () => { loads++; } }, (k: string, f: (e: object) => void) => heard.set(k, f), { prototype: { noModule: false } });
  return { hear: (k: string, e: object = {}) => heard.get(k)!(e), said, get loads() { return loads; }, start: () => { up = true; } };
}
it('opens the page anew when the line is back and our program had not arrived, and not for a counter of visits that somebody blocks', () => {
  const ours = page(); ours.hear('error', { target: { tagName: 'SCRIPT', type: 'module' } }); expect(ours.said).toHaveLength(1); ours.hear('online'); expect(ours.loads).toBe(1);
  const counter = page(); counter.hear('error', { target: { tagName: 'SCRIPT', type: '' } }); expect(counter.said).toEqual([]); counter.hear('online'); expect(counter.loads).toBe(0);
  const driving = page(); driving.hear('bl-load-failed', { detail: new TypeError('no') }); driving.start(); driving.hear('online'); expect(driving.loads).toBe(0);
});
