/** From an empty page to a street you can drive down. The front page is up at once; everything else arrives behind it, what the first street needs first. */
import sizes from 'virtual:file-sizes';
import { mountUi, type Settings, type UiActions } from '../ui';
import type { Quality } from '../view/contracts';
import { Downloads, type Progress, type Wanted, EVERYWHERE, FIRST_PICTURES, SHARP_PICTURES } from './downloads';
import { openHooks } from './hooks-open';
import { QUICK, beginAt, describeMachine, favourOf, firstLevel, watchForFalls } from './quality';
import { readWishes } from './query';
import { note, openStorage } from './storage';
import { dialling, lineBack } from './line-back';
import { Tabs, openWire } from './tabs';
import { lookUnderTheBonnet } from './support';
import { CARDS, clear, inTrouble, trouble } from './trouble';
import { SLUG } from '../contracts/name';
import { marksHere, Pantry } from '../view/core/pantry';

const BASE = new URL(import.meta.env.BASE_URL, document.baseURI).href, /* A new name whenever the levels mean something else, so that nobody is kept on what an old one ended with. */ LEVEL = `${SLUG}.level.4`;
const pick = (test: RegExp): Wanted[] => Object.entries(sizes).filter(([path]) => test.test(path)).map(([path, bytes]) => ({ path, bytes }));
/** Who goes first while the front page is up: the map and the lists the builders cannot begin without, the first streets with the landmarks in them, the small pictures of everything, then the cab and everybody else, and last the sharper pictures of the walls: whatever takes longest from here to the screen goes first. */
const ORDER = [/^map\/(manifest|sim)|^textures\/city\/\w+\.json$/, /^(map\/tiles|models\/landmarks)\//, FIRST_PICTURES, /^models\//, /./];
/** What the loading meter is made of: bytes, then houses, then a coat of paint. */
const PARTS = { bytes: 0.76, houses: 0.2, paint: 0.04 };
/** What is said when something that is needed will not arrive. It is being tried all the while. */
const STUCK: Record<NonNullable<Progress['trouble']>, string> = {
  offline: 'The line has gone dead. Still trying: we carry on the moment it is back.', quiet: 'The line has gone quiet. Hung up and dialling again.', missing: 'Something is missing at the other end. They may be mending it. Still trying.',
};

/** The log book, as the browser keeps it. */ const SAVED = new RegExp(`^${SLUG}-(auto|[abc])-[ab]$`);
const LINE = { dead: 'No connection. You can drive on, but streets you have not been near stay bare until it is back.', back: 'The connection is back.' };

/** What is going on after the bytes are in. `houses` and `paint` go from 0 to 1. */
export interface Works { words: string; houses: number; paint: number }

export async function start(q: URLSearchParams): Promise<void> {
  const hooks = openHooks(), wishes = readWishes(q), { missing, cramped, shy, chip, pace } = lookUnderTheBonnet(true), canvas = document.getElementById('view') as HTMLCanvasElement; hooks.gpu = chip; hooks.pace = pace;
  if (missing) { document.getElementById('hello')?.remove(); trouble(CARDS.engine(missing)); return; }
  if (cramped) { document.getElementById('hello')?.remove(); trouble(shy ? CARDS.shy(location.hostname, cramped) : CARDS.cramped(cramped)); return; }

  // ---- The front page
  // Asked before every action. Settings may be written while the page is still being put together: until the other tabs are known, nothing is refused.
  let refused: (name: keyof UiActions, what: unknown) => unknown = () => undefined;
  let session: import('./session').Session | null = null; const storage = openStorage(wishes.clean ? () => null : undefined), actions = late(() => session, (name, what) => refused(name, what)), curtain = document.createElement('div'); curtain.className = 'curtain'; canvas.after(curtain);
  const ui = mountUi(document.getElementById('ui')!, { actions }); document.getElementById('hello')?.remove(); const { loading, settings, cityReady } = ui.state; if (!wishes.hud) ui.state.settings.value = { ...settings.peek(), hud: 'none' };

  const machine = describeMachine(chip); if (machine.pocket && watchForFalls(() => localStorage, document, window) && !wishes.quality) { remember(chip, 'low'); if (chosen(settings.peek())) settings.value = { ...settings.peek(), quality: 'auto' }; }

  // ---- Other tabs with the same log book
  const wire = storage.kept && !wishes.clean ? openWire() : null, tabs = wire && new Tabs({ wire, id: Math.random().toString(36).slice(2), giveUp: (write) => { try { if (write) session?.write(); } catch { /* Then the last one will have to do. */ } storage.close(); ui.open('pause'); trouble(CARDS.gone(() => take())); } });
  const take = (what?: Start): void => { void tabs?.take().then(() => { note.leave(what ? 'start' : 'carry-on', what ? JSON.stringify(what) : '1'); location.reload(); }); };
  // Whatever would write in the log book waits until the other tab has put it down.
  refused = (name, what) => { if (!tabs?.elsewhere || (name !== 'start' && name !== 'importSave')) return undefined; trouble(CARDS.two(() => take(name === 'start' ? (what as Start) : undefined), clear)); return name === 'importSave'; /* the sheet it was asked from may close */ };

  // ---- What it needs
  const pantry = new Pantry({ name: SLUG, marks: marksHere(), done: (id) => { try { localStorage.setItem(`${SLUG}.kept`, id); } catch { /* Then the page asks for the map early although it is here. */ } } }), downloads = new Downloads({ base: BASE, pantry, online: () => navigator.onLine, wide: location.protocol === 'https:' }), works: Works = { words: '', houses: 0, paint: 0 }; downloads.install(); downloads.rank = (path) => (SHARP_PICTURES.test(path) && !/\/512\//.test(path) ? ORDER.length : ORDER.findIndex((r) => r.test(path))); let ready = false, due = 0, far = 0;
  const show = (): void => {
    due = 0; const p = downloads.progress, bytes = downloads.waiting; far = Math.max(far, ready ? 1 : PARTS.bytes * downloads.share + PARTS.houses * works.houses + PARTS.paint * works.paint);
    loading.value = { done: far, label: bytes || !works.words ? p.label : works.words, ...(bytes ? { megabytes: { done: p.done / 1e6, total: p.total / 1e6 } } : {}), ready, ...(p.trouble && !ready ? { error: STUCK[p.trouble] } : {}) };
  };
  const soon = (): void => { due ||= window.setTimeout(show, 90); }; downloads.onChange(soon); const say = (w: Partial<Works>): void => { Object.assign(works, w); soon(); };
  const doneMap = downloads.expect('Unfolding the map', pick(/^map\/(manifest\.json|sim\.blt)$/)), doneCab = downloads.expect('Washing the cab', pick(/^models\/vehicles\/(cab-|surface)/)); downloads.expect('Wetting the tarmac', [...pick(FIRST_PICTURES), ...pick(EVERYWHERE)]);
  const get = (path: string): Promise<ArrayBuffer> => fetch(BASE + path).then((r) => { if (!r.ok) throw new Error(`${path}: ${r.status}`); return r.arrayBuffer(); });
  const files = { 'manifest.json': get('map/manifest.json'), 'sim.blt': get('map/sim.blt') } as Record<string, Promise<ArrayBuffer>>; void downloads.warm([...pick(FIRST_PICTURES), ...pick(EVERYWHERE), ...pick(/^models\/vehicles\/(cab-|surface)/)].map((f) => f.path));

  const reload = (): void => { note.leave('carry-on', '1'); location.reload(); };
  try {
    const { prepare } = await import('./prepare'), hoped = firstLevel(machine), suits = favourOf(hoped, pace), { favour } = settings.peek();
    session = await prepare({
      ui, canvas, curtain, storage, downloads, wishes, hooks, base: BASE, files: (path) => { const f = files[path]; delete files[path]; return f ?? get(`map/${path}`); }, pick, doneMap, doneCab, say, chip,
      quality: wishes.quality ?? chosen(settings.peek()) ?? beginAt(hoped, pace, remembered(chip), favour === 'auto' ? suits : favour), hoped, suits, quick: pace !== null && pace <= QUICK, fixed: !!wishes.quality || settings.peek().quality !== 'auto', asked: settings.peek().quality, onLevel: (q) => remember(chip, q), reload: () => { try { session?.game.save(); } catch { /* Then the last one will have to do. */ } reload(); },
    });
  } catch (e) {
    console.error(e); if (/creating WebGL/i.test(String(e))) { trouble(CARDS.engine('WebGL 2, though the browser had it a moment ago')); return; } // that is not the line
    // By itself only once, unless the line really was dead in between: what still does not arrive over a good one will not the third time either.
    const again = note.take('line') !== null; trouble(CARDS.line(!again || !navigator.onLine));
    if ((await lineBack(dialling)) || !again) { note.leave('line', '1'); location.reload(); } return;
  }

  // ---- One cab, however many tabs
  const s = session; if (tabs) {
    s.game.on('phase', (e) => tabs.drive(e.phase !== 'title')); let due = 0;
    addEventListener('storage', (e) => { if (e.key === null || SAVED.test(e.key)) { clearTimeout(due); due = window.setTimeout(() => s.reread(), 250); } });
  }

  // ---- Driving, and what can happen on the way
  let turn = 0, broken: number[] = [];
  const broke = (e: unknown): void => { console.error(e); const now = performance.now(); broken = [...broken.filter((t) => now - t < 4000), now]; if (broken.length < 4 || inTrouble()) return; try { s.game.save(); } catch { /* Then the last one will have to do. */ } trouble(CARDS.broke(e instanceof Error ? `${e.message}` : String(e), reload, () => location.reload())); };
  const one = (now: number, by?: number): void => { if (inTrouble()) return; try { s.frame(now, by); } catch (e) { broke(e); } };
  // The line can go dead at any moment. What is here stays, so there is no reason to stop, only to say it.
  let dead = false; const tell = (): void => { if (downloads.dead === dead || !ready || ui.state.screen.peek() !== 'drive') return; dead = !dead; ui.slip({ kind: 'note', text: dead ? LINE.dead : LINE.back, tone: dead ? 'bad' : 'good' }); }; downloads.onChange(tell); for (const k of ['offline', 'online']) addEventListener(k, tell);
  if (!wishes.manual) { const loop = (now: number): void => { requestAnimationFrame(loop); s.clock.beat(now); if (++turn % s.every === 0 && !s.clock.quiet) one(now); }; requestAnimationFrame(loop); }

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (s.renewing) return; try { s.game.save(); } catch { /* No room. */ } trouble(CARDS.dark(reload)); });
  canvas.addEventListener('webglcontextrestored', () => { if (!s.renewing) s.restage().then(clear, () => reload()); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) s.away(); else s.back(); }); addEventListener('pagehide', () => { s.write(); tabs?.close(); }); /* Back from another page with everything as it was: but who knows who has driven meanwhile. */ addEventListener('pageshow', (e) => { if (e.persisted && tabs) { if (s.game.view.state.phase === 'title') location.reload(); else reload(); } }); addEventListener('resize', () => s.fit());

  // The first pictures are drawn behind the wet glass, so that whatever stutters does it there.
  if (wishes.manual) for (let i = 0; i < 8; i++) one(0, 1 / 60); else { const from = s.pictures; while (s.pictures < from + 12) await new Promise((go) => setTimeout(go, 16)); }
  ready = true; note.take('line'); performance.mark('start-up ready'); downloads.rank = (path) => s.soon(path); downloads.open(); cityReady.value = true; show(); hooks.ready = true; /* With the next picture, while the glass fades: the first of it, the sound card, holds this thread up for a moment. */ requestAnimationFrame(() => setTimeout(() => void s.rest(), 120));
  const set = note.take('start'), on = note.take('carry-on'); if (wishes.straight) return;
  if (set) { try { s.actions.start(JSON.parse(set) as Start); return; } catch { /* Then from the front page. */ } } if (on && s.game.view.state.canResume) s.begin(() => s.game.resume());
}

type Start = Parameters<UiActions['start']>[0];
/** The interface is up before there is a game to answer it. Whatever is pressed until then can wait or does not matter. `no` may answer in place of the game. */
const late = (session: () => import('./session').Session | null, no: (name: keyof UiActions, what: unknown) => unknown): UiActions => new Proxy({} as UiActions, { get: (_, name: keyof UiActions) => (...a: unknown[]) => { const said = no(name, a[0]); return said !== undefined ? said : (session()?.actions[name] as ((...a: unknown[]) => unknown) | undefined)?.(...a); } });
const chosen = (s: Settings): Quality | null => (s.quality === 'auto' ? null : s.quality);
function remembered(chip: string): Quality | null { try { const [was, level] = JSON.parse(localStorage.getItem(LEVEL) ?? '[]') as [string?, Quality?]; return was === chip && level && ['low', 'medium', 'high', 'ultra'].includes(level) ? level : null; } catch { return null; } }
function remember(chip: string, level: Quality): void { try { localStorage.setItem(LEVEL, JSON.stringify([chip, level])); } catch { /* Then it is found out again next time. */ } }
