/** Fig. 1 of the workshop manual: the cab from the near side, to scale, 1 unit to a centimetre. */
import type { JSX } from 'preact';
import type { Upgrade } from '../state';

/** Where each thing Shelley can change is, and where its number sits. */
export const PARTS: Record<Upgrade['part'], { x: number; y: number; lx: number; ly: number; r: number }> = {
  motor: { x: 423, y: 205, lx: 470, ly: 268, r: 24 }, tyres: { x: 101, y: 230, lx: 58, ly: 268, r: 15 }, brakes: { x: 125, y: 205, lx: 178, ly: 268, r: 19 }, springs: { x: 125, y: 158, lx: 74, ly: 92, r: 15 },
  button: { x: 178, y: 134, lx: 128, ly: 40, r: 9 }, light: { x: 228, y: 49, lx: 300, ly: 22, r: 27 }, battery: { x: 290, y: 212, lx: 290, ly: 268, r: 17 }, cabin: { x: 330, y: 150, lx: 420, ly: 22, r: 26 },
};
const wheel = (x: number): JSX.Element => <g><circle cx={x} cy={205} r={35} /><circle cx={x} cy={205} r={33} stroke-width=".5" /><circle cx={x} cy={205} r={23.5} /><circle cx={x} cy={205} r={5} /><circle cx={x} cy={205} r={14} stroke-dasharray="2 2.4" stroke-width=".7" />{Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5, c = Math.cos(a), s = Math.sin(a); return <path key={i} d={`M${x + c * 6} ${205 + s * 6}L${(x + Math.cos(a - 0.12) * 22).toFixed(1)} ${(205 + Math.sin(a - 0.12) * 22).toFixed(1)}M${x + c * 6} ${205 + s * 6}L${(x + Math.cos(a + 0.12) * 22).toFixed(1)} ${(205 + Math.sin(a + 0.12) * 22).toFixed(1)}`} stroke-width=".8" />; })}</g>;

export function CabDrawing({ upgrades, hot }: { upgrades: Upgrade[]; hot: Upgrade['part'] | null }): JSX.Element {
  const seen = [...new Set(upgrades.map((u) => u.part))];
  return <svg class="cab-drawing" viewBox="0 0 560 292" fill="none" stroke="#24211d" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Side view of the cab">
    <path d="M8 240.5H552" stroke-width=".8" stroke-dasharray="14 5 3 5" /><path d="M125 246v9M423 246v9M125 251h298" stroke-width=".6" /><text x="274" y="263" class="fig-num">2,985</text>
    <path class="cab-body" d="M39 218Q33 212 35 200Q36 188 41 182L42 152Q43 142 57 139L133 127L183 72Q193 58 220 56Q320 50 425 60Q467 64 481 80L508 128Q515 134 517 146L519 180Q523 190 521 200Q521 212 515 218H466A43 43 0 0 0 380 218H168A43 43 0 0 0 82 218Z" />
    {/* glass */}<path class="cab-glass" d="M163 122L200 74Q222 68 257 67V122ZM267 122V67H380V122ZM390 122V68Q440 70 460 78Q474 100 486 122Z" /><path d="M146 125L189 76" stroke-width=".8" />
    {/* waist, sills and doors */}<path d="M133 127Q320 122 512 133M166 212H382" stroke-width=".9" /><path d="M157 126V178Q160 206 176 212M262 125V212M385 125V180Q378 188 374 200" /><path d="M240 141h13M272 141h13" stroke-width="2.6" /><path d="M157 139H42M519 178H467M41 184H84" stroke-width=".7" />
    {/* face */}<path d="M43 150L56 143M43 157L56 150M43 164L56 158M44 171L57 166" stroke-width=".8" /><ellipse cx="68" cy="157" rx="7.5" ry="10" /><ellipse cx="68" cy="157" rx="4" ry="6" stroke-width=".7" /><path d="M37 196H78M506 140Q515 142 516 160H505Z" />
    <path d="M151 122Q143 112 150 107H160Q165 112 162 122Z" fill="#f4eee0" /><path d="M205 54L208 44Q209 41 213 41H243Q247 41 248 44L251 54Z" class="cab-light" /><text x="228" y="51.3" class="fig-taxi">TAXI</text>
    {/* inside, as if the paint were thin */}<g stroke-width=".75" stroke-dasharray="4 3"><path d="M262 78V200M186 128Q196 134 197 150M200 196L206 160Q208 146 220 146H232L238 100H248L246 160L240 196M352 200V160Q353 150 364 150H384L402 96H414L404 170V200M268 158H284V200M204 146L186 136" /><circle cx="182" cy="140" r="8" transform="skewX(-14) translate(35 0)" /></g>
    <path d="M205 206H374V216H205ZM240 206V216M275 206V216M310 206V216M345 206V216" stroke-width=".7" /><path d="M407 192H439V214H407ZM412 192V186H434V192" stroke-width=".9" /><path d="M119 176L131 172L119 168L131 164L119 160L131 156L119 152L125 148" stroke-width=".9" />
    {wheel(125)}{wheel(423)}
    {seen.map((p, i) => { const q = PARTS[p], fitted = upgrades.some((u) => u.part === p && u.state === 'fitted'); return <g key={p} class={`callout ${hot === p ? 'hot' : ''} ${fitted ? 'fitted' : ''}`}><circle class="callout-ring" cx={q.x} cy={q.y} r={q.r} pathLength="1" /><path d={`M${q.x + (q.lx - q.x) * 0.16} ${q.y + (q.ly - q.y) * 0.16}L${q.lx} ${q.ly}`} stroke-width=".8" /><circle cx={q.lx} cy={q.ly} r="11" class="callout-disc" /><text x={q.lx} y={q.ly + 4.5} class="callout-num">{i + 1}</text></g>; })}
  </svg>;
}
