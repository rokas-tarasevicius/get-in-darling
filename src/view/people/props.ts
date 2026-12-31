import {
  CatmullRomCurve3,
  PlaneGeometry,
  TubeGeometry,
  Vector3,
  Color,
  Float32BufferAttribute,
  DoubleSide,
  CylinderGeometry,
  Group,
  Mesh,
  type MeshStandardMaterial,
  Object3D,
  SphereGeometry,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Look } from './cast';
import { details } from './details';
import type { Rig } from './rig';

import { part, oval, box, group, ring } from './pieces';
/** Static clumps of wool and hair share one draw per joint. */
function batch(g: Group, amount: number) {
  const pieces = g.children as Mesh<BufferGeometry, MeshStandardMaterial>[];
  const material = pieces[0].material;
  const parts = pieces.map((m) => {
    m.updateMatrix();
    return m.geometry.applyMatrix4(m.matrix);
  });
  const joined = mergeGeometries(parts);
  const positions = joined.getAttribute('position');
  const color = [];
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i),
      y = positions.getY(i),
      z = positions.getZ(i);
    const offset = Math.sin(528 * x + 119 * y) * Math.cos(592 * y - 418 * z);
    const t = 0.68 + 0.24 * offset + 0.16 * Math.sin(1667 * x + 418 * z) + 0.14 * Math.cos(146 * x - 92 * z);
    positions.setXYZ(i, x + amount * offset, y + amount * Math.sin(617 * z + 297 * x), z + amount * offset);
    color.push(t, t, t);
  }
  joined.setAttribute('color', new Float32BufferAttribute(color, 3));
  material.vertexColors = true;
  material.roughness = 0.91;
  for (const p of parts) p.dispose();
  for (const m of pieces.slice(1)) m.material.dispose();
  g.clear().add(new Mesh(joined, material));
}
function lobster(g: Group) {
  const shell = 0x9f3c23;
  for (let i = 0; i < 6; i++) oval(g, shell, 0, 0.055 - i * 0.035, 0.014 * Math.sin(i), 0.047 - i * 0.003, 0.039, 0.041);
  for (const s of [-1, 1]) {
    oval(g, 0x151211, s * 0.027, 0.085, 0.028, 0.007, 0.008, 0.007);
    for (let i = 0; i < 4; i++)
      box(g, shell, s * 0.06, -i * 0.024, 0.006, 0.066, 0.005, 0.006).rotation.z = s * (0.4 - i * 0.2);
    box(g, shell, s * 0.051, 0.144, 0, 0.004, 0.188, 0.004).rotation.z = -s * 0.4;
    box(g, shell, s * 0.067, 0.066, 0, 0.027, 0.119, 0.027).rotation.z = -s * 0.66;
    const claw = group(g, s * 0.098, 0.107, 0);
    claw.name = s > 0 ? 'leftClaw' : 'rightClaw';
    oval(claw, shell, s * 0.011, 0.043, 0, 0.034, 0.066, 0.023).rotation.z = -s * 0.32;
    oval(claw, shell, -s * 0.024, 0.07, 0, 0.012, 0.046, 0.015).rotation.z = s * 0.16;
    oval(g, shell, s * 0.019, -0.144, 0, 0.024, 0.037, 0.01).rotation.z = s * 0.66;
  }
}
export function umbrella(parent: Object3D, colour = 0x2a3a4d) {
  const g = group(parent, 0, 0, 0);
  part(g, new CylinderGeometry(0.007, 0.007, 0.83, 7), 0x49423f, 0, 0.326, 0);
  const dome = part(g, new SphereGeometry(0.57, 12, 5, 0, Math.PI * 2, 0, 1.41), colour, 0, 0.525, 0);
  dome.scale.y = 0.38;
  dome.material.side = 2;
  return g;
}

/** Attach pieces in joint coordinates, with independent grip and face anchors. */
export function dress(rig: Rig, look: Look, street: boolean) {
  const j = rig.joint,
    head = j.Head,
    torso = j.Spine2;
  const { y, z } = j.LEye.position;
  const male = rig.height > 1.8;
  const glints = [j.LEye, j.REye].map((eye) => {
    const m = oval(eye, 0xffeed9, -0.003, 0.0026, male ? 0.0175 : 0.0153, 0.0016, 0.00145, 0.001);
    m.material.emissive = new Color(0xffefd8).multiplyScalar(0.52);
    return m;
  });
  // Dark backing behind the teeth. The supplied visemes open through the head.
  oval(head, 0x240d11, 0, y - 0.076, z - 0.002, 0.024, 0.017, 0.009);
  const grip = group(j.RHand, 0, 0, 0);
  const prop = look.props ?? [];
  const items = new Map<string, Group>();
  let handle: Group | undefined;
  if (street && look.age >= 18) {
    const phone = group(grip, 0, 0.078, 0);
    box(phone, 0x17181d, 0, 0, 0, 0.075, 0.148, 0.012);
    box(phone, 0x92b1bf, 0, 0, -0.007, 0.067, 0.132, 0.002).material.emissive.set(0x8095a4);
    if (!look.gear) items.set('phone', phone);
    else phone.removeFromParent();
    const smoke = group(grip, 0, 0.068, 0);
    box(smoke, 0xe4dbcc, 0, 0, 0.023, 0.008, 0.008, 0.084);
    box(smoke, 0xff863c, 0, 0, 0.066, 0.008, 0.008, 0.006).material.emissive.set(0xf24912);
    items.set('smoke', smoke);
    items.set('umbrella', umbrella(grip, look.brolly));
  }
  if (look.style === 'curls') {
    const hair =
      look.hair === 'copper' ? 0x89381f : look.hair === 'fair' ? 0xb88350 : look.hair === 'espresso' ? 0x36261d : 0xaea6a1;
    const rolls = group(head, 0, y + 0.047, 0.003);
    // Concentrate the set around the ears and hairline. Tuck the roots
    // into the scalp and vary each lock's direction and highlights.
    for (let i = 0; i < 47; i++) {
      const a = i * 2.39996;
      const high = (0.041 * (i % 5)) / 4;
      const width = 0.083 - 0.45 * high;
      const roll = oval(
        rolls,
        hair,
        width * Math.sin(a),
        high + 0.016 * Math.cos(a) - 0.002,
        0.99 * (width + 0.006) * Math.cos(a),
        0.019 + 0.006 * Math.sin(17 * a),
        0.024 + 0.005 * Math.cos(3 * a),
        0.025
      );
      roll.rotation.z = -0.85 * Math.sin(7 * a);
    }
    batch(rolls, 0.0025);
  }
  if (look.style === 'bun' || look.style === 'pony') {
    const colour =
      look.hair === 'plum' ? 0x5a2c37 : look.hair === 'silver' ? 0xb7b2a8 : look.hair === 'fair' ? 0xbb864e : 0x302223;
    oval(head, colour, 0, y + 0.052, -0.096, 0.06, 0.061, 0.048);
    if (look.style === 'bun') box(head, 0xb6772c, 0, y + 0.088, -0.1, 0.186, 0.006, 0.006).rotation.z = 0.48;
    else oval(head, colour, 0, y - 0.021, -0.132, 0.042, 0.11, 0.034).rotation.x = 0.31;
  }
  if (look.outfit === 'sheepskin' || look.outfit === 'sequins' || look.outfit === 'anorak') {
    const coat = group(torso, 0, male ? 0.167 : 0.123, 0);
    const fur = look.outfit === 'sequins',
      hood = look.outfit === 'anorak';
    for (let i = 0; i < 38; i++) {
      const a = 0.73 + i * 0.13,
        extra = fur ? 0.02 : 0;
      const width = 0.134 + extra;
      const roll = oval(
        coat,
        hood ? 0x2f3f4c : fur ? 0x6e354c : 0xdbcbad,
        width * Math.sin(a),
        -0.067 * Math.cos(a) + 0.006 * Math.sin(i * 3.4),
        0.142 * Math.cos(a),
        0.034 + extra,
        0.05 + extra,
        0.037 + extra
      );
      roll.rotation.z = 0.31 * Math.sin(a);
    }
    batch(coat, hood ? 0.001 : 0.006);
  }
  for (const p of prop) {
    switch (p) {
      case 'spectacles': {
        const centre = Math.abs(j.LEye.position.x) + 0.002;
        const front = z + (male ? 0.029 : 0.026);
        const drop = look.age > 55 ? 0.006 : 0.002;
        for (const s of [-1, 1]) {
          const rim = ring(head, prop.includes('felt') ? 0xaaaeb1 : 0x4e3528, s * centre, y - drop, front, 0.025, 0.0015);
          rim.scale.y = look.age < 18 ? 1.12 : male ? 0.74 : 0.9;
          if (look.age < 18) rim.scale.x = 1.14;
          rim.rotation.y = s * 0.11;
          const temple = box(
            head,
            0x49352d,
            s * (centre + 0.031),
            y + 0.002 - drop * 0.5,
            front - 0.06,
            0.0026,
            0.0035,
            0.116
          );
          temple.rotation.y = -s * 0.109;
          temple.rotation.x = 0.055;
          oval(head, 0xc3a66d, s * (centre + 0.025), y - drop + 0.004, front - 0.003, 0.0028, 0.002, 0.002);
        }
        box(head, 0x563e2d, 0, y - drop + 0.004, front + 0.003, 2 * centre - 0.048, 0.0028, 0.0035);
        break;
      }
      case 'hat': {
        const hat = group(head, 0, y + 0.079, 0.01);
        hat.rotation.z = 0.14;
        oval(hat, 0x182137, 0, 0, 0, 0.17, 0.012, 0.152);
        oval(hat, 0x1f2940, 0, 0.024, 0, 0.104, 0.068, 0.122);
        const ribbon = ring(hat, 0xb79667, 0, 0.013, 0, 0.103, 0.006);
        ribbon.rotation.x = 1.57;
        ribbon.scale.y = 1.16;
        for (let i = 0; i < 3; i++)
          oval(hat, 0x926883, 0.076 + i * 0.011, 0.025, 0.088, 0.029, 0.012, 0.017).rotation.z = i * 1.9;
        break;
      }
      case 'towel': {
        const towel = new PlaneGeometry(0.092, 0.39, 10, 18);
        const pos = towel.getAttribute('position');
        const colors: number[] = [];
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i),
            f = pos.getY(i) + 0.195;
          const a = Math.min(1, f / 0.2) * 2.48 - 0.7;
          const wrinkle = Math.sin(x * 191 + f * 5) * 0.005;
          pos.setXYZ(
            i,
            x,
            0.106 * Math.cos(a) + wrinkle - Math.max(0, f - 0.2),
            0.133 * Math.sin(a) + 0.033 + wrinkle - 0.19 * Math.max(0, f - 0.2)
          );
          colors.push(
            ...new Color(
              (Math.abs(x) > 0.03 && Math.abs(x) < 0.04) || (f > 0.343 && f < 0.37) ? 0xa0272d : 0xfdf6e6
            ).toArray()
          );
        }
        towel.setAttribute('color', new Float32BufferAttribute(colors, 3));
        towel.computeVertexNormals();
        const cloth = part(torso, towel, 0xffffff, 0.126, 0.069, -0.037);
        cloth.material.side = DoubleSide;
        cloth.material.vertexColors = true;
        break;
      }
      case 'lanyard': {
        const h = male ? 0.18 : 0.14;
        const z = male ? 0.173 : 0.155;
        for (const sign of [-1, 1]) {
          const path = [
            new Vector3(sign * 0.072, h, 0.011),
            new Vector3(sign * 0.067, h - 0.076, z * 0.82),
            new Vector3(sign * 0.049, h - 0.184, z),
            new Vector3(0, h - 0.272, z),
          ];
          part(torso, new TubeGeometry(new CatmullRomCurve3(path), 14, 0.004, 5), look.label ? 0xe32c6a : 0x256ba9, 0, 0, 0);
        }
        if (look.label) {
          box(torso, 0xe63981, 0, h - 0.291, z, 0.028, 0.041, 0.019);
          ring(torso, 0xc2a582, 0, h - 0.271, z, 0.008, 0.002);
        } else {
          box(torso, 0xc6ccc4, 0, h - 0.313, z, 0.086, 0.057, 0.004);
          box(torso, 0x3376ab, 0, h - 0.296, z + 0.003, 0.08, 0.011, 0.002);
        }
        break;
      }
      case 'holdall':
      case 'cage': {
        const covered = p === 'cage';
        if (street) handle = group(j.LFinger21, 0, 0, 0);
        const bag = handle ? group(handle, 0, covered ? -0.255 : -0.19, 0) : group(j.Pelvis, 0, 0.135, 0.294);
        if (street) bag.rotation.y = 1.35;
        const colour = covered ? 0xe6d7c8 : 0x4b2b21;
        const h = covered ? 0.302 : 0.184;
        const shape = part(
          bag,
          new CylinderGeometry(covered ? 0.16 : 0.19, covered ? 0.178 : 0.211, h, 32, 7),
          colour,
          0,
          0,
          0
        );
        shape.scale.z = covered ? 0.86 : 0.49;
        const pos = shape.geometry.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i),
            y = pos.getY(i),
            z = pos.getZ(i);
          const ripple = 1 + 0.034 * Math.sin(x * 132 + y * 4);
          pos.setXYZ(i, x * ripple, y, z * ripple);
        }
        shape.geometry.computeVertexNormals();
        oval(bag, colour, 0, h / 2, 0, covered ? 0.16 : 0.19, 0.046, covered ? 0.14 : 0.095);
        if (covered) {
          if (street) ring(bag, 0xb09874, 0, 0.204, 0, 0.052, 0.004);
          for (const s of [-1, 1]) box(bag, 0x316581, s * 0.087, 0, 0.126, 0.013, 0.31, 0.003);
        } else {
          ring(bag, 0x603623, 0, 0.135, 0, 0.082, 0.008).scale.y = 0.73;
          for (const s of [-1, 1]) box(bag, 0x785538, s * 0.081, 0.008, 0.087, 0.022, 0.188, 0.013);
        }
        break;
      }
      case 'wings': {
        for (const s of [-1, 1]) {
          const wing = group(torso, s * 0.154, 0.082, -0.142);
          wing.rotation.y = street ? 0 : s * 0.64;
          for (let i = 0; i < 9; i++) {
            const angle = i * 0.168 + 0.31;
            const size = (street ? 0.42 : 0.29) - 0.017 * i;
            oval(
              wing,
              i % 2 ? 0x138f97 : 0x28c1bd,
              s * size * Math.sin(angle),
              size * Math.cos(angle),
              i * 0.006,
              0.066,
              size,
              0.016
            ).rotation.z = -s * angle;
          }
        }
        break;
      }
      case 'rhino': {
        const grey = 0x84858a;
        oval(head, grey, 0, y + 0.045 + 0.086, 0.002, 0.157, 0.116, 0.197);
        oval(head, grey, 0, y + 0.045 + 0.081, 0.146, 0.103, 0.067, 0.128);
        for (const s of [-1, 1]) {
          oval(head, 0x272129, s * 0.078, y + 0.045 + 0.086, 0.204, 0.011, 0.011, 0.008);
          oval(head, grey, s * 0.121, y + 0.045 + 0.168, 0, 0.027, 0.075, 0.043).rotation.z = -s * 0.65;
          oval(head, 0x3c3f47, s * 0.04, y + 0.045 + 0.066, 0.257, 0.017, 0.009, 0.009);
        }
        part(head, new CylinderGeometry(0.006, 0.031, 0.107, 12), 0xdac8a8, 0, y + 0.045 + 0.179, 0.209).rotation.z = -0.34;
        part(head, new CylinderGeometry(0.003, 0.031, 0.076, 12), 0xcebda5, 0, y + 0.045 + 0.186, 0.113);
        ring(head, 0xd3ac4d, 0, y + 0.045 + 0.132, 0.145, 0.024, 0.009);
        break;
      }
      case 'hoops':
        for (const s of [-1, 1]) ring(head, 0xf4cc74, s * 0.078, y - 0.049, 0.023, 0.017, 0.0019).rotation.y = s * 0.38;
        break;
      case 'pearls':
        ring(torso, 0xffeccb, 0, 0.117, 0.031, 0.106, 0.0038).rotation.x = 2.16;
        break;
      case 'scarf': {
        const knit = new CylinderGeometry(0.086, 0.119, 0.106, 48, 32, true);
        const pos = knit.getAttribute('position'),
          colours: number[] = [];
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i),
            y = pos.getY(i),
            z = pos.getZ(i);
          const stripe = y + 0.25 * x + 0.19 * z;
          const fold = 0.029 * Math.sin(stripe * 159) + 0.009 * Math.sin(stripe * 410);
          pos.setXYZ(i, x * (1 + fold), y - 0.21 * z + 0.09 * x, z * (1.07 + fold));
          const base = Math.sin(209 * stripe) > 0.78 ? 0x976447 : 0x384047;
          colours.push(...new Color(base).multiplyScalar(1 + fold * 8).toArray());
        }
        knit.computeVertexNormals();
        knit.setAttribute('color', new Float32BufferAttribute(colours, 3));
        const wrap = part(torso, knit, 0xffffff, 0, 0.187, 0.03);
        wrap.material.vertexColors = true;
        wrap.material.side = DoubleSide;
        break;
      }
      case 'santa':
      case 'bobble':
      case 'beanie': {
        const red = p === 'santa',
          wool = red ? 0xa8131a : p === 'bobble' ? 0x19191c : 0x313134;
        oval(head, wool, 0, y + 0.088, 0.011, 0.107, 0.068, 0.126);
        ring(head, red ? 0xf4f1e8 : wool, 0, y + 0.057, 0.012, 0.096, 0.018).rotation.x = Math.PI / 2;
        if (p === 'bobble') {
          oval(head, wool, -0.014, y + 0.16, -0.011, 0.041, 0.035, 0.042);
          const cuff = ring(head, 0x232125, 0, y + 0.041, 0.012, 0.094, 0.014);
          cuff.rotation.x = 1.48;
          cuff.scale.y = 1.11;
        }
        if (red) {
          oval(head, wool, 0.036, y + 0.149, 0.01, 0.053, 0.092, 0.053).rotation.z = -0.82;
          oval(head, 0xf8f1e5, 0.116, y + 0.163, 0.013, 0.034, 0.035, 0.034);
        }
        break;
      }
      case 'bow':
        for (const s of [-1, 1]) oval(torso, 0x141216, 0.027 * s, 0.151, 0.111, 0.031, 0.026, 0.01).rotation.z = 0.28 * s;
        box(torso, 0x211f22, 0, 0.15, 0.115, 0.025, 0.025, 0.019);
        break;
      case 'collar':
        box(torso, 0xf5f2e8, 0, 0.18, 0.119, 0.043, 0.022, 0.018);
        break;
      case 'veil': {
        const veil = oval(head, 0xfffbf4, 0, y - 0.067, -0.056, 0.17, 0.226, 0.098);
        veil.material.transparent = true;
        veil.material.opacity = 0.49;
        ring(head, 0xfff8ef, 0, y + 0.091, 0.014, 0.088, 0.011).rotation.x = 1.49;
        break;
      }
      case 'case':
        if (street) {
          const bag = group(j.Pelvis, 0.33, -0.59, -0.19);
          box(bag, 0x382c35, 0, 0, 0, 0.282, 0.499, 0.227);
          for (const s of [-1, 1]) {
            box(bag, 0x969697, s * 0.055, 0.351, 0, 0.013, 0.23, 0.013);
            oval(bag, 0x202124, s * 0.103, -0.266, 0, 0.026, 0.039, 0.039);
          }
        }
        break;
      case 'lobster':
      case 'plant': {
        const held = group(grip, 0, 0.144, 0.047);
        items.set('hold', held);
        if (p === 'lobster') {
          lobster(held);
          held.rotation.z = -0.52;
          held.position.y += 0.065;
        } else {
          held.position.x = -0.097;
          held.position.y -= 0.048;
          held.rotation.z = 0.27;
          part(held, new CylinderGeometry(0.095, 0.073, 0.154, 16), 0x984d31, 0, 0, 0);
          for (let i = 0; i < 12; i++) {
            const leaf = oval(
              held,
              i % 2 ? 0x43632b : 0x688643,
              0.067 * sinAngle(i),
              0.232 + 0.08 * Math.cos(i),
              0.071 * sinAngle(i + 4),
              0.03,
              0.178,
              0.014
            );
            leaf.rotation.z = -0.7 * sinAngle(i);
          }
        }
        break;
      }
      case 'liner': {
        const liner = group(grip, 0, 0, 0);
        box(liner, 0x241c23, 0, 0, 0.44, 0.006, 0.006, 1.12);
        box(liner, 0xe8af55, 0, 0, 0.82, 0.0065, 0.0065, 0.11);
        items.set('liner', liner);
        break;
      }
    }
  }
  const tear = oval(head, 0xd1dbea, -0.033, y - 0.025, z + 0.022, 0.002, 0.004, 0.002);
  tear.material.transparent = true;
  tear.material.opacity = 0.51;
  tear.material.roughness = 0.14;
  tear.visible = false;
  return { glints, grip, items, tear, handle, costume: details(rig, look, street) };
}
function sinAngle(i: number) {
  return Math.sin(i * 2.4);
}
