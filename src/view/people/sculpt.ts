import { MathUtils, type BufferAttribute, type BufferGeometry, type InterleavedBufferAttribute } from 'three';
import { seedFor, type Look } from './cast';

/** All heads have the same facial unwrap. Work on the surface in UV space
 * so the lines in the skin follow the relief and leave the eyeballs, teeth
 * and neck seam alone. Units are metres, morph targets are relative offsets. */
export const maturity = (age: number) => MathUtils.smoothstep(age, 33, 82);

export function sculpt(source: BufferGeometry, look: Look) {
  const age = maturity(look.age);
  const child = look.age < 18 ? 1 : 0;
  const geometry = source.clone();
  const uv = geometry.getAttribute('uv'),
    position = geometry.getAttribute('position');
  const seed = seedFor(look.name + look.height);
  const side = seed % 2 ? 1 : -1;
  const jaw = (((seed >>> 3) % 11) - 5) * 0.00078;
  const nose = (((seed >>> 10) % 9) - 4) * 0.00095;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i) * 1000 - 500,
      x = Math.abs(u),
      y = uv.getY(i) * 1000;
    if (x > 220 || y < 148 || y > 547) continue;
    const blend = (1 - MathUtils.smoothstep(x, 170, 220)) * (1 - MathUtils.smoothstep(y, 464, 547));
    const bump = (cx: number, cy: number, w: number, h: number) => Math.exp(-(((x - cx) / w) ** 2 + ((y - cy) / h) ** 2));
    const cheek = bump(115, 356, 62, 43);
    const jowl = bump(117, 429, 54, 45);
    const lid = bump(69, 306, 37, 12);
    const corner = bump(50, 405, 17, 25);
    const chin = bump(0, 469, 53, 39);
    const tip = bump(0, 347, 25, 26);
    const crease = bump(46 + (y - 361) * 0.54, 379, 9, 45);
    const brow = bump(78, 242, 47, 26);
    const skew = side * Math.sign(u);
    const dx =
      Math.sign(u) * ((age * 0.006 + jaw) * jowl - age * 0.002 * cheek) +
      side * 0.0023 * tip +
      child * Math.sign(u) * (0.006 * cheek - 0.005 * jowl);
    const dy =
      child * (0.011 * chin + 0.005 * MathUtils.smoothstep(y, 303, 392)) +
      skew * (0.0018 * corner + 0.002 * brow + 0.001 * cheek) -
      age * (0.006 * cheek + 0.008 * jowl + 0.001 * corner + 0.0028 * lid + 0.003 * brow + 0.003 * tip + 0.005 * chin);
    const dz =
      child * (0.009 * cheek - 0.007 * tip - 0.006 * chin) +
      age * (0.0038 * lid - 0.003 * cheek + 0.004 * jowl - 0.0024 * crease + 0.002 * brow + 0.0025 * tip) +
      nose * tip +
      jaw * chin;
    position.setXYZ(i, position.getX(i) + blend * dx, position.getY(i) + blend * dy, position.getZ(i) + blend * dz);
  }
  if (look.ears) listen(position, uv, look.ears);
  geometry.deleteAttribute('normal'); // Re-accumulate in floats, the source normals are quantised.
  geometry.computeVertexNormals();
  return geometry;
}

/** Both ears lie at the same place of the unwrap in every head: 1 on the ear, 0 off it. */
const onEar = (u: number, v: number) => 1 - MathUtils.smoothstep(Math.hypot((Math.abs(u - 0.5) - 0.268) / 0.052, (v - 0.346) / 0.074), 0.62, 1);

/** Makes the ears bigger and turns them out about the edge they are joined to the cheek by. */
function listen(position: BufferAttribute | InterleavedBufferAttribute, uv: typeof position, amount: number) {
  for (const side of [-1, 1]) {
    const points: [i: number, w: number][] = [];
    let y = 0,
      front = -Infinity,
      back = Infinity,
      all = 0;
    for (let i = 0; i < uv.count; i++) {
      const w = Math.sign(position.getX(i)) === side ? onEar(uv.getX(i), uv.getY(i)) : 0;
      if (!w) continue;
      points.push([i, w]);
      if (w < 0.9) continue;
      y += position.getY(i);
      all++;
      front = Math.max(front, position.getZ(i));
      back = Math.min(back, position.getZ(i));
    }
    if (!all || front - back < 0.005) continue;
    y /= all;
    for (const [i, w] of points) {
      const z = position.getZ(i),
        far = MathUtils.clamp((front - z) / (front - back), 0, 1.2);
      position.setX(i, position.getX(i) + side * amount * w * 0.021 * far);
      position.setY(i, position.getY(i) + amount * w * 0.36 * (position.getY(i) - y));
      position.setZ(i, z - amount * w * 0.009 * far);
    }
  }
}
