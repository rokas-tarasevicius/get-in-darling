/** When something goes wrong there is always a card on the windscreen that says what, in the game's own voice, and at least one way on. */
import './app.css';

export interface Way { words: string; under?: string; go(): void }
export interface Trouble { /** On the roof light. */ sign: string; title: string; text: string; /** For whoever has to fix it. */ detail?: string; ways: Way[]; /** Covers everything, because there is nothing behind it. */ solid?: boolean }

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, name: string, ...inside: (Node | string)[]): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); e.className = name; e.append(...inside); return e; };
let shown: HTMLElement | null = null;

/** Puts a card up in place of any other. Returns a way to take it down. */
export function trouble(t: Trouble): () => void {
  clear(); const ways = t.ways.map((w) => { const b = el('button', 'go', el('span', 'plate big', ...(w.under ? [el('small', '', w.under)] : []), el('b', '', w.words))); b.type = 'button'; b.onclick = () => w.go(); return b; });
  const card = el('div', 'trouble-in', el('span', 'roof', el('span', 'roof-lens', el('span', 'roof-words', t.sign))), el('h2', '', t.title), el('p', '', t.text), el('nav', 'title-go', ...ways), ...(t.detail ? [el('p', 'trouble-detail', t.detail)] : []));
  card.setAttribute('role', 'alertdialog'); card.setAttribute('aria-label', t.title); const root = (shown = el('div', `bl trouble ${t.solid ? 'solid' : ''}`, card));
  // The interface behind it must not hear the keys that work the card.
  root.addEventListener('keydown', (e) => { e.stopPropagation(); const at = ways.indexOf(document.activeElement as HTMLButtonElement); if (/^Arrow(Up|Down)$/.test(e.code) || e.code === 'Tab') { e.preventDefault(); ways[(at + (e.code === 'ArrowUp' || e.shiftKey ? ways.length - 1 : 1)) % ways.length]?.focus(); } });
  document.body.append(root); ways[0]?.focus({ preventScroll: true }); return () => { if (shown === root) clear(); };
}
export function clear(): void { if (!shown) return; shown.remove(); shown = null; window.dispatchEvent(new Event('card-gone')); /* the interface puts its highlight back */ }
export const inTrouble = (): boolean => shown !== null;

const again: Way = { words: 'Try again', under: 'Turn the key', go: () => location.reload() };
export const CARDS = {
  /** No WebGL 2, or no way to unpack the map. */
  engine: (missing: string): Trouble => ({ sign: 'SORRY', solid: true, title: 'There is no engine in this browser.', text: /WebGL/.test(missing) ? 'The city is drawn by your graphics chip, through something called WebGL 2, and this browser either has not got it or has it switched off. Chrome, Edge, Firefox and Safari all have it if they are not too old. If yours is new, look in its settings for “graphics acceleration” and turn it on.' : 'This browser is too old to unpack the city. An update will do it, or Chrome, Edge, Firefox or Safari from the last few years.', detail: `Missing: ${missing}`, ways: [again] }),
  /** WebGL 2 with less room than the city takes. */
  cramped: (detail: string): Trouble => ({ sign: 'SORRY', solid: true, title: 'London will not fit in here.', text: 'This browser gives us less of your graphics chip than the city takes. Another browser on the same machine may well do it: Chrome, Edge, Firefox and Safari are all worth a try.', detail, ways: [again] }),
  /** The same, because of a privacy setting that can be told to make an exception. */
  shy: (host: string, detail: string): Trouble => ({ sign: 'NO ENTRY', solid: true, title: 'This browser is keeping your graphics chip to itself.', text: 'It is set to resist fingerprinting, which is fair enough, but it leaves us too little of the chip to draw London with. Nothing in this game wants to know who you are. You can let this one page through: open about:config, look for the setting below and put this address in it. Or come back in another browser.', detail: `privacy.resistFingerprinting.exemptedDomains = ${host}   (${detail})`, ways: [again] }),
  /** The graphics chip dropped everything. */
  dark: (reload: () => void): Trouble => ({ sign: 'HOLD ON', title: 'All the lights have gone out.', text: 'The graphics chip has dropped the whole of London. It usually picks it up again in a few seconds. Your night is written down.', ways: [{ words: 'Start her again', under: 'If it takes too long', go: reload }] }),
  /** Something of ours broke. */
  broke: (detail: string, carryOn: () => void, home: () => void): Trouble => ({ sign: 'OUT OF SERVICE', title: 'Something has come loose under the bonnet.', text: 'That was us, not you. Your night is written down, up to a few seconds ago.', detail, ways: [{ words: 'Carry on', under: 'From where you were', go: carryOn }, { words: 'Front page', go: home }] }),
  /** Another tab of this browser is driving. */
  two: (take: () => void, leave: () => void): Trouble => ({ sign: 'ONE CAB', solid: true, title: 'The cab is out already.', text: 'The game is running in another tab or window of this browser. There is only one log book, and two of you writing in it would make a mess. Take the cab here and the other tab saves and stops.', ways: [{ words: 'Drive it here', under: 'Nothing is lost', go: take }, { words: 'Leave it there', under: 'Back to the front page', go: leave }] }),
  /** The cab has been taken out from another tab. */
  gone: (take: () => void): Trouble => ({ sign: 'NOT IN', solid: true, title: 'You are driving in another tab now.', text: 'Everything up to that moment is written down, and this page has stopped. You can close it.', ways: [{ words: 'Bring it back here', under: 'The other tab saves and stops', go: take }] }),
  /** Part of the game itself would not download. `waiting`: the page opens itself again as soon as there is a line. */
  line: (waiting: boolean): Trouble => ({ sign: 'NO SIGNAL', solid: true, title: 'The line went dead.', text: waiting ? 'Part of the game did not arrive. Whatever did is kept, and we carry on by ourselves the moment the line is back.' : 'Part of the game did not arrive, twice now. Check your connection, then try again: whatever did arrive is kept.', ways: [again] }),
};
