import type { Group, Object3D } from 'three';
import { group, oval, box, tube, ring, sign, sew } from './pieces';
import type { Look } from './cast';
import { pole, rhinoVest } from './spring';

const gold = 0xd6b378;
export function outfits(look: Look, head: Group, chest: Group, side: Group, pelvis: Object3D, street: boolean) {
  for (const p of look.props ?? []) {
    switch (p) {
      case 'cake': {
        const bun = group(chest, 0, -0.103, 0.043);
        tube(bun, 0xb97c3c, 0, 0, 0, 0.447, 0.485, 0.171, 32).rotation.x = 1.57;
        for (let i = 0; i < 75; i++) {
          const a = 2.4 * i,
            r = 0.098 + 0.337 * Math.sqrt(i / 75);
          oval(bun, 0x82512d, r * Math.cos(a), r * Math.sin(a), 0.087, 0.012 + 0.01 * Math.sin(a), 0.017, 0.008);
        }
        box(head, 0xf3ce62, 0, 0.109, 0, 0.176, 0.068, 0.156).rotation.z = 0.16;
        break;
      }
      case 'scythe':
        tube(side, 0x55453d, 0, 0.017, 0, 0.017, 0.017, 1.431);
        oval(side, 0xa8b7b7, -0.152, 0.678, 0, 0.238, 0.056, 0.009).rotation.z = 0.35;
        ring(chest, 0x80da42, 0, 0, 0.036, 0.132, 0.006).rotation.x = 1.85;
        break;
      case 'stand': {
        const stand = street ? group(pelvis, 0.065, 0.527, 0.024) : side;
        tube(stand, 0x87929b, 0.147, 0.025, 0, 0.009, 0.009, street ? 0.908 : 1.466);
        box(stand, 0xadad9d, 0.133, 0.471, 0, 0.151, 0.009, 0.009);
        box(stand, 0xdad8c4, 0.063, 0.358, 0, 0.087, 0.176, 0.034);
        tube(stand, 0xe0e1cd, 0.065, 0.153, 0, 0.0025, 0.0025, 0.258);
        if (street) sew(stand);
        break;
      }
      case 'clock':
        box(side, 0x63412f, 0, 0, 0, 0.18, 0.254, 0.093);
        oval(side, 0xdacab2, 0, 0, 0.052, 0.078, 0.078, 0.008);
        ring(side, gold, 0, 0, 0.058, 0.078, 0.005);
        ring(side, gold, 0, 0.13, 0, 0.046, 0.006);
        box(side, 0x262729, 0, 0.03, 0.062, 0.005, 0.069, 0.002);
        box(side, 0x262729, -0.015, 0.014, 0.062, 0.007, 0.058, 0.002).rotation.z = 0.81;
        break;
      case 'ears':
        oval(head, 0xba6c49, 0, 0.06, 0.008, 0.109, 0.081, 0.134);
        for (const s of [-1, 1]) oval(head, 0xc17c53, s * 0.085, 0.128, 0, 0.029, 0.056, 0.028).rotation.z = -s * 0.33;
        ring(head, 0xe9b28a, 0, 0.05, 0.008, 0.098, 0.014).rotation.x = 1.56;
        break;
      case 'crown':
        tube(head, 0x804ca1, 0, 0.081, 0, 0.117, 0.102, 0.064).scale.z = 1.1;
        for (let i = 0; i < 12; i++)
          tube(head, 0x9954ab, 0.101 * Math.sin(i * 0.524), 0.133, 0.108 * Math.cos(i * 0.524), 0.001, 0.034, 0.062, 4);
        break;
      case 'turban':
      case 'tabwrap':
      case 'chef': {
        const c = p === 'chef' ? 0xf5e9db : p === 'turban' ? 0xedb6c9 : 0x9152a5;
        for (let i = 0; i < 5; i++) {
          const h = ring(head, c, 0, 0.053 + i * 0.021, 0, 0.091 + i * 0.004, 0.024);
          h.rotation.x = 1.57 + 0.09 * Math.sin(i * 4);
          h.rotation.y = 0.27 * Math.cos(i);
          h.scale.y = 1.16;
        }
        oval(head, c, 0, 0.148, 0, 0.139, 0.079, 0.152);
        if (p !== 'chef') oval(head, c, 0.068, 0.144, 0.109, 0.046, 0.09, 0.049).rotation.z = -0.69;
        break;
      }
      case 'disc':
      case 'panama':
      case 'pork':
      case 'topper':
      case 'police':
      case 'hardhat':
      case 'beret':
      case 'cap':
      case 'peak':
      case 'cycle':
      case 'tricorn': {
        const rim = p === 'disc' ? 0.216 : p === 'panama' ? 0.151 : p === 'beret' ? 0.107 : 0.129;
        const height = p === 'topper' ? 0.162 : p === 'police' ? 0.132 : p === 'beret' ? 0.039 : 0.074;
        const c =
          p === 'cap' && look.age === 64
            ? 0xb8312c
            : p === 'disc'
              ? look.age === 70
                ? 0xf8c614
                : 0xf9f3ea
              : p === 'panama'
                ? 0xe7cf9f
                : p === 'hardhat' || p === 'cap'
                  ? 0xe2e0dc
                  : p === 'cycle'
                    ? 0xa92825
                    : 0x1d202b;
        const h = group(head, 0, 0.055, 0);
        h.rotation.z = p === 'disc' ? 0.21 : p === 'beret' ? -0.25 : 0.02;
        const peak = ['cycle', 'peak', 'cap', 'hardhat'].includes(p);
        if (peak || p === 'beret') oval(h, c, 0, 0.021, 0.002, 0.112, height, 0.133);
        else tube(h, c, 0, height / 2, 0, p === 'topper' ? 0.115 : 0.088, 0.104, height, 28).scale.z = 1.19;
        if (p !== 'beret' && p !== 'cap') oval(h, c, 0, 0, peak ? 0.084 : 0, rim, 0.008, peak ? 0.088 : rim * 1.1);
        if (!peak) tube(h, p === 'disc' ? 0xd99816 : 0x373543, 0, 0.016, 0, 0.106, 0.109, 0.022, 26).scale.z = 1.18;
        if (p === 'police' || p === 'peak') oval(h, gold, 0, 0.042, 0.126, 0.019, 0.022, 0.005);
        if (p === 'disc')
          for (let i = 0; i < 7; i++)
            oval(
              h,
              0xffe7a1,
              0.105 + 0.033 * Math.sin(i),
              0.044 + 0.031 * Math.cos(i),
              0.087,
              0.019,
              0.026,
              0.013
            ).rotation.z = -i;
        if (p === 'cycle')
          for (const s of [-1, 1]) box(h, 0x2a2423, s * 0.066, -0.077, 0.042, 0.009, 0.21, 0.014).rotation.z = -s * 0.31;
        if (p === 'tricorn')
          for (let i = 0; i < 3; i++) {
            const edge = group(h, 0, 0, 0);
            edge.rotation.y = 2.094 * i;
            box(edge, 0x141624, 0, 0.028, -0.092, 0.265, 0.07, 0.019);
            box(edge, gold, 0, 0.062, -0.092, 0.267, 0.008, 0.02);
          }
        break;
      }
      case 'cone': {
        const cone = group(pelvis, street ? -0.354 : -0.307, street ? -0.622 : 0.298, street ? 0.132 : 0.152);
        if (!street) cone.rotation.z = 0.18;
        box(cone, 0x2c2c30, 0, -0.236, 0, 0.3, 0.043, 0.3);
        tube(cone, 0xf36927, 0, 0, 0, 0.023, 0.123, 0.461);
        tube(cone, 0xf2f3df, 0, 0.046, 0, 0.055, 0.08, 0.117);
        sew(cone, 0.06);
        break;
      }
      case 'pole': {
        const stick = pole(side, street);
        stick.position.set(0.063, 0.025, 0);
        stick.rotation.z = -0.34;
        if (street) {
          stick.position.set(0.041, 0.62, 0);
          stick.rotation.z = -0.298;
        }
        break;
      }
      case 'rhino':
        rhinoVest(chest);
        break;
      case 'rose':
        for (let i = 0; i < 11; i++)
          oval(
            chest,
            i % 2 ? 0xe6ded0 : 0xfff3e2,
            0.108 + 0.016 * Math.sin(i * 2.4),
            -0.057 + 0.019 * Math.cos(i * 2.4),
            0.134 + i * 0.001,
            0.014,
            0.016,
            0.012
          ).rotation.z = i * 0.85;
        box(chest, 0x718657, 0.102, -0.1, 0.139, 0.008, 0.065, 0.008).rotation.z = -0.21;
        break;
      case 'carrier':
        box(side, 0x8c5545, -0.138, -0.112, 0, 0.369, 0.3, 0.263);
        box(side, 0x382c2a, -0.138, -0.112, 0.132, 0.274, 0.218, 0.012);
        for (let i = -6; i <= 6; i++) box(side, 0xbebebe, -0.138 + i * 0.02, -0.112, 0.145, 0.004, 0.218, 0.005);
        ring(side, 0xd9ad71, -0.138, 0.041, 0, 0.051, 0.008);
        break;
      case 'cardboard': {
        if (!street) break; // Trev puts it beside him once aboard.
        const cab = group(chest, 0, -0.289, 0.108);
        box(cab, 0x222126, 0, 0, 0, 0.672, 0.395, 0.617);
        box(cab, 0x8c9597, 0, -0.05, 0.319, 0.231, 0.132, 0.012);
        for (const s of [-1, 1]) oval(cab, 0xfae8b2, s * 0.236, -0.063, 0.313, 0.058, 0.058, 0.017);
        sign(
          cab,
          0,
          0.219,
          0.313,
          0.213,
          0.074,
          (c) => {
            c.fillStyle = '#ffc036';
            c.fillRect(0, 0, 256, 128);
            c.fillStyle = '#201a1b';
            c.font = 'bold 110px sans-serif';
            c.fillText('TAXI', 12, 103, 233);
          },
          street
        );
        break;
      }
      case 'torch':
      case 'nurse':
        ring(head, p === 'torch' ? 0x312a29 : 0xf8eee4, 0, 0.047, 0.012, 0.102, 0.01).rotation.x = 1.58;
        if (p === 'torch') oval(head, 0xf7dd93, 0, 0.052, 0.122, 0.022, 0.021, 0.012);
        else {
          box(head, 0xede8e2, 0, 0.092, 0.05, 0.16, 0.07, 0.056);
          box(head, 0xb94e5c, 0, 0.1, 0.087, 0.029, 0.009, 0.009);
        }
        break;
      case 'bucket':
        tube(side, 0x9faaa8, 0, 0, 0, 0.135, 0.087, 0.226);
        ring(side, 0xd7dcdc, 0, 0.112, 0, 0.132, 0.009).rotation.x = 1.57;
        break;
      case 'phones':
        for (const s of [-1, 1]) oval(chest, 0x2b2429, 0.093 * s, -0.002, 0.126, 0.041, 0.049, 0.031);
        ring(chest, 0x37323a, 0, 0.018, 0.016, 0.124, 0.011).rotation.x = 1.71;
        break;
      case 'wheels': {
        const chair = group(pelvis, 0, -0.17, 0);
        box(chair, 0x27292a, 0, 0.027, -0.03, 0.465, 0.069, 0.386);
        box(chair, 0x27292a, 0, 0.225, -0.206, 0.484, 0.443, 0.069);
        for (const s of [-1, 1]) {
          const wheel = group(chair, s * 0.283, -0.071, -0.079);
          wheel.rotation.y = 1.57;
          ring(wheel, 0x27282e, 0, 0, 0, 0.306, 0.026);
          ring(wheel, 0xabaeb5, 0, 0, s * 0.034, 0.266, 0.009);
          for (let i = 0; i < 11; i++) box(wheel, 0xb2b6b9, 0, 0, 0, 0.612, 0.004, 0.004).rotation.z = i * 0.286;
          ring(wheel, 0x242932, -0.354, -0.252, 0, 0.065, 0.016);
          box(chair, 0xa0a5b1, s * 0.214, 0.15, 0.012, 0.027, 0.023, 0.422);
        }
        sew(chair);
        break;
      }
      case 'stethoscope':
        ring(chest, 0x396669, -0.102, -0.13, 0.149, 0.06, 0.006).scale.y = 1.58;
        oval(chest, 0xbbc4c3, -0.133, -0.051, 0.157, 0.023, 0.023, 0.009);
        break;
      case 'book':
      case 'briefcase':
      case 'laptop':
      case 'keyboard': {
        const g = group(side, street ? 0 : -0.18, street ? 0 : -0.093, 0.025);
        const board = p === 'keyboard',
          w = board ? 0.547 : p === 'book' ? 0.184 : 0.349;
        box(g, p === 'book' ? 0xb84338 : p === 'briefcase' ? 0x673e28 : 0x373947, 0, 0, 0, w, board ? 0.109 : 0.245, 0.07);
        if (p === 'briefcase') ring(g, 0x4c3426, 0, 0.141, 0, 0.054, 0.011).scale.y = 0.6;
        if (board)
          for (let i = 0; i < 21; i++) {
            box(g, 0xf2e7d8, (i - 10) * 0.025, 0, 0.04, 0.023, 0.101, 0.008);
            if (i % 7 !== 2 && i % 7 !== 6) box(g, 0x252323, (i - 9.5) * 0.025, 0.023, 0.051, 0.013, 0.059, 0.013);
          }
        if (p === 'laptop') box(g, 0x2c2927, 0, -0.11, -0.115, w, 0.024, 0.235);
        break;
      }
      case 'cross':
        box(chest, gold, 0, -0.106, 0.151, 0.009, 0.071, 0.008);
        box(chest, gold, 0, -0.09, 0.151, 0.047, 0.01, 0.008);
        break;
      case 'tin':
        tube(side, 0xb7b0a2, -0.095, -0.039, 0, 0.145, 0.142, 0.083);
        tube(side, 0x852341, -0.095, 0.004, 0, 0.153, 0.153, 0.019);
        break;
      case 'pins':
        for (let i = 0; i < 7; i++)
          oval(
            chest,
            [0xa8402c, gold, 0x577489][i % 3],
            0.079 + 0.04 * (i % 2),
            -0.039 - i * 0.018,
            0.15,
            0.018,
            0.018,
            0.006
          );
        break;
      case 'lens':
        ring(side, gold, 0, 0.102, 0, 0.066, 0.007);
        tube(side, 0x3b2d2b, 0, -0.038, 0, 0.009, 0.009, 0.154);
        break;
    }
  }
}
