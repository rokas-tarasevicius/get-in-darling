/** The clock is stopped: same plates as the front page, over the street you stopped in. */
import type { JSX } from 'preact';
import { bleep } from '../talk/clean';
import { useUi } from '../core';
import { MONTHS, money, ordinal } from '../format';
import { Icon } from '../icons';
import { bookingWords } from '../hud/Hud';
import { Cap, FullScreen, LicencePlate, Plate, Press, Scope } from '../parts';
import type { Action } from '../settings';

/** The keys people stop to look for. The rest are in the settings. */
const HANDY: [Action[], string][] = [[['throttle', 'brake'], 'go and stop'], [['left', 'right'], 'steer'], [['savoy'], 'turn right round'], [['handbrake'], 'handbrake'], [['light'], 'the orange light'], [['camera'], 'sit somewhere else'], [['radio'], 'another station'], [['horn'], 'horn'], [['map'], 'map']];

const NTH = ['No', 'First', 'Second', 'Third', 'Fourth', 'Fifth'], WORDS = ['none', 'one', 'two', 'three', 'four', 'five'];
export function Pause(): JSX.Element {
  const ui = useUi(), s = ui.state, shift = s.shift.value, fare = s.job.value, can = s.can.value;
  const where = shift.mode === 'story' ? `${MONTHS[shift.month - 1]}, ${shift.shift === 'night' ? 'nights' : 'days'}` : shift.mode === 'cruise' ? 'Off the books' : 'Tonight’s run';
  return <Scope class="pause">
    <div class="title-shade" />
    <div class="pause-in">
      <LicencePlate number={s.saves.value[0]?.plate ?? 'London'} top="London" bottom={where} />
      <p class="pause-line">{shift.mode === 'story' ? `${NTH[shift.job] ?? ordinal(shift.job)} fare of ${WORDS[shift.jobs] ?? shift.jobs}${fare && !fare.street ? ', still in the back' : ''}. ` : null}{money(shift.takings)} so far.</p>
      <nav class="title-go">
        <Press class="go" first onPress={() => ui.close()}><Plate class="big" name="Carry on" over="The meter is stopped. So is London" /></Press>
        <Press class="go" onPress={() => ui.open('map')}><Plate name="Map" over="London, in one book" /></Press>
        {can.skip && <Press class="go" onPress={() => { ui.close(true); ui.actions.skip?.(); }}><Plate name="Later on" over={shift.home ? 'Straight to the hut' : shift.next ? bookingWords(shift.next) : 'Skip the empty road'} /></Press>}
        {(can.throwOut || can.stopFirst) && <Press class="go" disabled={!can.throwOut} onPress={() => { ui.close(true); ui.actions.throwOut?.(); }}><Plate name="Out you get" over={can.throwOut ? 'They can walk from here' : 'Stop first'} /></Press>}
        <Press class="go" onPress={() => ui.open('photo')}><Plate name="Take a photo" over="Nobody will move" /></Press>
      </nav>
      <RadioSet />
      <div class="title-more"><Press class="word" onPress={() => ui.open('settings')}>Settings</Press><Press class="word" onPress={() => ui.open('saves')}>Saved cabs</Press>{ui.device.value === 'touch' && <FullScreen class="word" />}<Press class="word" onPress={() => { ui.close(true); ui.actions.quit(); }}>Go home</Press></div>
    </div>
    {ui.device.value !== 'touch' && <dl class="pause-keys strip">{HANDY.map(([keys, words]) => <div key={words}><dt>{keys.map((k) => <Cap key={k} action={k} />)}</dt><dd>{words}</dd></div>)}</dl>}
  </Scope>;
}

/** The set in the dash. Left and right go round the stations, pressing it turns it on and off. */
function RadioSet(): JSX.Element | null {
  const ui = useUi(), r = ui.state.radio.value, { tune } = ui.actions; if (!r || !tune) return null; const turn = (by: 1 | -1): void => { ui.actions.noise('ratchet'); tune(by > 0 ? 'next' : 'previous'); };
  return <div class="radio-set"><Press class="radio-face" label={r.on ? `Radio, ${r.name}` : 'Radio, off'} adjust={turn} onPress={() => tune('power')}><span class="radio-lcd"><b>{r.on ? r.name : 'Off'}</b><i>{r.on ? r.mhz : ''}</i><small>{r.on ? (ui.state.settings.value.swearing ? r.text : bleep(r.text)) || 'Finding it' : /^(rain|drizzle|storm)$/.test(ui.sim?.weather.preset ?? '') ? 'Just the rain, then' : 'Just the traffic, then'}</small></span></Press>
    <button type="button" tabIndex={-1} class="radio-key" aria-label="Station before" onClick={() => turn(-1)}><Icon name="back" /></button><button type="button" tabIndex={-1} class="radio-key" aria-label="Next station" onClick={() => turn(1)}><Icon name="forward" /></button></div>;
}
