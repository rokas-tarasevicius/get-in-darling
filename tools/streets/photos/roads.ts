/** Sample the actual cab network, including one-way roads. */
import { writeFileSync, renameSync } from 'node:fs';
import { loadSimMap } from '../../../src/map';
import { fileSource } from '../../../src/map/node';

const { graph } = await loadSimMap(fileSource('public/map'));
const path = process.argv[2] + '/photos/roads.json';
const samples: number[][] = [];
for (const e of graph.edges) {
  if ((!e.cab && !e.cabBack) || e.tunnel || e.layer < 0) continue;
  const p = e.pts;
  for (let i = 3; i < p.length; i += 3) {
    const dx = p[i] - p[i-3], dz = p[i+2] - p[i-1], n = Math.ceil(Math.hypot(dx,dz) / 3);
    for (let k = 0; k < n; k++) {
      const t = (k + .5) / n;
      samples.push([+(p[i-3] + t * dx).toFixed(2), +(p[i-1] + t * dz).toFixed(2)]);
    }
  }
}
writeFileSync(path + '.tmp', JSON.stringify(samples));
renameSync(path + '.tmp', path);
console.log(samples.length, 'cab sight lines');
