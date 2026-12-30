/** node tools/run.mjs dev/drive/streets.ts
 * A repeatable camera dolly test on the actual lane polylines. Includes a following double-decker
 * and the left gutter of Old Compton Street. Measures lines of sight, not rendered pixels. */
import { cabKit, type CabState, type P3, type Vehicle } from '../../src/contracts';
import { newCabState } from '../../src/sim/vehicle/cab';
import { insideRing } from '../../src/sim/vehicle/collide';
import { createCameraRig } from '../../src/view/camera';
import { Walls } from '../../src/view/camera/walls';
import { mapFor } from '../../tools/bot/map';

const mode = process.argv.includes('--film') ? 'cinematic' : 'chase';
const streets = [
  'Old Compton Street', 'Brewer Street', 'Wardour Street', 'Dean Street', 'Greek Street', 'Frith Street', 'Rupert Street',
  'Great Windmill Street', 'Shaftesbury Avenue', 'Charing Cross Road', 'Oxford Street', 'Regent Street', 'Piccadilly', 'Pall Mall',
  'Trafalgar Square', 'Bedford Square', 'Russell Square', 'Grosvenor Square', 'Soho Square', 'Strand', 'Strand Underpass',
  'Euston Underpass', 'Upper Thames Street', 'Lower Thames Street', 'Waterloo Road', 'Blackfriars Road', 'Southwark Street',
  'Tooley Street', 'Borough High Street', 'Westminster Bridge', 'London Bridge', 'Tower Bridge', 'Waterloo Bridge', 'Victoria Embankment',
  'Fleet Street', 'The Mall', 'Vauxhall Bridge Road', 'Whitehall', 'Albany Street', 'Theobalds Road',
];
const map = await mapFor('london'), g = map.graph, sight = new Walls(map);
const step = 1/30, pace = 8, look = { x: 0, y: 0, back: false };
let frames = 0, worst = 0, inside = 0, streetsRun = 0;
const inWall = (p: P3) => map.solidsNear(p.x, p.z, 0.2).some(o => (o.kind === 'building' || o.kind === 'wall') && o.minY < p.y && o.maxY > p.y && insideRing(o.ring, p.x, p.z));
const inBus = (p: P3, c: CabState) => {
  const dx = p.x - c.x, dz = p.z - c.z, sh = Math.sin(c.heading), ch = Math.cos(c.heading);
  return dx * sh - dz * ch < -4.1 && Math.abs(dx * ch + dz * sh) < 1.3 && p.y < c.y + 4.5;
};
for (const [index, name] of streets.entries()) {
  const edge = g.edges.filter(e => g.names[e.name] === name && (e.cab || e.cabBack) && e.lanes.length).sort((a,b) => b.length - a.length)[0];
  if (!edge) throw new Error('Missing street ' + name);
  const l = edge.lanes.map(id => g.lanes[id]).find(q => !q.index && (q.dir === 1 ? edge.cab : edge.cabBack))!;
  const pts = l.pts, cab = newCabState(), rig = createCameraRig(map);
  rig.mode = mode;
  const bus = index % 5 === 1;
  let gap = 0, longest = 0, hits = 0, n = 0;
  for (let i = 3; i < pts.length; i += 3) {
    const dx = pts[i] - pts[i-3], dz = pts[i+2] - pts[i-1], len = Math.hypot(dx, dz);
    if (len < 0.001) continue;
    const fx = dx/len, fz = dz/len;
    for (let d = 0; d < len; d += step * pace) {
      const x = pts[i-3] + d*fx, z = pts[i-1] + d*fz, y = pts[i-2] + (pts[i+1] - pts[i-2])*d/len;
      const off = index === 0 ? 0.6 : 0;
      Object.assign(cab, { x: x + off*fz, z: z - off*fx, y, heading: Math.atan2(fx, -fz), vx: fx*pace, vz: fz*pace, speed: pace });
      if (bus) cabKit(cab).cameraTraffic = [{ kind: 'bus', x: x - 10.1*fx, y, z: z - 10.1*fz, length: 12, width: 2.55, heading: cab.heading } as Vehicle];
      const p = rig.update(cab, step, look, index % 4 === 2 ? 0.5 : 1.78);
      if (inWall(p) || (bus && inBus(p,cab))) hits++;
      sight.moving(cab);
      const hidden = !sight.sees(p, {x:cab.x, z:cab.z, y:y+1.25}, true);
      gap = hidden ? gap+1 : 0; longest = Math.max(longest,gap); n++;
    }
  }
  console.log(name, n, 'frames, hidden', (longest*step).toFixed(3), 's, inside', hits);
  frames += n; inside += hits; worst = Math.max(worst,longest); streetsRun += Number(n>0);
}
console.log({ mode, streetsRun, frames, inside, worstSeconds: worst*step });
if (streetsRun < 30 || inside || worst*step > 1/3) process.exitCode = 1;
