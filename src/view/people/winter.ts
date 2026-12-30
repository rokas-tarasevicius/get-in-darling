import { Group, type Object3D } from 'three';
import { box, group, oval, ring, sign, tube, sew } from './pieces';

const blue = 0x23578a,
  brass = 0xc09651;
export function frontDoor(parent: Object3D, street = false) {
  const door = group(parent, 0, 0, 0);
  box(door, blue, 0, 0, 0, 0.96, 1.98, 0.055);
  for (const s of [-1, 1])
    for (const y of [-0.55, 0.54]) {
      box(door, 0x143964, s * 0.207, y, 0.031, 0.349, 0.71, 0.016);
      box(door, 0x3974a5, s * 0.207, y, 0.04, 0.328, 0.685, 0.02);
      box(door, 0x204978, s * 0.207, y, 0.05, 0.293, 0.65, 0.016);
    }
  for (let i = 0; i < 74; i++)
    box(
      door,
      0x356894,
      Math.sin(13 * i) * 0.464,
      Math.cos(i * 51) * 0.92,
      0.028,
      0.0015,
      0.02 + 0.018 * Math.cos(31 * i),
      0.001
    );
  sign(
    door,
    0,
    0.135,
    0.04,
    0.175,
    0.085,
    (c) => {
      c.font = 'bold 126px Georgia';
      c.textAlign = 'center';
      c.fillStyle = '#4a2916';
      c.fillText('23', 132, 115);
      c.fillStyle = '#ffdb88';
      c.fillText('23', 128, 109);
    },
    street
  );
  box(door, brass, 0, 0, 0.034, 0.339, 0.096, 0.014);
  box(door, 0x1d1716, 0, 0, 0.042, 0.31, 0.078, 0.009);
  for (const s of [-1, 1]) {
    oval(door, 0xa67557, s * 0.043, 0.001, 0.045, 0.039, 0.028, 0.006);
    oval(door, 0xefe3d4, s * 0.041, 0, 0.05, 0.02, 0.008, 0.005);
    oval(door, 0x3a2619, s * 0.041, 0, 0.054, 0.008, 0.009, 0.003);
    box(door, 0x321e18, s * 0.04, 0.017, 0.051, 0.047, 0.005, 0.004).rotation.z = s * 0.13;
  }
  oval(door, brass, 0.362, -0.08, 0.06, 0.041, 0.041, 0.04);
  ring(door, brass, -0.346, 0.074, 0.057, 0.04, 0.008);
  box(door, brass, 0.36, -0.158, 0.034, 0.026, 0.047, 0.009);
  oval(door, 0x161823, 0.36, -0.159, 0.039, 0.006, 0.013, 0.003);
  sew(door, 0.1);
  const flap = group(door, 0, 0.04, 0.061);
  box(flap, brass, 0, -0.04, 0, 0.32, 0.08, 0.007);
  box(flap, 0xffdc8b, 0, -0.075, 0.006, 0.315, 0.004, 0.005);
  flap.rotation.x = -1.36;
  return { door, flap };
}
export function budgie(parent: Object3D) {
  const g = group(parent, 0, 0, 0);
  tube(g, 0x369997, 0, -0.137, 0, 0.156, 0.143, 0.046);
  for (const y of [-0.107, 0.025, 0.083]) ring(g, brass, 0, y, 0, 0.144, 0.003).rotation.x = Math.PI / 2;
  for (let i = 0; i < 22; i++) {
    const a = (i * Math.PI) / 11,
      x = Math.cos(a),
      z = Math.sin(a);
    tube(g, 0xc2aa86, 0.143 * x, -0.01, 0.143 * z, 0.0018, 0.0018, 0.2, 5);
    const spoke = group(g, 0, 0.089, 0);
    spoke.rotation.y = -a;
    tube(spoke, 0xd1c4a3, 0.074, 0.038, 0, 0.002, 0.002, 0.158, 5).rotation.z = 1.06;
  }
  ring(g, brass, 0, 0.196, 0, 0.033, 0.004);
  tube(g, brass, 0, 0.164, 0, 0.025, 0.027, 0.014);
  box(g, 0xd2a16e, 0, -0.021, 0, 0.288, 0.01, 0.016);
  box(g, 0x42adb7, 0.12, -0.064, 0.03, 0.052, 0.059, 0.055);
  ring(g, 0xd3a439, 0.041, 0.092, 0.052, 0.043, 0.004);
  sew(g, 0.06);
  return g;
}
export function flowers(parent: Object3D, colour = 0xd54561) {
  const g = group(parent, 0, 0, 0);
  for (let i = 0; i < 7; i++) {
    const stem = group(g, 0, 0, 0);
    stem.rotation.z = (i - 3) * 0.137;
    stem.rotation.x = Math.sin(i * 7) * 0.21;
    const h = 0.29 + 0.033 * Math.sin(i * 13);
    tube(stem, 0x37512d, 0, h / 2, 0, 0.003, 0.004, h, 5);
    oval(stem, 0x64834c, 0.015, 0.18, 0, 0.015, 0.07, 0.007).rotation.z = -0.4;
    for (let j = 0; j < 6; j++)
      oval(
        stem,
        j % 3 ? colour : 0xffbcbc,
        0.019 * Math.cos(j * 2.4),
        h + 0.012 * Math.sin(j * 4),
        0.019 * Math.sin(j * 2.4),
        0.021,
        0.022,
        0.02
      ).rotation.z = j;
  }
  tube(g, 0xcab398, 0, 0.043, 0, 0.08, 0.022, 0.197);
  ring(g, 0x873143, 0, 0.033, 0, 0.054, 0.006).rotation.x = Math.PI / 2;
  sew(g, 0.24);
  return g;
}
export function lamp(parent: Group) {
  const g = group(parent, 0, 0, 0);
  tube(g, brass, 0, -0.52, 0, 0.013, 0.018, 1.14);
  for (const y of [-0.18, -0.14, -0.1]) oval(g, 0x8a592b, 0, y, 0, 0.032, 0.037, 0.032);
  tube(g, 0xe6be82, 0, 0.063, 0, 0.089, 0.172, 0.176, 32);
  for (let i = 0; i < 24; i++) {
    const p = group(g, 0, 0, 0);
    p.rotation.y = (i * Math.PI) / 12;
    tube(p, 0xb78654, 0.132, 0.064, 0, 0.002, 0.002, 0.196, 5).rotation.z = 0.44;
    tube(p, 0xbf8747, 0.17, -0.048, 0, 0.003, 0.005, 0.042, 5);
  }
  for (const [y, r] of [
    [0.151, 0.09],
    [-0.025, 0.172],
  ])
    ring(g, 0x90452b, 0, y, 0, r, 0.006).rotation.x = Math.PI / 2;
  oval(g, brass, 0, 0.16, 0, 0.013, 0.019, 0.013);
  sew(g, 0.09);
  return g;
}
export function mattress(parent: Group) {
  const bed = group(parent, 0, 0, 0);
  box(bed, 0xd4c7a8, 0, 0, 0, 0.36, 1.59, 0.21);
  for (const s of [-1, 1]) tube(bed, 0xe1d6bc, 0.175 * s, 0, 0.093, 0.018, 0.018, 1.59, 8);
  for (let i = 0; i < 9; i++) {
    for (const side of [-1, 1]) oval(bed, 0xaf9c78, side * 0.094, 0.77 - i * 0.188, 0.107, 0.014, 0.014, 0.008);
    box(bed, 0x958461, 0, 0.77 - i * 0.188, 0.106, 0.36, 0.003, 0.003).rotation.z = 0.3;
  }
  box(bed, 0x9a6840, 0, 0.55, 0.11, 0.37, 0.037, 0.009);
  sew(bed, 0.095);
  return bed;
}
