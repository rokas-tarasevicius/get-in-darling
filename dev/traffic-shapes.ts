import type { ParkedCar, Ped, PedAnim, Vehicle, VehicleKind } from '../src/contracts';
import { bodyOf } from '../src/sim/traffic/kinds';
import type { Ctx } from './traffic-ground';

/** Car paints in the order of the game's own palette, pulled towards the middle so that only cabs are black. */
const CARS = ['#535b68', '#b3b8bb', '#5f7690', '#ab4450', '#8b98a3', '#3a6bb0', '#837f7b', '#3c7f70', '#c6ae7e', '#5d6773', '#ad5f3e', '#9da3a6'];
const PAINT: Record<VehicleKind, string[]> = {
  car: CARS, suv: CARS, van: ['#e4dfd2', '#d3d8da', '#e9e6de', '#cfd3c6', '#dcd3c4'], luton: ['#d9a441', '#c9702f', '#5d8fb5'], lorry: ['#2f7390', '#b4553d', '#4a7f52', '#8a6fa8'], bus: ['#d8232f'], cab: ['#15171a'],
  cycle: ['#ff8a5c', '#ffd166', '#5cc8ff', '#f2f2f2', '#c79bff', '#ff6f91'], ebike: ['#a4e34a'], moped: ['#21c2ae', '#f0683a', '#e0419b'], police: ['#f1f4f6'], ambulance: ['#e8dc2a'], fire: ['#cf2016'], 'bin-lorry': ['#5f9440'],
};
/** The colour that stands for a kind in lists and labels. */
export const KIND: Record<VehicleKind, string> = { car: '#6f8fb3', suv: '#8b98a3', van: '#e4dfd2', luton: '#d9a441', lorry: '#2f8fb0', bus: '#e5313d', cab: '#15171a', cycle: '#ff8a5c', ebike: '#a4e34a', moped: '#21c2ae', police: '#5b8cff', ambulance: '#e8dc2a', fire: '#ff5a45', 'bin-lorry': '#7cba58' };
export const paintOf = (v: Pick<Vehicle, 'kind' | 'colour'>): string => { const p = PAINT[v.kind] ?? CARS; return p[Math.abs(v.colour | 0) % p.length]; };
export const TWO = new Set<VehicleKind>(['cycle', 'ebike', 'moped']);

/** What someone on foot is up to, by colour. */
export const MOOD: Record<PedAnim, string> = {
  walk: '#f5ecd8', run: '#ffd23f', idle: '#c4bcae', wait: '#a9d6ff', talk: '#bfe39a', phone: '#59c3ff', hail: '#ff9f1c', drunk: '#c987ff', sit: '#a98f73', smoke: '#9da4ab', dance: '#ff77d4', umbrella: '#9fb4ff', photo: '#59ffe0', enter: '#63dc8b', exit: '#63dc8b', fall: '#ff4d4d', dive: '#ff3b30', fist: '#ff3b30',
};
const BROLLIES = ['#23262c', '#2d3e5c', '#7a2f3a', '#31564a', '#c7a545', '#5a4a72', '#cfd4d8'];

const GLASS = '#17212b', shades = new Map<string, string>();
/** Lighter (`f` over 1) or darker. */
export const shade = (hex: string, f: number): string => {
  const key = hex + f; let s = shades.get(key); if (s) return s;
  const n = parseInt(hex.slice(1), 16), up = (v: number): number => Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f); s = `rgb(${up(n >> 16)},${up((n >> 8) & 255)},${up(n & 255)})`; shades.set(key, s); return s;
};

const stamps = new Map<string, OffscreenCanvas>();
/** A soft round light, drawn once per colour and stamped wherever one is needed. `rgb` is "r,g,b". */
export const glow = (c: Ctx, rgb: string, x: number, y: number, r: number, a: number): void => {
  let s = stamps.get(rgb);
  if (!s) { s = new OffscreenCanvas(64, 64); const k = s.getContext('2d')!, g = k.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(0.25, `rgba(${rgb},.55)`); g.addColorStop(1, `rgba(${rgb},0)`); k.fillStyle = g; k.fillRect(0, 0, 64, 64); stamps.set(rgb, s); }
  c.globalAlpha = a; c.drawImage(s, x - r, y - r, r * 2, r * 2); c.globalAlpha = 1;
};
let beams: OffscreenCanvas | null = null;
/** Two headlights on the road, fading out. Points up from the bottom middle. */
export const beam = (c: Ctx, x: number, y: number, w: number, l: number, a: number): void => {
  if (!beams) {
    beams = new OffscreenCanvas(128, 256); const k = beams.getContext('2d')!; k.filter = 'blur(7px)';
    for (const [from, to] of [[46, 34], [82, 94]]) { const g = k.createLinearGradient(0, 250, 0, 14); g.addColorStop(0, 'rgba(255,240,205,.9)'); g.addColorStop(0.35, 'rgba(255,240,205,.38)'); g.addColorStop(1, 'rgba(255,240,205,0)'); k.fillStyle = g; k.beginPath(); k.moveTo(from - 6, 250); k.lineTo(from + 6, 250); k.lineTo(to + 24, 14); k.lineTo(to - 24, 14); k.fill(); }
  }
  c.globalAlpha = a; c.drawImage(beams, x - w / 2, y - l, w, l); c.globalAlpha = 1;
};

const box = (c: Ctx, x: number, y: number, w: number, h: number, r: number | number[], fill: string): void => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
/** The same thing on both sides of the middle. */
const pair = (c: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string): void => { box(c, x, y, w, h, r, fill); box(c, -x - w, y, w, h, r, fill); };

export interface Lamps { /** Seconds, for things that flash. */ time: number; /** Headlights on. */ lit: boolean }
type Bodied = Pick<Vehicle, 'id' | 'kind' | 'length' | 'width' | 'colour' | 'variant' | 'steer' | 'braking' | 'indicator' | 'siren' | 'occupied'>;

/** Bonnet and boot as shares of the length, for the ordinary shapes. */
const NOSE: Partial<Record<VehicleKind, [number, number]>> = { suv: [0.25, 0.05], cab: [0.2, 0.05], police: [0.26, 0.06] }, SIZES: [number, number][] = [[0.21, 0.05], [0.23, 0.05], [0.26, 0.19], [0.26, 0.04], [0.25, 0.06], [0.2, 0.05]];

/**
 * A vehicle seen from above, in metres, nose up, middle at the origin. `s` is device pixels per metre: small ones lose
 * their detail but never their front, their brake lights or their indicators.
 */
export const drawVehicle = (c: Ctx, v: Bodied, s: number, on: Lamps, mine = false): void => {
  const L = v.length, W = v.width, F = -L / 2, B = L / 2, X = W / 2, paint = paintOf(v), k = v.kind, hair = 1 / s, fine = s >= 11;
  if (TWO.has(k)) { twoWheels(c, v, s, on, paint); return; }
  if (fine) {
    const b = bodyOf(k, v.variant), big = W > 2.3, tw = big ? 0.34 : 0.25, tl = big ? 1 : 0.66;
    for (const x of [-X + 0.03, X - 0.03]) { c.save(); c.translate(x, -b.axle); c.rotate(Math.max(-1.1, Math.min(1.1, v.steer))); box(c, -tw / 2, -tl / 2, tw, tl, 0.08, '#0b0c0d'); c.restore(); box(c, x - tw / 2, b.wheelbase - b.axle - tl / 2, tw, tl, 0.08, '#0b0c0d'); }
    if (!big && k !== 'luton') { const y = F + L * (NOSE[k] ?? SIZES[v.variant % SIZES.length])[0] + 0.32; pair(c, -X - 0.16, y, 0.24, 0.13, 0.05, shade(paint, 0.7)); }
  }
  c.lineWidth = Math.max(0.05, hair);
  const shell = (y: number, l: number, w: number, r: number | number[], fill: string): void => { box(c, -w / 2, y, w, l, r, fill); c.strokeStyle = k === 'cab' ? 'rgba(255,255,255,.42)' : 'rgba(8,10,14,.6)'; c.stroke(); };
  const screen = (y: number, l: number, inset = 0.14): void => box(c, -X + inset, y, W - inset * 2, l, [0.22, 0.22, 0.08, 0.08], GLASS);
  if (k === 'bus') {
    shell(F, L, W, [0.42, 0.42, 0.22, 0.22], paint); box(c, -X + 0.2, F + 1.05, W - 0.4, L - 1.5, 0.22, shade(paint, 0.88)); screen(F + 0.16, 0.62, 0.16);
    if (fine) { for (const y of [-L * 0.2, L * 0.24]) box(c, -0.42, y, 0.84, 0.84, 0.1, shade(paint, 0.72)); box(c, -X + 0.35, B - 0.4, W - 0.7, 0.2, 0.05, '#6d1218'); }
  } else if (k === 'luton' || k === 'lorry' || k === 'bin-lorry') {
    const cab = k === 'luton' ? 2 : 2.15, body = k === 'bin-lorry' ? '#3f6b2c' : k === 'luton' ? '#ece7da' : shade(paint, 0.94);
    shell(F, cab, W - 0.1, [0.4, 0.4, 0.1, 0.1], k === 'lorry' ? '#dcdfe1' : k === 'bin-lorry' ? '#d9d8d2' : paint); screen(F + (k === 'luton' ? 0.55 : 0.16), k === 'luton' ? 0.55 : 0.6, 0.18);
    shell(F + cab + 0.12, L - cab - 0.12, W, 0.08, body);
    if (s >= 7) { c.strokeStyle = 'rgba(0,0,0,.14)'; c.beginPath(); for (let y = F + cab + 1.1; y < B - 0.5; y += 1.1) { c.moveTo(-X + 0.1, y); c.lineTo(X - 0.1, y); } c.stroke(); }
    if (k === 'bin-lorry') { box(c, -X + 0.1, B - 1.5, W - 0.2, 1.35, 0.1, '#1f2420'); for (let i = 0; i < 4; i++) box(c, -X + 0.2 + i * 0.56, B - 0.42, 0.3, 0.22, 0, '#f4c51f'); if ((on.time * 1.4 + v.id * 0.3) % 1 < 0.4) glow(c, '255,176,40', 0, F + 1.2, 2, 0.9); }
  } else if (k === 'van' || k === 'ambulance' || k === 'fire') {
    shell(F, L, W, k === 'fire' ? [0.3, 0.3, 0.12, 0.12] : [0.6, 0.6, 0.18, 0.18], paint); screen(F + (k === 'fire' ? 0.14 : L * 0.15), k === 'fire' ? 0.62 : 0.68, 0.16);
    if (k === 'van') { const y = F + L * 0.15 + 0.86; box(c, -X + 0.2, y, W - 0.4, B - y - 0.2, 0.16, shade(paint, 1.35)); if (fine) { c.strokeStyle = 'rgba(0,0,0,.12)'; c.beginPath(); for (const q of [0.36, 0.7]) { c.moveTo(-X + 0.32, y + (B - y) * q); c.lineTo(X - 0.32, y + (B - y) * q); } c.stroke(); } }
    if (k === 'ambulance') { for (let i = 0; i < 6; i++) for (const x of [-X + 0.04, X - 0.38]) if ((i + (x > 0 ? 1 : 0)) & 1) box(c, x, F + 1.7 + i * 0.75, 0.34, 0.75, 0, '#1d8f4e'); box(c, -0.18, 0.4, 0.36, 1.2, 0.05, '#1d8f4e'); box(c, -0.6, 0.82, 1.2, 0.36, 0.05, '#1d8f4e'); }
    if (k === 'fire') { screen(F + 1.5, 0.4, 0.2); c.strokeStyle = '#dfe3e6'; c.lineWidth = Math.max(0.09, hair); c.beginPath(); for (const x of [-0.34, 0.34]) { c.moveTo(x, F + 2.5); c.lineTo(x, B - 0.3); } for (let y = F + 2.8; y < B - 0.3; y += 0.5) { c.moveTo(-0.34, y); c.lineTo(0.34, y); } c.stroke(); }
  } else {
    const [nose, tail] = NOSE[k] ?? SIZES[v.variant % SIZES.length], g0 = F + nose * L, g1 = B - tail * L, roof = k === 'cab' ? '#2c3036' : shade(paint, 1.16);
    shell(F, L, W, [0.55, 0.55, 0.36, 0.36], paint); box(c, -X + 0.13, g0, W - 0.26, g1 - g0, [0.42, 0.42, 0.32, 0.32], GLASS); box(c, -X + 0.28, g0 + L * 0.16, W - 0.56, g1 - g0 - L * 0.255, 0.22, roof);
    if (k === 'police') { for (let i = 0; i < 8; i++) for (const x of [-X + 0.02, X - 0.24]) box(c, x, F + 0.35 + i * 0.54, 0.22, 0.54, 0, (i + (x > 0 ? 1 : 0)) & 1 ? '#2458d6' : '#f3d516'); }
    if (k === 'cab') { const y = g0 + L * 0.16 + 0.24, free = !v.occupied; if (free) { glow(c, '255,160,30', 0, y, Math.max(1.5, 3 / s), 0.75); c.beginPath(); c.arc(0, y, Math.max(0.3, 1.25 / s), 0, 7); c.fillStyle = '#ffb02e'; c.fill(); } else box(c, -0.34, y - 0.1, 0.68, 0.2, 0.08, '#5a4a30'); }
  }
  if (mine) { c.strokeStyle = '#ffc233'; c.lineWidth = Math.max(0.16, 2 / s); c.beginPath(); c.roundRect(-X - 0.12, F - 0.12, W + 0.24, L + 0.24, [0.65, 0.65, 0.45, 0.45]); c.stroke(); }
  // Lamps last, never thinner than two pixels.
  const thick = Math.max(0.16, 1.7 / s);
  if (s >= 7) pair(c, -X + 0.08, F + 0.05, W * 0.2, 0.15, 0.05, on.lit ? '#fff7dc' : 'rgba(236,240,242,.75)');
  if (v.braking) { pair(c, -X + 0.04, B - thick, W * 0.26, thick, 0.04, '#ff3322'); for (const x of [-X + 0.3, X - 0.3]) glow(c, '255,46,32', x, B, Math.max(0.95, 2.6 / s), 0.7); } else if (s >= 7) pair(c, -X + 0.06, B - 0.17, W * 0.24, 0.15, 0.04, on.lit ? '#b3261c' : '#6e1b18');
  if (v.indicator && (on.time * 1.5 + v.id * 0.37) % 1 < 0.55) {
    const r = Math.max(0.17, 1.5 / s);
    for (const side of v.indicator === 2 ? [-1, 1] : [v.indicator]) for (const y of [F + 0.28, B - 0.3]) { glow(c, '255,168,20', side * (X - 0.05), y, Math.max(1, 2.6 / s), 0.85); c.beginPath(); c.arc(side * (X - 0.08), y, r, 0, 7); c.fillStyle = '#ffb21f'; c.fill(); }
  }
  if (v.siren || k === 'police' || k === 'ambulance' || k === 'fire') {
    const y = k === 'police' ? 0 : F + L * (k === 'fire' ? 0.2 : 0.3), left = (on.time * 3.4) % 1 < 0.5;
    pair(c, -X + 0.36, y - 0.12, X - 0.44, 0.24, 0.08, '#234fc4');
    if (v.siren) { c.globalCompositeOperation = 'lighter'; glow(c, '50,110,255', left ? -0.5 : 0.5, y, Math.max(6, 16 / s), 0.85); c.globalCompositeOperation = 'source-over'; box(c, left ? -X + 0.36 : 0.08, y - 0.14, X - 0.44, 0.28, 0.08, '#bcd4ff'); }
  }
};

/** Cars and vans left at the kerb: the same shapes in dull colours, so that nobody mistakes them for traffic. */
const DULL = ['#5f646b', '#767a7e', '#59626d', '#6d5a58', '#69747e', '#565f6e', '#6b6a67', '#5a6a66', '#7b7567', '#62676d'];
export const drawParked = (c: Ctx, p: ParkedCar, s: number): void => {
  const L = p.length, W = p.van ? 1.95 : 1.8, F = -L / 2, X = W / 2, paint = DULL[Math.abs(Math.round(p.x * 7 + p.z * 13) + p.variant) % DULL.length];
  box(c, -X + 0.14, F + 0.18, W, L, 0.45, 'rgba(6,8,12,.26)'); box(c, -X, F, W, L, [0.55, 0.55, 0.36, 0.36], paint); if (s < 4) return;
  const g0 = F + L * (p.van ? 0.15 : 0.24), g1 = L / 2 - L * (p.van ? 0.03 : 0.08); box(c, -X + 0.14, g0, W - 0.28, g1 - g0, [0.4, 0.4, 0.3, 0.3], '#2b323a'); box(c, -X + 0.27, g0 + L * 0.15, W - 0.54, g1 - g0 - L * (p.van ? 0.17 : 0.24), 0.2, shade(paint, 1.1));
};

const twoWheels = (c: Ctx, v: Bodied, s: number, on: Lamps, paint: string): void => {
  const L = v.length, F = -L / 2, B = L / 2, moped = v.kind === 'moped', line = Math.max(moped ? 0.24 : 0.07, 1.5 / s), r = Math.max(0.27, 2.1 / s);
  c.lineCap = 'round'; c.strokeStyle = '#121417'; c.lineWidth = line + 1.2 / s; c.beginPath(); c.moveTo(0, F + 0.1); c.lineTo(0, B - 0.1); c.stroke();
  c.strokeStyle = moped ? '#30343a' : v.kind === 'ebike' ? '#a4e34a' : '#c9ced3'; c.lineWidth = line; c.beginPath(); c.moveTo(0, F + 0.1); c.lineTo(0, B - 0.1); c.stroke();
  if (s >= 6) { c.save(); c.translate(0, F + 0.42); c.rotate(Math.max(-0.9, Math.min(0.9, v.steer))); c.strokeStyle = '#1a1c1f'; c.lineWidth = Math.max(0.07, 1 / s); c.beginPath(); c.moveTo(-0.29, 0.05); c.lineTo(0.29, 0.05); c.stroke(); c.restore(); }
  if (moped) box(c, -0.24, B - 0.62, 0.48, 0.5, 0.06, paint);
  c.lineCap = 'butt'; c.fillStyle = v.kind === 'ebike' ? BROLLIES[(v.id % 6) + 1] : moped ? '#3a3f46' : paint; c.strokeStyle = 'rgba(8,10,14,.75)'; c.lineWidth = 1 / s; c.beginPath(); c.ellipse(0, 0.12, r, r * 0.66, 0, 0, 7); c.fill(); c.stroke();
  c.fillStyle = moped ? '#e8eaec' : v.id % 3 ? '#f4f4f1' : '#4b372a'; c.beginPath(); c.arc(0, 0.02, r * 0.48, 0, 7); c.fill();
  if (on.lit && s >= 5) { glow(c, '255,244,214', 0, F, 0.9, 0.9); }
  if (v.braking || on.lit) glow(c, '255,46,32', 0, B, Math.max(v.braking ? 0.7 : 0.45, 3 / s), v.braking ? 0.95 : 0.6);
  if (v.indicator && (on.time * 1.5 + v.id * 0.37) % 1 < 0.55) for (const side of v.indicator === 2 ? [-1, 1] : [v.indicator]) glow(c, '255,168,20', side * 0.36, moped ? B - 0.3 : F + 0.45, Math.max(0.6, 3.5 / s), 1); // cyclists stick an arm out
};

/** Someone on foot, in device pixels, facing up. `u` is pixels per metre, `r` the radius to draw them at, and `fine` adds feet, shoulders and a head. */
export const drawPerson = (c: Ctx, p: Ped, u: number, r: number, time: number, fine: boolean): void => {
  const more = p as { up?: unknown; drunk?: unknown }, colour = more.drunk === true && (p.anim === 'walk' || p.anim === 'idle') ? MOOD.drunk : (MOOD[p.anim] ?? '#ffffff'), line = Math.max(1, r * 0.22);
  if (fine) { c.globalAlpha = 0.3; c.fillStyle = colour; c.beginPath(); c.arc(0, 0, r * 1.5, 0, 7); c.fill(); c.globalAlpha = 0.95; c.beginPath(); c.moveTo(0, -r * 2.05); c.lineTo(r * 0.42, -r * 1.42); c.lineTo(-r * 0.42, -r * 1.42); c.fill(); c.globalAlpha = 1; }
  if (p.anim === 'umbrella' || more.up === true) { const R = Math.max(0.52 * u, r + 2.2), b = BROLLIES[Math.abs(p.look | 0) % BROLLIES.length]; c.fillStyle = b; c.globalAlpha = 0.42; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill(); c.globalAlpha = 1; c.strokeStyle = shade(b, 1.45); c.lineWidth = Math.max(1.2, r * 0.3); c.stroke(); }
  if (p.anim === 'fist' || p.anim === 'dive' || p.anim === 'fall') { const n = 9, R = r * (2.5 + 0.5 * Math.sin(time * 16)); c.fillStyle = 'rgba(255,48,36,.85)'; c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n + time * 1.5, q = i & 1 ? R * 0.55 : R; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.fill(); }
  if (p.hailing || p.anim === 'hail') { const R = r * 1.5 + ((time * 1.2) % 1) * r * 2.6; c.strokeStyle = `rgba(255,168,40,${(0.9 * (1 - ((time * 1.2) % 1))).toFixed(2)})`; c.lineWidth = line; c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke(); }
  if (fine) { // shoulders, feet and head
    const step = p.speed > 0.2 ? Math.sin(p.phase * (Math.abs(p.phase) > 7 ? 1 : 2 * Math.PI)) * 0.16 * u : 0; c.fillStyle = '#26282c'; for (const side of [-1, 1]) { c.beginPath(); c.ellipse(side * 0.1 * u, -step * side - 0.05 * u, 0.055 * u, 0.13 * u, 0, 0, 7); c.fill(); }
    c.fillStyle = colour; c.strokeStyle = 'rgba(12,13,16,.9)'; c.lineWidth = Math.max(1, line * 0.55); c.beginPath(); c.ellipse(0, 0, r * 1.08, r * 0.72, 0, 0, 7); c.fill(); c.stroke();
    const skin = shade('#c08d6b', 0.6 + (Math.abs(p.look | 0) % 7) * 0.1); c.fillStyle = skin; c.beginPath(); c.moveTo(-r * 0.2, -r * 0.45); c.lineTo(0, -r * 0.92); c.lineTo(r * 0.2, -r * 0.45); c.fill(); c.beginPath(); c.arc(0, -r * 0.1, r * 0.46, 0, 7); c.fill(); c.stroke(); // the nose says which way they face
    c.fillStyle = ['#2a211c', '#4a3526', '#17181a', '#8a6a3c', '#77777a'][Math.abs((p.look >> 3) | 0) % 5]; c.beginPath(); c.arc(0, -r * 0.1, r * 0.46, -0.35, Math.PI + 0.35); c.fill();
  } else {
    c.fillStyle = c.strokeStyle = 'rgba(12,13,16,.85)'; c.beginPath(); c.arc(0, 0, r + 1, 0, 7); c.fill();
    c.beginPath(); c.moveTo(-r * 0.75, -r * 0.6); c.lineTo(0, -r * 2.05); c.lineTo(r * 0.75, -r * 0.6); c.fill();
    c.fillStyle = colour; c.beginPath(); c.moveTo(-r * 0.6, -r * 0.7); c.lineTo(0, -r * 1.75); c.lineTo(r * 0.6, -r * 0.7); c.arc(0, 0, r, -0.8, Math.PI + 0.8); c.fill();
  }
  if (p.hailing || p.anim === 'hail') { const wave = Math.sin(time * 5 + p.id) * 0.25; c.save(); c.rotate(0.45 + wave); c.strokeStyle = '#ffa21f'; c.lineWidth = Math.max(1.6, r * 0.42); c.lineCap = 'round'; c.beginPath(); c.moveTo(r * 0.5, -r * 0.3); c.lineTo(r * 0.7, -Math.max(0.85 * u, r * 2.9)); c.stroke(); c.lineCap = 'butt'; c.restore(); }
  if (p.anim === 'phone') { const d = Math.max(1.3, r * 0.36), y = fine ? -r * 0.95 : -r * 0.1; c.fillStyle = '#0d1216'; c.beginPath(); c.arc(0, y, d + 0.8, 0, 7); c.fill(); c.fillStyle = '#8fe9ff'; c.beginPath(); c.arc(0, y, d, 0, 7); c.fill(); }
};
