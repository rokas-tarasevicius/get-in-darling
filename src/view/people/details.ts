import { Group, type Object3D } from 'three';
import { outfits } from './outfits';
import { seasonal } from './season';
import { cast, type Look } from './cast';
import type { Rig } from './rig';
import { box, group, oval, ring, sew, sign, tube, discard } from './pieces';
import { budgie, flowers, frontDoor } from './winter';

const gold = 0xd9ae62;
export function scarfChoice(month: number, flag?: string) {
  return month >= 6 && ['heart', 'rainbow', 'grey', 'corgi'].includes(flag ?? '') ? flag! : 'yellow';
}
function scarf(torso: Object3D, key: string, street: boolean) {
  const g = group(torso, 0, 0.203, 0.032);
  const colours =
    key === 'rainbow'
      ? [0xc53442, 0xe68427, 0xf4d640, 0x299966, 0x2d73c9, 0x773777]
      : [key === 'grey' ? 0xa4a4a3 : key === 'yellow' ? 0xedb938 : key === 'heart' ? 0xc43339 : 0x3469a8];
  for (let i = 0; i < 6; i++) {
    const band = ring(g, colours[i % colours.length], 0, 0.04 - i * 0.016, 0, 0.105 + 0.003 * i, 0.015);
    band.rotation.x = 1.79 + 0.015 * Math.cos(i);
    band.rotation.y = 0.081;
    band.scale.y = 1.1;
  }
  const end = group(g, -0.063, -0.145, 0.134);
  end.rotation.z = -0.17;
  for (let i = 0; i < 6; i++) box(end, colours[i % colours.length], -0.05 + i * 0.02, 0, 0, 0.021, 0.255, 0.024);
  for (let i = 0; i < 11; i++)
    tube(end, colours[i % colours.length], -0.05 + 0.01 * i, -0.143, 0, 0.002, 0.003, 0.039, 5);
  if (key === 'heart' || key === 'corgi')
    sign(
      g,
      0,
      -0.036,
      0.162,
      0.156,
      0.071,
      (c) => {
        if (key === 'heart') {
          c.fillStyle = '#fff5e1';
          c.fillRect(0, 0, 256, 128);
          c.fillStyle = '#18191e';
          c.textAlign = 'center';
          c.font = '900 56px sans-serif';
          c.fillText('I', 81, 55);
          c.fillText('LONDON', 128, 114, 240);
          c.fillStyle = '#d12335';
          c.font = 'bold 68px sans-serif';
          c.fillText('♥', 150, 56);
        } else {
          const polygon = (fill: string, ...a: number[]) => {
            c.fillStyle = fill;
            c.beginPath();
            for (let i = 0; i < a.length; i += 2) c.lineTo(a[i], a[i + 1]);
            c.fill();
          };
          polygon('#e79e47', 47, 20, 95, 42, 167, 42, 210, 20, 189, 97, 128, 126, 65, 97);
          polygon('#ffeace', 125, 48, 167, 103, 128, 126, 87, 103);
          polygon('#f9cf35', 97, 44, 85, 3, 113, 23, 128, 0, 147, 23, 176, 3, 162, 44);
          for (const [x, y] of [
            [93, 70],
            [162, 70],
            [128, 95],
          ]) {
            c.fillStyle = '#281e16';
            c.beginPath();
            c.arc(x, y, 9, 0, Math.PI * 2);
            c.fill();
          }
        }
      },
      street
    );
  sew(g, 0.24);
  return g;
}
export function details(rig: Rig, look: Look, street: boolean) {
  const j = rig.joint,
    male = rig.height > 1.8;
  const head = group(j.Head, 0, j.LEye.position.y, 0),
    chest = group(j.Spine2, 0, male ? 0.18 : 0.137, 0);
  const carrier =
    street &&
    look.props?.some((p) =>
      [
        'pole',
        'flowers',
        'briefcase',
        'book',
        'handbag',
        'clipboard',
        'papers',
        'map',
        'carrier',
        'keys',
        'envelope',
        'bucket',
      ].includes(p)
    )
      ? group(j.LFinger21, 0, 0, 0)
      : undefined;
  const side = group(
    street ? (carrier ?? j.LFinger21) : j.Spine2,
    street ? 0 : 0.2,
    street ? -0.14 : -0.034,
    street ? 0 : 0.2
  );
  let wool: Group | undefined, door: ReturnType<typeof frontDoor> | undefined;
  const season = seasonal(rig, look);
  let bump: Group | undefined;
  outfits(look, head, chest, side, j.Pelvis, street);
  const colour = look.clothes ?? 0x38373a;
  if (look === cast.tobe) {
    for (let i = 0; i < 61; i++) {
      const a = i * 2.39996,
        r = Math.sqrt(i / 61);
      oval(
        head,
        i % 3 ? 0x251c1b : 0x362524,
        0.079 * r * Math.sin(a),
        0.113 - 0.049 * r * r,
        0.094 * r * Math.cos(a),
        0.014,
        0.021 + 0.006 * Math.sin(i * 4),
        0.014
      ).rotation.z = -0.41 * Math.sin(a);
    }
  }
  if (look.style === 'twists')
    for (let i = 0; i < 26; i++) {
      const a = 0.94 + i * 0.175;
      tube(
        head,
        i % 3 ? 0x251916 : 0x412820,
        0.085 * Math.sin(a),
        look.age < 18 ? 0.058 : -0.048,
        0.101 * Math.cos(a),
        0.012,
        0.007,
        look.age < 18 ? 0.046 : 0.26 + 0.05 * Math.sin(i),
        6
      ).rotation.z = 0.13 * Math.sin(a);
    }
  for (const p of look.props ?? []) {
    switch (p) {
      case 'felt': {
        const hat = group(head, 0, 0.063, 0.006);
        hat.rotation.z = -0.053;
        hat.rotation.x = 0.06;
        oval(hat, 0x333236, 0, 0, 0, 0.153, 0.009, 0.17);
        tube(hat, 0x49474b, 0, 0.038, 0, 0.084, 0.101, 0.082, 32).scale.z = 1.16;
        tube(hat, 0x18191c, 0, 0.015, 0, 0.102, 0.105, 0.023, 32).scale.z = 1.14;
        oval(hat, 0x313136, 0, 0.079, 0, 0.062, 0.004, 0.085);
        box(hat, 0x222027, 0.091, 0.015, 0.055, 0.02, 0.024, 0.053).rotation.y = 0.4;
        break;
      }
      case 'stopwatch':
        for (const s of [-1, 1])
          box(chest, 0x79403b, s * 0.065, -0.043, 0.119, 0.037, 0.183, 0.019).rotation.z = -s * 0.28;
        ring(chest, 0x19181b, 0.068, -0.199, 0.162, 0.052, 0.004).scale.y = 1.59;
        oval(chest, 0xd1cec6, 0.098, -0.214, 0.172, 0.028, 0.028, 0.008);
        break;
      case 'tape':
        for (const s of [-1, 1]) {
          const t = group(chest, s * 0.103, -0.143, 0.133);
          t.rotation.z = s * 0.095;
          box(t, 0xefd98c, 0, 0, 0, 0.019, 0.363, 0.009);
          for (let i = 0; i < 35; i++)
            box(t, 0x322529, -0.004, 0.168 - i * 0.01, 0.005, i % 5 ? 0.007 : 0.015, 0.0018, 0.002);
        }
        break;
      case 'wool':
        for (let i = 0; i < 58; i++) {
          const a = i * 2.4,
            h = (i % 5) * 0.009;
          oval(
            head,
            i % 3 ? 0xcac1b5 : 0x9f9893,
            (0.074 - h * 0.64) * Math.sin(a),
            0.066 + h,
            (0.081 - h * 0.66) * Math.cos(a),
            0.019,
            0.013,
            0.023
          );
        }
        wool = scarf(j.Spine2, 'yellow', street);
        break;
      case 'badge':
        for (const s of [-1, 1])
          box(chest, 0x53311e, s * 0.055, -0.081, 0.143, 0.017, 0.273, 0.012).rotation.z = -s * 0.4;
        oval(chest, gold, 0, -0.227, 0.17, 0.051, 0.06, 0.013);
        oval(chest, 0x1c6a4e, 0, -0.227, 0.18, 0.046, 0.053, 0.009);
        box(chest, 0xeadab3, 0, -0.217, 0.19, 0.052, 0.012, 0.003);
        break;
      case 'strap':
        box(chest, 0x4a2e24, -0.104, -0.155, 0.102, 0.036, 0.34, 0.025).rotation.set(-0.28, 0, 0.24);
        break;
      case 'pack':
      case 'handbag':
      case 'papers': {
        const bag = p === 'pack' ? chest : side;
        const x = p === 'pack' ? 0 : 0.037,
          y = p === 'pack' ? -0.275 : 0,
          z = p === 'pack' ? 0.189 : 0;
        box(bag, p === 'pack' ? 0x293645 : p === 'papers' ? 0xf4ede2 : 0x66342a, x, y, z, 0.275, 0.28, 0.107);
        ring(bag, 0x443633, x, y + 0.14, z, 0.072, 0.007);
        if (p === 'papers')
          for (let i = 0; i < 4; i++)
            box(bag, 0xf9f7f0, x, y + 0.123, z + i * 0.005, 0.196, 0.167, 0.004).rotation.z = 0.12 * i;
        if (p === 'pack')
          for (const s of [-1, 1])
            box(chest, 0x1b2e4b, s * 0.13, -0.1, 0.081, 0.038, 0.24, 0.029).rotation.set(-0.65, 0, -s * 0.125);
        break;
      }
      case 'budgie':
        if (street) budgie(j.LFinger21).position.y = -0.22;
        break;
      case 'door':
        if (street) {
          door = frontDoor(j.Pelvis, true);
          door.door.position.set(0, 0.08, 0.31);
        }
        break;
      case 'helmet': {
        const h = group(j.Pelvis, 0.27, street ? 0.031 : 0.199, 0.168);
        oval(h, 0xe9e4d7, 0, 0, 0, 0.139, 0.163, 0.179);
        oval(h, 0x263445, 0, 0.015, 0.083, 0.137, 0.076, 0.113);
        ring(h, 0x323039, 0, -0.11, 0, 0.11, 0.015).rotation.x = 1.57;
        sew(h);
        break;
      }
      case 'flowers':
        flowers(side).rotation.z = -0.29;
        break;
      case 'map':
      case 'clipboard':
      case 'envelope': {
        const board = group(side, -0.053, -0.06, 0.019);
        board.rotation.z = -0.24;
        board.rotation.x = -0.18;
        box(board, p === 'envelope' ? 0xe4cba1 : 0x826443, 0, 0, 0, 0.229, p === 'envelope' ? 0.15 : 0.303, 0.012);
        if (p !== 'envelope') {
          box(board, 0xefe9cd, 0, 0, 0.008, 0.217, 0.294, 0.006);
          box(board, 0x809198, 0, 0.14, 0.015, 0.1, 0.041, 0.008);
          for (let i = 0; i < 11; i++)
            box(board, 0x8897a0, 0, 0.098 - i * 0.019, 0.013, 0.167, 0.003, 0.002).rotation.z =
              p === 'map' ? 0.45 * Math.sin(i) : 0;
          if (p === 'map') box(board, 0xc34d39, 0, 0, 0.014, 0.006, 0.228, 0.003).rotation.z = 0.55;
        } else
          for (const s of [-1, 1])
            box(board, 0x997652, s * 0.055, 0.036, 0.007, 0.13, 0.003, 0.002).rotation.z = s * 0.54;
        break;
      }
      case 'keys':
        ring(side, gold, 0, 0, 0, 0.037, 0.005);
        for (let i = 0; i < 6; i++)
          box(side, 0xb3a68e, 0.03 * Math.cos(i), -0.069, 0, 0.009, 0.08, 0.004).rotation.z = 0.5 * Math.cos(i);
        break;
      case 'pen':
      case 'clip':
        box(head, p === 'pen' ? 0x2d59ce : 0x4e9d80, 0.083, 0.014, 0.046, 0.009, 0.011, 0.134).rotation.x = -0.35;
        break;
      case 'brooch':
        for (let i = 0; i < 6; i++)
          oval(
            chest,
            i % 2 ? 0x357ea1 : gold,
            0.103 + 0.021 * Math.sin(i),
            -0.052 + 0.021 * Math.cos(i),
            0.142,
            0.009,
            0.01,
            0.006
          );
        break;
      case 'shades':
        for (const s of [-1, 1]) {
          oval(head, 0x201c23, s * 0.034, 0, 0.114, 0.036, 0.026, 0.009);
          box(head, 0x332527, s * 0.07, 0, 0.058, 0.005, 0.007, 0.118);
        }
        box(head, gold, 0, 0.004, 0.12, 0.021, 0.004, 0.006);
        break;
      case 'tieband': {
        const band = ring(head, 0x812237, 0, 0.047, 0.009, 0.096, 0.014);
        band.rotation.x = 1.61;
        band.scale.y = 1.16;
        box(head, 0x8e2546, 0.107, -0.014, 0.039, 0.033, 0.156, 0.011).rotation.z = 0.21;
        break;
      }
      case 'scrub':
      case 'rainhood': {
        const clear = p === 'rainhood',
          hat = oval(head, clear ? 0xc9deee : 0x488eb3, 0, 0.068, -0.005, 0.115, 0.076, 0.141);
        if (clear) {
          hat.material.transparent = true;
          hat.material.opacity = 0.38;
        }
        const band = ring(head, clear ? 0xbfc7c7 : 0x74b7ce, 0, 0.049, 0.007, 0.101, 0.007);
        band.rotation.x = 1.59;
        band.scale.y = 1.22;
        if (!clear)
          for (let i = 0; i < 3; i++)
            box(chest, [0xd77b68, 0xe2f3ff, 0xa2bcd5][i], -0.096 - 0.014 * i, -0.07, 0.128, 0.008, 0.107, 0.007);
        break;
      }
      case 'hood':
      case 'hijab': {
        const c = look === cast['mrs-miah'] ? 0xe2dacf : p === 'hood' ? 0x272630 : 0x171921;
        oval(head, c, 0, 0.025, -0.035, 0.112, 0.128, 0.126);
        const rim = ring(head, c, 0, -0.013, 0.062, 0.092, 0.016);
        rim.scale.y = 1.22;
        rim.rotation.x = 0.27;
        for (const s of [-1, 1]) oval(head, c, s * 0.082, -0.071, 0.009, 0.039, 0.14, 0.086).rotation.z = s * 0.19;
        for (let i = 0; i < 6; i++) {
          const wrap = ring(chest, c, 0, 0.078 - i * 0.019, 0.013, 0.1 + i * 0.008, 0.019);
          wrap.rotation.x = 1.89;
          wrap.rotation.y = -0.21 + i * 0.059;
          wrap.scale.y = 1.09;
        }
        if (p === 'hijab') {
          oval(head, gold, 0.014, -0.04, 0.122, 0.003, 0.003, 0.004);
          box(head, 0xc2b9a2, -0.074, -0.061, 0.096, 0.019, 0.003, 0.004).rotation.z = 0.49;
        }
        break;
      }
      case 'bump':
        bump = group(j.Spine2, 0, -0.17, 0.128);
        oval(bump, colour, 0, 0.022, 0, 0.193, 0.244, 0.158);
        for (let i = 0; i < 3; i++)
          ring(bump, 0x62636b, 0, -0.143 - i * 0.009, 0, 0.147 - i * 0.007, 0.008).rotation.x = 1.77;
        sew(bump, 0.15);
        break;
    }
  }
  for (const g of [head, chest, side]) sew(g, 0.105);
  let previous = 'yellow';
  return {
    carrier,
    update(
      month: number,
      flag?: string,
      minutes = 0,
      time = 0,
      props?: readonly import('../../contracts/story').CabProp[]
    ) {
      season(month, minutes, time, props);
      if (bump) bump.visible = look === cast.rumana ? !(month >= 5) : look === cast.bex ? month === 11 : true;
      if (wool) {
        const chosen = scarfChoice(month, flag);
        if (chosen !== previous) {
          discard(wool);
          wool = scarf(j.Spine2, chosen, street);
          previous = chosen;
        }
      }
    },
  };
}
