/** One run a night, the same for everybody. Before: the run sheet. After: the picture to send to whoever you beat. */
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { useUi } from '../core';
import { WEATHER_WORDS, runTime } from '../format';
import { Icon, weatherIcon } from '../icons';
import { Back, Led, Plate, Press, Scope } from '../parts';
import { NAME, SLUG } from '../../contracts/name';
import { blobOf, drawCard, savePicture, SCRAMBLED, sharePicture } from './share';

export function Tonight(): JSX.Element | null {
  const ui = useUi(), s = ui.state, t = s.tonight.value, home = (): void => { s.screen.value = 'title'; }; if (!t) return null; const dark = !/^(0[7-9]|1[0-7])/.test(t.time);
  return <Scope class="tonight" onBack={home}><div class="cruise-shade" /><Back onPress={home} />
    <section class="runsheet"><header><small>Run number</small><b>{t.number}</b><span>{t.date}</span></header>
      <div class="run-ends"><small>Leave</small><Plate name={t.from} code={t.fromCode} /><i class="run-cotton" /><small>Set down</small><Plate name={t.to} code={t.toCode} /></div>
      <dl><div><dt>As the crow flies</dt><dd>{t.miles.toFixed(1)} miles</dd></div><div><dt>On the clock</dt><dd>{t.time} <Icon name={weatherIcon(t.weather, dark)} /> {WEATHER_WORDS[t.weather]}</dd></div><div><dt>The sat-nav says</dt><dd class="run-led"><Led text={runTime(t.satnavSeconds)} /></dd></div>{t.best !== null && <div><dt>Your best tonight</dt><dd class="run-led"><Led text={runTime(t.best)} /></dd></div>}</dl>
      <p>No line on the map. Everybody gets the same run, and it is gone at {t.closes}. The clock starts when you do.</p></section>
    <nav class="tonight-go title-go"><Press class="go" first onPress={() => ui.actions.start({ kind: 'tonight' })}><Plate class="big" name={t.best === null ? 'Off you go' : 'Go again'} over="Learn it first if you like" /></Press><Press class="go" onPress={() => ui.open('map')}><Plate name="Look at the map" over="Cotton is allowed" /></Press></nav></Scope>;
}

export function TonightResult(): JSX.Element | null {
  const ui = useUi(), s = ui.state, r = s.result.value, [card, setCard] = useState<HTMLCanvasElement | null>(null), [said, setSaid] = useState(''), hold = useRef<HTMLDivElement>(null), home = (): void => ui.actions.quit();
  useEffect(() => { if (!r) return; let live = true; ui.actions.noise('print'); void drawCard(s.simMap.peek(), r, location.host.includes('127.0.0.1') ? '' : `${location.host}${location.pathname}`.replace(/\/(index\.html)?$/, '')).then((c) => { if (live) setCard(c); }); return () => { live = false; }; }, [r]);
  useEffect(() => { if (card && hold.current) hold.current.replaceChildren(card); }, [card]);
  if (!r) return null; const won = r.won ?? r.seconds <= r.run.satnavSeconds, name = `${SLUG}-run-${r.run.number}.png`, gap = runTime(Math.abs(r.run.satnavSeconds - r.seconds)), words = r.share ?? `${NAME} · Tonight’s run ${r.run.number}: ${r.run.from} to ${r.run.to}. Me ${runTime(r.seconds)}, the sat-nav ${runTime(r.run.satnavSeconds)}.`;
  const send = async (keep: boolean): Promise<void> => { if (!card) return; const b = await blobOf(card); if (!b) { setSaid(SCRAMBLED); return; } if (keep) { savePicture(b, name); setSaid('It is in your downloads.'); return; } const how = await sharePicture(b, name, words); if (how === 'saved') setSaid('It is in your downloads.'); };
  const extra = [r.miles ? `${r.miles.toFixed(1)} miles` : '', r.tries && r.tries > 1 ? `go number ${r.tries}` : '', r.streak && r.streak > 1 ? `${r.streak} nights running` : '', r.fines ? `${r.fines} letter${r.fines > 1 ? 's' : ''} from the police` : ''].filter(Boolean).join(', ');
  return <Scope class="tonight done" onBack={home}><div class="cruise-shade" /><div class={`print ${card ? 'out' : ''}`} ref={hold} />
    <section class="verdict"><h1>{won ? <>You beat the sat-nav by <b>{gap}</b></> : <>The sat-nav said <b>{gap}</b> less</>}</h1><div class="verdict-meter"><span><small>You</small><Led text={runTime(r.seconds)} /></span><span><small>Sat-nav</small><Led text={runTime(r.run.satnavSeconds)} /></span></div>{extra && <p>{extra[0].toUpperCase() + extra.slice(1)}.</p>}
      <nav class="title-go"><Press class="go" first onPress={() => void send(false)}><Plate class="big" name="Show somebody" over="The picture, ready to send" /></Press><Press class="go" onPress={() => ui.actions.start({ kind: 'tonight' })}><Plate name="Go again" over="Same run, until midnight" /></Press></nav>
      <div class="title-more"><Press class="word" onPress={() => void send(true)}>Keep the picture</Press><Press class="word" onPress={() => { void navigator.clipboard?.writeText(words).then(() => setSaid('Copied.'), () => setSaid('The browser would not let me.')); }}>Copy the words</Press><Press class="word" onPress={home}>Go home</Press></div><p class="save-said" role="status">{said}</p></section></Scope>;
}
