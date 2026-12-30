import type { LabItem } from '../kit/lab';
import { Geo } from '../kit/geo';
import { PROPS } from './furniture-a';

/** Lab scenes for street furniture part A: wall-mounted things on a wall, and a stretch of street to judge scale and look together. Not used by the game. */
const put = (g: Geo, lod: 0 | 1 | 2, kind: string, v: number, x: number, y: number, z: number, turn = 0): void => { const o = new Geo(); PROPS[kind].build(o, lod, v); g.push().move(x, y, z).rotY(turn); g.add(o); g.pop(); };
const Q = Math.PI / 2, wall = (g: Geo, x0: number, x1: number, h: number, z: number): void => { g.mat('stone', { tint: [.5, .47, .4] }).box(x0, 0, z - .3, x1, h, z); };
export const LAB: Record<string, LabItem> = {
  'wall-lamps': (g, lod) => { wall(g, -2, 2, 4.6, 0); put(g, lod, 'lamp-wall', 0, -1, 3.6, 0); put(g, lod, 'lamp-wall', 1, 1, 3.4, 0); },
  'wall-things': (g, lod) => { wall(g, -3.4, 3.4, 6.2, 0); put(g, lod, 'flagpole', 0, -2.1, 3.4, 0); put(g, lod, 'flagpole', 1, .1, 3.4, 0); put(g, lod, 'clock', 0, 2.3, 3.2, 0); },
  street: (g, lod) => {
    wall(g, -14, 14, 9, -3.4); g.mat('concrete', { tint: [.5, .5, .5] }).box(-14, 0, -3.4, 14, .12, 1.2);
    const p = (kind: string, v: number, x: number, z: number, t = 0): void => put(g, lod, kind, v, x, .12, z, t);
    p('lamp', 0, -11, .8); p('lamp', 2, 1.2, .8); p('lamp', 3, 12.6, .8); p('lamp-ornate', 0, -7.6, .8); p('bus-shelter', 0, -3.4, -.8); p('bus-stop', 0, -.4, .7, -Q); p('bollard', 0, 2.6, .7); p('bollard', 1, 3.8, .7); p('bollard', 0, 5, .7);
    for (let i = 0; i < 4; i++) p('railing', 0, 6 + i * 1.2, .7); p('signal', 0, 11.2, .6, -Q); p('sign-post', 0, -9.4, .6, -Q); p('belisha', 0, -12.6, .6); p('cab-rank', 0, 5.6, -.2, -Q);
    put(g, lod, 'lamp-wall', 0, -9, 3.9, -3.4); put(g, lod, 'lamp-wall', 1, 4.6, 3.9, -3.4); put(g, lod, 'flagpole', 0, 7.6, 4.6, -3.4); put(g, lod, 'clock', 0, 10, 4, -3.4);
    for (let i = 0; i < 6; i++) put(g, lod, 'railing', 2, -13.6 + i * 1.2, .12, -2.6);
  },
};
