import { CylinderGeometry, DoubleSide, Group, PlaneGeometry } from 'three';
import { box, group, oval, part, ring, sew, sign, tube } from './pieces';

export function flower(parent: Group, open: boolean) {
  const g = group(parent, -0.386, 1.396, -1.538);
  const shape = new CylinderGeometry(0.185, 0.067, 0.54, 48, 12, true);
  const pos = shape.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i),
      a = Math.atan2(z, x),
      v = (y + 0.27) / 0.54;
    const r = open ? 0.106 + 0.11 * v ** 3 + 0.016 * Math.sin(11 * a) * v : 0.225 - 0.117 * v + 0.009 * Math.cos(a * 15 + v);
    pos.setXYZ(i, r * Math.cos(a), y - 0.08 + 0.035 * Math.cos(a * 5) * v - 0.085 * v * Math.cos(a - 1.57), r * Math.sin(a));
  }
  shape.computeVertexNormals();
  const wrap = part(g, shape, open ? 0x912840 : 0x887181, 0, -0.067, 0);
  wrap.material.side = DoubleSide;
  if (open) {
    for (let i = 0; i < 20; i++) {
      const a = (Math.PI * i) / 10;
      oval(
        g,
        i % 2 ? 0x982337 : 0xb94849,
        0.17 * Math.sin(a),
        0.061 - 0.068 * Math.cos(a),
        0.17 * Math.cos(a),
        0.062,
        0.035,
        0.059
      ).rotation.z = -0.5 * Math.sin(a);
    }
    oval(g, 0xd9b867, 0, 0.112, 0, 0.054, 0.234, 0.057);
    tube(g, 0x65853c, 0, -0.19, 0, 0.144, 0.082, 0.401);
  } else {
    oval(g, 0x887181, 0, 0.121, 0, 0.136, 0.164, 0.14);
    for (let i = 0; i < 7; i++)
      ring(g, i % 2 ? 0xddd0ae : 0x684d53, 0, 0.156 + i * 0.009, 0, 0.121 - i * 0.006, 0.006).rotation.x = 1.42;
  }
  g.rotation.z = 0.21;
  return g;
}
export function foil(parent: Group) {
  const g = group(parent, 0, 1.204, -1.566);
  const folds = new PlaneGeometry(0.586, 0.475, 44, 24);
  const p = folds.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      a = x * 5.73,
      wave = Math.sin(i * 971 + y * 11) * Math.cos(71 * x + 8 * y) * 0.016;
    const r = 0.256 - 0.18 * y + wave;
    p.setXYZ(i, Math.sin(a) * r, y + 0.063 * Math.abs(a) + wave, Math.cos(a) * r + 0.038);
  }
  folds.computeVertexNormals();
  const m = part(g, folds, 0xbfc2c8, 0, 0, 0);
  m.material.flatShading = true;
  m.material.side = DoubleSide;
  m.material.metalness = 0.55;
  m.material.roughness = 0.27;
  return g;
}
export function rhinoVest(g: Group) {
  oval(g, 0x797e88, 0, -0.28, 0, 0.315, 0.344, 0.236);
  ring(g, 0x515866, 0, -0.077, 0, 0.23, 0.012).rotation.x = 1.53;
  for (const s of [-1, 1]) box(g, 0x42495c, s * 0.112, -0.104, 0.191, 0.029, 0.294, 0.01).rotation.z = -s * 0.33;
  oval(g, 0xd9a646, 0, -0.217, 0.247, 0.053, 0.053, 0.01);
}
export function baby(parent: import('three').Object3D) {
  const sling = group(parent, 0, -0.084, 0.177);
  for (const s of [-1, 1])
    box(sling, 0x306b75, 0.097 * s, 0.026, -0.072, 0.057, 0.287, 0.039).rotation.set(-0.58, 0, -s * 0.3);
  oval(sling, 0xe9d4ae, 0, 0.03, 0, 0.095, 0.129, 0.078);
  oval(sling, 0xb87b5e, 0, 0.126, 0, 0.056, 0.059, 0.051);
  oval(sling, 0xf2e7ca, 0, 0.15, 0.009, 0.064, 0.05, 0.059);
  ring(sling, 0xcc9665, 0, 0.137, 0.011, 0.061, 0.007).rotation.x = 1.51;
  oval(sling, 0x367480, 0, -0.029, 0.026, 0.143, 0.157, 0.094);
  for (let i = 0; i < 5; i++)
    ring(sling, i % 2 ? 0xf5d39d : 0xd29252, 0, -0.004 + i * 0.01, 0.026, 0.133, 0.006).rotation.x = 1.37;
  sew(sling, 0.2);
  return sling;
}
export function pole(parent: Group, street: boolean) {
  const g = group(parent, 0, 0, 0);
  tube(g, 0xddd3ac, 0, -0.5, 0, 0.018, 0.018, 1.54);
  for (let i = 0; i < 30; i++)
    tube(g, i % 2 ? 0x2e2b2b : 0xffc950, 0, 0.209 - i * 0.049, 0, 0.019, 0.019, 0.046, 9).rotation.z = 0.08;
  const round = group(g, 0, 0.207, 0);
  for (const [z, r, c] of [
    [0, 0.188, 0xb62c21],
    [0.006, 0.16, 0xf2cb33],
  ])
    tube(round, c, 0, 0, z, r, r, 0.01, 40).rotation.x = Math.PI / 2;
  box(round, 0x282523, 0, 0, 0.025, 0.32, 0.048, 0.006);
  sign(
    round,
    0,
    0.072,
    0.027,
    0.22,
    0.083,
    (c) => {
      c.fillStyle = '#24211b';
      c.textAlign = 'center';
      c.font = '900 104px sans-serif';
      c.fillText('STOP', 128, 101, 238);
    },
    street
  );
  sew(g);
  return g;
}
