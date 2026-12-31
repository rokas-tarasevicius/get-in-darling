import { Color, Vector3 } from 'three';
import type { Clock, WeatherState } from '../../contracts/sim';
import type { LightEnv } from './env';

const RAD = Math.PI / 180, LAT = 51.51 * RAD, LON = -.13, SL = Math.sin(LAT), CL = Math.cos(LAT);
const MONTH0 = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const step = (a: number, b: number, x: number): number => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lum = (r: number, g: number, b: number): number => .2126 * r + .7152 * g + .0722 * b;
const lumC = (c: Color): number => lum(c.r, c.g, c.b);

/** What the dome needs beyond `LightEnv`: where things really are and the colours of the sky. All raw radiance, before exposure. */
export interface SkyState {
  /** Towards the sun, also when it is below the horizon. */ readonly sun: Vector3; /** Degrees, with refraction. */ sunAlt: number;
  readonly moon: Vector3; moonAlt: number; /** Lit part of the disc, 0 new to 1 full. */ moonLit: number;
  /** Local sidereal time, radians: turns the stars. */ sidereal: number;
  /** Clear sky: top, horizon away from the sun, horizon under the sun. */ readonly zen: Color; readonly anti: Color; readonly side: Color;
  /** How far the horizon colours reach up. */ band: number;
  /** Bright halo round the sun. */ readonly glow: Color;
  /** Mean of the cloud layer overhead and at the horizon. */ readonly cloudHi: Color; readonly cloudLo: Color;
  /** Broken cloud: its sunny side, and its grey base. */ readonly lit: Color; readonly shade: Color;
  /** City light on the underside of cloud, and in the air between the streets. */ readonly city: Color; readonly mist: Color;
  /** Light on high thin cloud, which sees the sun after we have lost it. */ readonly high: Color;
  readonly disc: Color; readonly moonCol: Color;
  /** 0 to 1: how much sky is covered; how far the cloud has closed into one sheet; how dark and ragged it is. */ cover: number; solid: number; heavy: number;
  /** Vertical optical depth of the fog, `fog * fogHeight`. */ tau: number;
}
const STATES = new WeakMap<LightEnv, SkyState>();
/** The sky that belongs to an env filled by `computeEnv`. Same object for the life of that env. */
export function skyState(env: LightEnv): SkyState {
  let s = STATES.get(env);
  if (!s) {
    const c = (): Color => new Color(0, 0, 0);
    STATES.set(env, s = { sun: new Vector3(0, -1, 0), sunAlt: -90, moon: new Vector3(0, -1, 0), moonAlt: -90, moonLit: 0, sidereal: 0, zen: c(), anti: c(), side: c(), band: .3, glow: c(), cloudHi: c(), cloudLo: c(), lit: c(), shade: c(), city: c(), mist: c(), high: c(), disc: c(), moonCol: c(), cover: 0, solid: 0, heavy: 0, tau: 0 });
  }
  return s;
}

/** Clocks go forward on 29 March and back on 25 October, as in 2026, the year the game takes its sun and moon from. */
export const isBst = (c: Pick<Clock, 'month' | 'day' | 'minutes'>): boolean =>
  (c.month > 3 && c.month < 10) || (c.month === 3 && (c.day > 29 || (c.day === 29 && c.minutes >= 60))) || (c.month === 10 && (c.day < 25 || (c.day === 25 && c.minutes < 120)));
/** Days since noon on 1 January 2000, universal time. */
const days = (c: Pick<Clock, 'month' | 'day' | 'minutes'>): number => 9496.5 + MONTH0[c.month - 1] + c.day - 1 + (c.minutes - (isBst(c) ? 60 : 0)) / 1440;

/** Right ascension (radians) and sine of declination to a direction in the world: +x east, -z north. Returns the altitude in degrees. */
function place(ra: number, sinDec: number, lst: number, parallax: number, out: Vector3): number {
  const cd = Math.sqrt(Math.max(0, 1 - sinDec * sinDec)), H = lst - ra, ch = Math.cos(H);
  out.set(-cd * Math.sin(H), SL * sinDec + CL * cd * ch - parallax, -(CL * sinDec - SL * cd * ch)).normalize();
  let a = Math.asin(out.y) / RAD;
  // The air bends light up by half a degree at the horizon. Fades out below it, where nobody can tell.
  const b = Math.max(a, -1); a += (1.02 / Math.tan((b + 10.3 / (b + 5.11)) * RAD) / 60) * clamp01((a + 4) / 3);
  const y = Math.sin(a * RAD), k = Math.sqrt((1 - y * y) / Math.max(1e-9, out.x * out.x + out.z * out.z)); out.set(out.x * k, y, out.z * k);
  return a;
}
const wave = (a: number, b: number, T: number): number => Math.sin((a + b * T) * RAD);
/** Sun and moon over central London at a local clock time. Good to about 0.02 degrees for the sun and 0.3 for the moon. */
export function placeSky(clock: Pick<Clock, 'month' | 'day' | 'minutes'>, s: Pick<SkyState, 'sun' | 'sunAlt' | 'moon' | 'moonAlt' | 'moonLit' | 'sidereal'>): void {
  const d = days(clock), T = d / 36525, g = (357.529 + .98560028 * d) * RAD, e = (23.439 - 3.6e-7 * d) * RAD, ce = Math.cos(e), se = Math.sin(e);
  const L = (280.459 + .98564736 * d + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD, lst = (((18.697374558 + 24.06570982441908 * d) * 15 + LON) % 360) * RAD;
  s.sidereal = lst; s.sunAlt = place(Math.atan2(ce * Math.sin(L), Math.cos(L)), se * Math.sin(L), lst, 0, s.sun);
  const lon = (218.32 + 481267.881 * T + 6.29 * wave(135, 477198.87, T) - 1.27 * wave(259.3, -413335.36, T) + .66 * wave(235.7, 890534.22, T) + .21 * wave(269.9, 954397.74, T) - .19 * wave(357.5, 35999.05, T) - .11 * wave(186.5, 966404.03, T)) * RAD;
  const lat = (5.13 * wave(93.3, 483202.02, T) + .28 * wave(228.2, 960400.89, T) - .28 * wave(318.3, 6003.15, T) - .17 * wave(217.6, -407332.21, T)) * RAD, cb = Math.cos(lat), sb = Math.sin(lat);
  s.moonAlt = place(Math.atan2(ce * cb * Math.sin(lon) - se * sb, cb * Math.cos(lon)), se * cb * Math.sin(lon) + ce * sb, lst, .0166, s.moon);
  s.moonLit = (1 - cb * Math.cos(lon - L)) / 2;
}

/**
 * Clear sky by height of the sun: degrees; light on open ground (raw, so 1 = 20 lux); reach of the horizon colours; then linear colours for the top,
 * the horizon opposite the sun, the horizon under it, and an overcast sky at that hour. Only the ratios inside a row matter: the level is the second number.
 */
const KEYS: readonly (readonly number[])[] = [
  [-90, 2e-6, .14, .09, .19, .50, .13, .21, .48, .14, .22, .48, .60, .92, 1.75],
  [-18, 3e-5, .14, .09, .19, .50, .13, .21, .48, .17, .23, .47, .60, .92, 1.75],
  [-12, 4e-4, .13, .09, .19, .50, .13, .22, .49, .42, .33, .44, .60, .92, 1.75],
  [-9, .008, .13, .09, .19, .50, .14, .23, .49, .95, .55, .42, .59, .92, 1.78],
  [-6, .17, .15, .09, .19, .50, .16, .25, .49, 1.7, .84, .42, .58, .93, 1.80],
  [-4, 1.4, .17, .095, .195, .48, .20, .27, .48, 2.0, .97, .39, .66, .95, 1.60],
  [-2, 9, .20, .10, .20, .46, .28, .30, .47, 2.1, 1.0, .37, .78, .97, 1.38],
  [0, 35, .21, .10, .205, .45, .38, .36, .47, 2.0, .96, .28, .90, .985, 1.18],
  [3, 100, .17, .095, .225, .48, .40, .46, .58, 1.86, 1.06, .28, .99, .995, 1.04],
  [8, 230, .13, .09, .23, .53, .41, .535, .72, 1.55, 1.06, .38, 1.03, .997, .95],
  [20, 430, .17, .10, .24, .60, .43, .605, .85, .93, .92, .74, 1.035, 1.0, .94],
  [40, 640, .23, .115, .255, .63, .46, .64, .93, .62, .78, .98, 1.03, 1.0, .945],
  [65, 790, .26, .12, .265, .66, .48, .67, .96, .56, .74, .98, 1.02, 1.0, .955],
];
/** A bright sky is held back a little, as any phone camera does, so that its cloud still shows above a street that is exposed right. `SOFT` is also in `dome.ts`. */
export const SOFT = .12;
const LOGE = KEYS.map((k) => Math.log(k[1])), row = new Float64Array(15);
function key(h: number): void {
  let i = 0; while (i < KEYS.length - 2 && h > KEYS[i + 1][0]) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = clamp01((h - a[0]) / (b[0] - a[0]));
  for (let j = 2; j < 15; j++) row[j] = mix(a[j], b[j], t);
  row[1] = Math.exp(mix(LOGE[i], LOGE[i + 1], t));
}

/** Direct sun before cloud, on a surface facing it: 128,000 lux through the air mass, bluer light lost first. */
function direct(h: number, haze: number, out: Color): Color {
  if (h < -.9) return out.setRGB(0, 0, 0);
  const a = Math.max(h, -.4), m = 1 / (Math.sin(a * RAD) + .50572 * (a + 6.07995) ** -1.6364), k = 6400 * step(-.9, .5, h);
  return out.setRGB(k * Math.exp(-m * (.205 + .1 * haze)), k * Math.exp(-m * (.255 + .115 * haze)), k * Math.exp(-m * (.365 + .14 * haze)));
}

/** Directions for adding up the dome, in a frame where the sun stands over +x: spread by the cosine to the normal, so the plain mean is irradiance / pi. */
const UP: number[][] = [], WALL: number[][] = [];
for (let i = 0; i < 5; i++) for (let j = 0; j < 8; j++) {
  const c = Math.sqrt((i + .5) / 5), s = Math.sqrt(1 - c * c), p = ((j + .5 + (i % 2) * .5) / 8) * 2 * Math.PI, u = s * Math.cos(p), v = s * Math.sin(p);
  UP.push([u, c, v]); WALL.push([c, u, v]);
}
let R = 0, G = 0, B = 0;
/** `slow`: red reaches less far up from the horizon than green and blue, so that gold goes over into blue by way of a pale yellow and not of lilac. */
const blend = (slow: number, zen: number, anti: number, side: number, glow: number, hi: number, lo: number, q: number, t: number, y: number, k: number): number => mix(mix(zen, mix(anti, side, q), t * (1 - slow * (1 - t))) + glow, mix(lo, hi, y), k);
/** Mean radiance of the sky towards a direction, in the sun's frame. The same sum as `skyApprox` in `dome.ts`: change both or neither. */
function radiance(s: SkyState, x: number, y: number, z: number, haze: Color | null): void {
  const hl = Math.max(1e-4, Math.hypot(x, z)), c = x * Math.cos(s.sunAlt * RAD) + y * Math.sin(s.sunAlt * RAD), g1 = 1 - Math.exp(-s.band / 1.012), t = clamp01((1 - Math.exp(-s.band / (y + .012)) - g1) / (1 - g1));
  let q = .5 + .5 * x / hl; q *= q; const m = 1 / (1 + 45 * (1 - c)), gl = m * Math.sqrt(m), k = 1 - (1 - s.cover * (.72 + .28 * s.solid)) ** (1 + .3 / (y + .2));
  const v = Math.exp(-s.tau / (y + .004)), hz = haze ?? s.zen, u = haze ? v : 1, n = 1 + .25 * m;
  R = mix(hz.r, blend(.30, s.zen.r, s.anti.r, s.side.r, s.glow.r * gl, s.cloudHi.r * n, s.cloudLo.r * n, q, t, y, k), u); G = mix(hz.g, blend(.08, s.zen.g, s.anti.g, s.side.g, s.glow.g * gl, s.cloudHi.g * n, s.cloudLo.g * n, q, t, y, k), u); B = mix(hz.b, blend(.10, s.zen.b, s.anti.b, s.side.b, s.glow.b * gl, s.cloudHi.b * n, s.cloudLo.b * n, q, t, y, k), u);
}
/** Irradiance / pi from the whole dome. `turn` faces a wall to the sun (1) or away from it (-1); 0 is open ground. */
function gather(s: SkyState, turn: number, haze: Color | null, ground: Color, out: Color): void {
  const D = turn ? WALL : UP; let r = 0, g = 0, b = 0;
  for (let i = 0; i < D.length; i++) {
    const d = D[i]; if (d[1] <= 0) { r += ground.r; g += ground.g; b += ground.b; continue; }
    radiance(s, turn ? d[0] * turn : d[0], d[1], d[2], haze); r += R; g += G; b += B;
  }
  out.setRGB(r / D.length, g / D.length, b / D.length);
}

const D = new Color(), GROUND = new Color(), T1 = new Color();
/** Towards the grey of a closed sky, keeping the brightness. */
const toGrey = (c: Color, t: number): void => { const l = lumC(c); c.lerp(T1.setRGB(row[12] * l, row[13] * l, row[14] * l), t); };
/**
 * The light of an hour in some weather. Everything is in the units of `env.ts` and in one convention: a matt surface shows `albedo * light * exposure`,
 * for the sun (times the cosine) just as for the sky and the lamps, with no further division by pi. Nothing is allocated after the first call for an env.
 * `passing` says what the cloud that is drawn just now does to the light (`SkyDome.over`); without it the sun shines all the time, by the average for that weather.
 */
export function computeEnv(clock: Clock, w: WeatherState, out: LightEnv, passing?: (sun: Vector3, cover: number, solid: number) => { sun: number; sky: number }): void {
  const s = skyState(out); placeSky(clock, s);
  const h = s.sunAlt, c = clamp01(w.cloud), rain = clamp01(w.rain), snow = clamp01(w.snow), sinH = Math.max(0, s.sun.y);
  key(h); direct(h, w.haze, D);
  s.cover = c; s.solid = step(.62, .95, c); s.heavy = clamp01(rain * .95 + snow * .25);

  // Fog first: it decides how much of the rest gets through.
  out.fog = .0001 + .00022 * w.haze + .0021 * rain + .0045 * snow + .028 * clamp01(w.fog) ** 1.6;
  out.fogHeight = mix(mix(150, 110, rain), 60, step(0, .6, w.fog)); s.tau = out.fog * out.fogHeight;
  const veil = Math.exp(-s.tau / Math.max(sinH, .06)), now = passing && h > -1 ? passing(s.sun, c, s.solid) : null, through = (now ? now.sun * (1 - step(.74, .96, c)) : 1 - step(.3, .93, c)) * (1 - .8 * rain) * veil;

  // Day and dusk. A closed cloud passes a sixth of the light, rain cloud far less; broken cloud is white and makes the shade brighter.
  const Ed = row[1], all = Ed + lumC(D) * sinH, pass = mix(.36, mix(.3, .17, step(-2, 12, h)), step(.45, .95, c)) * mix(1, .3, rain ** 1.3) * (1 + .15 * w.snowCover) * (1 - .3 * w.fog), over = all * pass;
  s.band = row[2]; s.zen.setRGB(row[3], row[4], row[5]); s.anti.setRGB(row[6], row[7], row[8]); s.side.setRGB(row[9], row[10], row[11]);
  s.glow.setRGB(0, 0, 0); const cover = s.cover; s.cover = 0; GROUND.setRGB(0, 0, 0); gather(s, 0, null, GROUND, T1); s.cover = cover;
  // The halo brings the other quarter.
  const k = .74 * Ed / lumC(T1); s.zen.multiplyScalar(k); s.anti.multiplyScalar(k); s.side.multiplyScalar(k);
  // Fog and rain have no blue top and no golden side: they are grey right through.
  const grey = .85 * step(.0008, .012, out.fog); toGrey(s.zen, grey); toGrey(s.anti, grey); toGrey(s.side, grey);
  s.glow.copy(D).multiplyScalar((.07 + .22 * w.haze) * (1 - grey));
  // Cloud: `over` spread like a real grey sky, brightest overhead. Under a storm the light comes in low, below the edge of the cloud.
  const hi = over * mix(1.18, .85, s.heavy), lo = over * mix(.66, 1.12, s.heavy);
  s.shade.setRGB(row[12], row[13], row[14]).multiplyScalar(over * mix(.30, .82, s.solid)).add(T1.copy(s.zen).multiplyScalar(.34 * (1 - s.solid) * (1 - grey))); // the base of a heap sees the street and the blue between the others
  s.lit.copy(direct(h + 1.1, w.haze * .7, T1)).multiplyScalar(.46).add(s.shade); s.high.copy(direct(h + 2.2, w.haze * .5, T1)).multiplyScalar(.3).add(T1.copy(s.zen).multiplyScalar(.8));
  const open = (1 - s.solid) * .4 * (1 - grey);
  s.cloudHi.setRGB(row[12], row[13], row[14]).multiplyScalar(hi).lerp(s.lit, open); s.cloudLo.setRGB(row[12], row[13], row[14]).multiplyScalar(lo).lerp(s.lit, open);

  // Street lamps go by the light on the ground, as their photocells do: from 160 lux down to 40.
  const day = Ed * (1 - s.cover) + over * s.cover, le = Math.log10(Math.max(1e-6, day));
  out.lamps = 1 - step(.3, .9, le); out.night = 1 - step(-1.52, 2.1, le);

  // Night: the city lights its own sky. Cloud throws it back, lower and thicker cloud more, and snow on the ground doubles it.
  const city = out.lamps * (1 + .8 * w.snowCover), low = 1 + .35 * w.fog + .15 * rain;
  s.zen.r += .0118 * city; s.zen.g += .0138 * city; s.zen.b += .0192 * city;
  s.anti.r += .043 * city; s.anti.g += .0305 * city; s.anti.b += .0215 * city; s.side.r += .043 * city; s.side.g += .0305 * city; s.side.b += .0215 * city;
  s.city.setRGB(.0345, .0268, .0198).multiplyScalar(city * low);
  s.cloudHi.r += s.city.r * .86; s.cloudHi.g += s.city.g * .88; s.cloudHi.b += s.city.b * .92; s.cloudLo.r += s.city.r * 1.3; s.cloudLo.g += s.city.g * 1.25; s.cloudLo.b += s.city.b * 1.18;

  // Haze takes the colour of the horizon all round, and at night the glow of the streets below it.
  let r = 0, g = 0, b = 0; for (let i = 0; i < 4; i++) { const a = (i + .5) * Math.PI / 2; radiance(s, Math.cos(a), .06, Math.sin(a), null); r += R; g += G; b += B; }
  const thick = step(.0006, .014, out.fog), lamp = out.lamps * mix(.012, .085, thick);
  out.haze.setRGB(r / 4, g / 4, b / 4); s.mist.setRGB(1.16, .96, .75).multiplyScalar(lamp);

  // The moon matters only once the sun is well gone.
  const phase = Math.acos(Math.min(1, Math.max(-1, 2 * s.moonLit - 1))) / RAD, mp = .02 * 10 ** (-.4 * (.026 * phase + 4e-9 * phase ** 4)) * step(-.5, 12, s.moonAlt), dark = step(-6.5, -10, h);
  s.moonCol.setRGB(.93, .98, 1.06).multiplyScalar(mp); s.disc.copy(D);
  if (dark > 0 && s.moonAlt > 0) { out.sunDir.copy(s.moon); out.sun.copy(s.moonCol).multiplyScalar(dark * (1 - step(.3, .93, c)) * Math.exp(-s.tau / Math.max(s.moon.y, .06))); }
  else { out.sunDir.copy(s.sun); out.sun.copy(D).multiplyScalar(through); }

  gather(s, 0, out.haze, GROUND, out.skyUp);
  const alb = mix(mix(.13, .08, w.wet), .65, w.snowCover); GROUND.copy(out.sun).multiplyScalar(Math.max(0, out.sunDir.y)).add(out.skyUp).multiplyScalar(alb);
  gather(s, -1, out.haze, GROUND, out.skySide); gather(s, 1, out.haze, GROUND, out.skySun);
  out.skySun.sub(out.skySide); out.skySun.setRGB(Math.max(0, out.skySun.r), Math.max(0, out.skySun.g), Math.max(0, out.skySun.b));

  // The eye: follows the light most of the way, so night stays darker than day but never black.
  const A = .22 * lumC(out.skyUp) + .45 * lumC(out.skySide) + .16 * lumC(out.haze) + .27 * lumC(out.sun) * Math.sqrt(Math.max(0, out.sunDir.y)) + .5 * out.lamps + .02;
  // Dark weather is allowed to look dark: by day a storm sits nearly a stop under a plain grey sky.
  out.exposure = (1.68 / A) * (1 + (400 / A) ** .8) ** -.25 * (1 - (1 - out.night) * (.4 * s.heavy + .24 * clamp01(w.fog)));
  // With the sun on the horizon a camera is set for the sky: the street goes dark against it, until the sun is gone.
  out.exposure *= 1 - .4 * step(12, 1.2, h) * step(-1.6, 3.4, h) * (1 - s.heavy) * (1 - .45 * s.solid);
  out.haze.multiplyScalar(1 / (1 + SOFT * lumC(out.haze) * out.exposure)).add(s.mist);
  out.hour = clock.minutes / 60;
  // Thick and thin cloud pass overhead, and the street goes a little darker and lighter with them. The eye does not make up for that.
  if (now) for (const k of [out.skyUp, out.skySide, out.skySun]) k.multiplyScalar(1 + (now.sky - 1) * (1 - out.night));
  // A flash is far faster than the eye, so it is added after the exposure is set.
  if (w.lightning > 0) { const f = w.lightning * mix(.3, .75, out.night) / out.exposure; T1.setRGB(.82 * f, .92 * f, 1.18 * f); out.skyUp.add(T1); out.skySide.add(T1.multiplyScalar(.45)); }
}
