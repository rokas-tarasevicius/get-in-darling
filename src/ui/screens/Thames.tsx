/** The picture on the calendar: the river looking east from Waterloo Bridge, printed in seven inks, with the month's weather on top. */
import type { JSX } from 'preact';
import type { WeatherPreset } from '../../contracts';
import { seeded } from '../materials';

/** Two for the sky, then far, middle and near, the water, and one bright ink. */
const INKS: string[][] = [
  ['#8794a0', '#c6cac8', '#8f999e', '#5f6d75', '#313f48', '#7b898f', '#f2a02c'], ['#cfccc3', '#ebe6da', '#c4c2ba', '#a5a6a1', '#6a6f6c', '#c0bfb7', '#e0a23a'], ['#6fa6cb', '#e3ecea', '#a3bac3', '#5d7f8f', '#294650', '#6d9fb4', '#f3c243'], ['#b3cad6', '#f8e2df', '#b2bbc7', '#74809b', '#36455a', '#93b3c4', '#f093ac'],
  ['#63b9db', '#eaf4de', '#a0c5c4', '#4d8f88', '#1c5646', '#5bacc3', '#e4482f'], ['#f3a94d', '#fde5b4', '#e29f6c', '#a65a57', '#472c43', '#e69f64', '#fff2bb'], ['#ffc93d', '#fff2c0', '#f0b464', '#c86f3f', '#642b28', '#f3c16a', '#e23c1b'], ['#e2c998', '#f7ebd1', '#cfb78f', '#98805f', '#4e4336', '#cbb78e', '#d63e2b'],
  ['#e5a243', '#fbe0a8', '#cb8d4e', '#7e5435', '#362620', '#d99e55', '#fff5cf'], ['#b09d85', '#dfcfb5', '#aa957d', '#7a5f4c', '#3a2c26', '#a2927d', '#e46c18'], ['#251f3a', '#6d4762', '#413150', '#2a2038', '#120d1c', '#392c4b', '#ff9626'], ['#182846', '#55708f', '#354b6e', '#223352', '#0d1628', '#2b4166', '#ffd47d'],
];
const CITY = 'M470 214V190H486V176H500V190H512V150L522 146V214M524 214V128H548V120L556 116V214M558 214V146L566 92H590L598 214M600 214V160Q600 118 613 100Q627 118 628 160V214M632 214V96H640V84H660V96H666V214M670 214V122Q668 104 680 102Q694 104 700 122L694 214M700 214V178H716V166H730V214Z';
const LOW = 'M0 214V188H22V180H40V188H66V176H84V190H112V170L116 158L120 170V190H150V182H176V190H198V168L202 140L206 168V188H232V180H252V192H262V214ZM402 214V186H420V172L424 148L428 172V190H446V182H470V214Z';
const PAULS = 'M262 214V184H284V160L287 150L290 160V184H296V160L299 150L302 160V184H314V168H322V150H326V138Q327 108 352 102Q377 108 378 138V150H382V168H392V184H410V214ZM349 104V92H347V84H350V72H354V84H357V92H355V104Z';
const SHARD = 'M742 214L764 34L768 50L771 40L792 214Z';

export function Thames({ month, weather }: { month: number; weather: WeatherPreset }): JSX.Element {
  const [a, b, far, mid, near, river, hot] = INKS[(month - 1 + 12) % 12], r = seeded(month * 991), dark = month === 11 || month === 12, many = (n: number, f: (i: number) => string): string => Array.from({ length: n }, (_, i) => f(i)).join('');
  const wet = weather === 'rain' || weather === 'storm' || weather === 'drizzle', lights = many(46, () => { const x = 20 + r() * 720, y = 176 + r() * 32; return `M${x.toFixed(0)} ${y.toFixed(0)}h2.4v2.8h-2.4z`; });
  const burst = (x: number, y: number, s: number, n: number): string => many(n, (i) => { const t = (i / n) * 6.283, c = Math.cos(t), d = Math.sin(t); return `M${(x + c * s * 0.32).toFixed(1)} ${(y + d * s * 0.32).toFixed(1)}L${(x + c * s).toFixed(1)} ${(y + d * s + s * 0.08).toFixed(1)}`; });
  return <svg class="thames" viewBox="0 0 800 340" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id={`sky${month}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={a} /><stop offset="1" stop-color={b} /></linearGradient></defs>
    <rect width="800" height="216" fill={`url(#sky${month})`} />
    {month >= 5 && month <= 9 && <circle cx={month === 7 ? 210 : 640} cy={month === 6 || month === 9 ? 150 : 74} r={month === 7 ? 58 : 38} fill={hot} opacity={month === 5 || month === 8 ? 0.85 : 1} />}{month === 12 && <circle cx="170" cy="62" r="22" fill="#f4ecd2" />}
    {!dark && month !== 7 && <path d="M60 74q14-22 40-14 14-20 40-8 22-6 28 12 18 0 18 10zM420 48q12-18 34-12 14-16 36-6 20-4 24 12 14 0 14 6zM640 96q10-12 26-8 12-10 26-2 14 0 16 10z" fill="#fff" opacity={wet ? 0.28 : 0.62} />}
    <path d={LOW} fill={far} /><path d={CITY} fill={far} /><path d={SHARD} fill={far} /><path d={PAULS} fill={mid} /><path d="M0 214V200H60V196H130V202H250V198H262V214ZM410 214V200H470V204H560V198H640V203H800V214Z" fill={mid} />
    {dark && <path d={lights} fill={hot} />}
    <rect y="212" width="800" height="128" fill={river} /><path d={many(26, () => { const y = 222 + r() * 74, x = r() * 760, w = 18 + r() * 70; return `M${x.toFixed(0)} ${y.toFixed(0)}h${w.toFixed(0)}`; })} stroke={b} stroke-width="2.4" opacity=".5" />{dark && <path d={many(16, () => { const x = 30 + r() * 740; return `M${x.toFixed(0)} 218v${(14 + r() * 34).toFixed(0)}`; })} stroke={hot} stroke-width="3" opacity=".5" stroke-dasharray="3 3" />}
    <path d="M0 226H800V238H0ZM0 238Q60 238 74 262H86Q100 238 180 238 262 238 276 262H288Q302 238 382 238 464 238 478 262H490Q504 238 584 238 666 238 680 262H692Q706 238 800 238V226H0Z" fill={mid} opacity=".9" />
    {weather === 'fog' && <><rect y="96" width="800" height="54" fill={b} opacity=".72" /><rect y="160" width="800" height="40" fill={b} opacity=".8" /><rect y="214" width="800" height="26" fill={b} opacity=".55" /></>}
    {/* the bridge we are standing on, and somebody we know going over it */}<path d="M0 296H800V340H0Z" fill={near} /><path d={many(41, (i) => `M${i * 20 + 4} 282V298`)} stroke={near} stroke-width="3" /><path d="M0 281H800" stroke={near} stroke-width="5" />
    <g transform="translate(500 212) scale(.36)"><path d="M39 218Q33 212 35 200 36 188 41 182L42 152Q43 142 57 139L133 127 183 72Q193 58 220 56 320 50 425 60 467 64 481 80L508 128Q515 134 517 146L519 180Q523 190 521 200 521 212 515 218Z" fill={near} /><path d="M163 122L200 74Q222 68 257 67V122ZM267 122V67H380V122ZM390 122V68Q440 70 460 78 474 100 486 122Z" fill={b} opacity={dark ? 0.35 : 0.8} /><path d="M203 55L207 40H249L253 55Z" fill={hot} /><circle cx="125" cy="205" r="36" fill={near} stroke={river} stroke-width="5" /><circle cx="423" cy="205" r="36" fill={near} stroke={river} stroke-width="5" /></g>
    {wet && <path d={many(weather === 'drizzle' ? 60 : 130, () => { const x = r() * 840, y = r() * 330, l = 9 + r() * 14; return `M${x.toFixed(0)} ${y.toFixed(0)}l${(-l * 0.32).toFixed(1)} ${l.toFixed(1)}`; })} stroke={dark ? '#c9b7d8' : '#fff'} stroke-width="1.6" opacity=".6" />}
    {weather === 'windy' && <path d="M40 120q90-26 150 0t140 0M300 66q80-22 130 0t120-2M520 150q70-20 120 0t110-2" stroke="#fff" stroke-width="3" fill="none" opacity=".8" stroke-linecap="round" />}
    {weather === 'heat' && <path d="M110 74a100 100 0 0 0 200 0M90 74a120 120 0 0 0 240 0" stroke={hot} stroke-width="3" fill="none" opacity=".35" />}
    {month === 4 && <path d={many(70, () => { const x = r() * 260, y = r() * 90 * (1 - x / 300); return `M${x.toFixed(0)} ${y.toFixed(0)}h.1`; })} stroke={hot} stroke-width="11" stroke-linecap="round" opacity=".9" />}
    {(month === 9 || month === 10) && <path d={many(26, () => `M${(r() * 800).toFixed(0)} ${(r() * 280).toFixed(0)}l7-4`)} stroke={month === 10 ? hot : '#a8551f'} stroke-width="5" stroke-linecap="round" />}
    {month === 11 && <g fill="none" stroke-width="3" stroke-linecap="round"><path d={burst(180, 70, 46, 18)} stroke={hot} /><path d={burst(430, 52, 34, 14)} stroke="#ff6f8f" /><path d={burst(660, 60, 26, 12)} stroke="#9fd6ff" /></g>}
    {weather === 'snow' && <><path d={many(110, () => `M${(r() * 800).toFixed(0)} ${(r() * 330).toFixed(0)}h.1`)} stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".9" /><path d="M0 279H800M0 225H800" stroke="#fff" stroke-width="4" /></>}
    {weather === 'storm' && <path d="M250 20L226 70H246L218 128" stroke={hot} stroke-width="5" fill="none" stroke-linejoin="round" />}
  </svg>;
}
