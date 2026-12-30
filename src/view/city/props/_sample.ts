import type { LabItem } from '../kit/lab';
/** Smallest possible example of a prop module. */
export const LAB: Record<string, LabItem> = {
  bollard: (g, lod) => { const n = [20, 10, 6][lod]; g.mat('iron-black').lathe([[0, 0], [.13, 0], [.13, .06], [.1, .1], [.085, .16], [.07, .8], [.09, .84], [.09, .88], [.06, .92], [.075, .98], [.05, 1.04], [0, 1.06]], n); },
  box: (g) => { g.mat('red-post').bevel(-.45, 0, -.45, .45, 1.1, .45, .03); g.mat('gold-leaf').bar(-.4, 1.3, 0, .4, 1.3, 0, .03, 10); g.emit([1, .7, .4], 12, 'night').sphere(0, 1.6, 0, .15, 16); },
};
