import type { Prop } from '../../contracts/tile';

export type P2 = readonly [number, number];
/** Middle of Regent Street from the Circus to Oxford Circus. */
const REGENT: P2[] = [[-454, -667], [-474, -669], [-492, -665], [-525, -652], [-551, -644], [-590, -640], [-629, -646], [-658, -656], [-681, -669], [-697, -687], [-717, -716], [-747, -768], [-783, -831], [-820, -894], [-868, -972], [-905, -1031], [-933, -1086], [-956, -1131], [-973, -1201], [-988, -1278], [-1012, -1360]];
/** Streets whose stone fronts are floodlit: Regent Street, its lower end down to Waterloo Place, and the start of Piccadilly. */
export const LIT_STREETS: readonly P2[][] = [REGENT, [[-455, -622], [-430, -577], [-404, -530], [-380, -490]], [[-470, -622], [-520, -592], [-580, -560], [-640, -528]]];

/** Things the map does not have but every Londoner expects, in world metres. `kind` is any key of `PROPS`. */
type Extra = Omit<Prop, 'kind'> & { kind: string };
const LIST: Extra[] = [
  // the memorial stands where the map has its outline, bow towards Lower Regent Street
  { kind: 'eros-lit', x: -442.3, y: 20.15, z: -645.8, heading: 2.6, variant: 0 },
  // twin-arm standards round the memorial and along the plaza
  ...([[-452.6, -637.5, .5], [-433.4, -655.2, .5], [-429.5, -645.2, .5], [-446.8, -625.4, .5], [-463.4, -684.6, 1.2], [-411, -672.8, 1.5]] as const).map(([x, z, heading]) => ({ kind: 'lamp-ornate', x, y: 0, z, heading, variant: 1 })),
];
/** Christmas lights over Regent Street, one every 32 m from the Circus on, facing along the road. */
{ let run = 12; for (let k = 1; k < REGENT.length; k++) { const [ax, az] = REGENT[k - 1], dx = REGENT[k][0] - ax, dz = REGENT[k][1] - az, L = Math.hypot(dx, dz); for (; run < L; run += 32) LIST.push({ kind: 'xmas-angel', x: ax + (dx * run) / L, y: 0, z: az + (dz * run) / L, heading: Math.atan2(dx, -dz), variant: 0 }); run -= L; } }
/** Extras in one tile; `ground` gives the height under them. */
export const extrasFor = (i: number, j: number, ground: (x: number, z: number) => number | null, replaced: readonly number[] = []): Prop[] =>
  LIST.filter((p) => (p.kind !== 'eros-lit' || !replaced.includes(583928480)) && Math.floor(p.x / 256) === i && Math.floor(p.z / 256) === j).map((p) => ({ ...p, y: p.y || (ground(p.x, p.z) ?? 0) }) as Prop);
