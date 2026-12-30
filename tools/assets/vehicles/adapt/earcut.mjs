// Triangulate letters: [{v: flat points, h: where each hole starts}] on stdin, lists of triangles on stdout.
import { readFileSync } from 'node:fs';
import earcut from 'earcut';
console.log(JSON.stringify(JSON.parse(readFileSync(0, 'utf8')).map(({ v, h }) => earcut(v, h))));
