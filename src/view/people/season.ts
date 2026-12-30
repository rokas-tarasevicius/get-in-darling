import type { Group } from 'three';
import type { Rig } from './rig';
import { cast, type Look } from './cast';
import { box, group, oval, ring, sew, tube } from './pieces';
import { baby } from './spring';

function santa(rig: Rig, loose: boolean) {
  const head = group(rig.joint.Head, 0, rig.joint.LEye.position.y, 0);
  const coat = group(rig.joint.Spine2, 0, 0.154, 0);
  const red = loose ? 0xbe2728 : 0x941a22,
    cream = loose ? 0xe8dcc5 : 0xf4eee4;
  oval(coat, red, 0, -0.248, 0, loose ? 0.297 : 0.266, 0.343, 0.202);
  for (const s of [-1, 1]) oval(coat, red, s * 0.211, -0.172, 0, 0.086, 0.229, 0.115).rotation.z = 0.145 * s;
  box(coat, cream, 0, -0.248, 0.202, 0.056, 0.397, 0.017);
  for (let i = 0; i < 15; i++) {
    const a = i * 0.22 - 1.54;
    oval(coat, cream, 0.203 * Math.sin(a), -0.063 * Math.cos(a), 0.159 * Math.cos(a), 0.047, 0.049, 0.042);
  }
  if (!loose) {
    oval(head, red, 0, -0.006, -0.046, 0.151, 0.178, 0.137);
    for (const s of [-1, 1]) oval(head, red, s * 0.106, -0.04, 0.016, 0.047, 0.147, 0.094).rotation.z = s * 0.13;
  }
  const belt = tube(coat, 0x28232a, 0, -0.358, 0, loose ? 0.294 : 0.267, loose ? 0.277 : 0.241, 0.077);
  belt.scale.z = loose ? 0.72 : 0.8;
  box(coat, 0xd1a052, 0, -0.358, 0.215, 0.127, 0.081, 0.01);
  box(coat, 0x3a2f29, 0, -0.358, 0.222, 0.091, 0.047, 0.008);
  oval(head, red, 0, 0.081, 0.006, 0.116, 0.092, 0.134);
  oval(head, red, loose ? -0.067 : 0.064, 0.134, 0.01, 0.063, 0.113, 0.069).rotation.z = loose ? 1.13 : -1;
  oval(head, cream, loose ? -0.144 : 0.145, 0.12, 0.045, 0.044, 0.046, 0.044);
  for (let i = 0; i < 26; i++) {
    const a = i * 0.242;
    oval(
      head,
      cream,
      0.105 * Math.sin(a),
      0.049 + 0.013 * Math.sin(a + 0.2),
      0.009 + 0.116 * Math.cos(a),
      0.025,
      0.023,
      0.025
    );
  }
  for (let i = 0; i < 63; i++) {
    const a = i * 2.4,
      d = (i % 5) * 0.018;
    oval(
      head,
      cream,
      (0.079 - d * 0.72) * Math.sin(a),
      -0.066 - d + 0.029 * Math.abs(Math.sin(a)) - (loose ? 0.018 : 0),
      0.069 + 0.045 * Math.cos(a) + d * 0.47,
      0.022,
      0.029,
      0.021
    );
  }
  for (const s of [-1, 1]) oval(head, cream, s * 0.03, -0.058, 0.126, 0.039, 0.012, 0.013).rotation.z = -0.38 * s;
  sew(coat, 0.21);
  sew(head, 0.25);
  const pieces = [head, coat];
  for (const side of ['L', 'R']) {
    const sleeve = group(rig.joint[side + 'Forearm'], 0, 0, 0);
    const s = side === 'L' ? 1 : -1;
    oval(sleeve, red, s * 0.105, 0, 0, 0.159, 0.079, 0.083);
    oval(sleeve, cream, s * 0.215, 0, 0, 0.049, 0.088, 0.089);
    const direction = rig.joint[side + 'Hand'].position;
    const upper = group(rig.joint[side + 'UpperArm'], 0, 0, 0);
    const elbow = rig.joint[side + 'Forearm'].position;
    oval(upper, red, s * 0.137, 0, 0, 0.213, 0.089, 0.087);
    upper.quaternion.setFromUnitVectors(elbow.clone().set(s, 0, 0), elbow.clone().normalize());
    pieces.push(upper);
    sleeve.quaternion.setFromUnitVectors(direction.clone().set(s, 0, 0), direction.clone().normalize());
    sew(sleeve, 0.18);
    pieces.push(sleeve);
  }
  return pieces;
}
export function ears(parent: Group, amount = 1) {
  const ears = group(parent, 0, 0.089, 0.002);
  for (let i = 0; i < amount; i++)
    for (const side of [-1, 1]) {
      const ear = group(ears, side * (0.039 + i * 0.039), 0, 0);
      ear.rotation.z = -side * (0.22 + 0.38 * i);
      oval(ear, 0xdd428d, 0, 0.085, 0, 0.039, 0.109, 0.019);
      const bulb = oval(ear, 0xff97c4, 0, 0.082, 0.009, 0.027, 0.087, 0.016);
      bulb.name = 'bulb';
      bulb.material.emissive.set(0xff2585);
    }
  ring(ears, 0xc92c78, 0, -0.024, 0, 0.102, 0.01).rotation.x = 1.57;
  return ears;
}
export function wearingEars(
  month: number,
  minutes: number,
  props?: readonly import('../../contracts/story').CabProp[]
) {
  return props ? props.includes('rabbit-ears') : month === 12 && (minutes >= 1408 || minutes < 120);
}

export function seasonal(rig: Rig, look: Look) {
  const { Head, Spine2, Pelvis } = rig.joint;
  const isSanta = look === cast.julian || look === cast.dougie;
  const suit = isSanta ? santa(rig, look === cast.dougie) : [];
  const child = look === cast.rumana ? baby(Spine2) : null;
  const band =
    look === cast.laurie || look.props?.includes('rabbit')
      ? ears(group(Head, 0, rig.joint.LEye.position.y, 0), look === cast.ears ? 2 : 1)
      : null;
  const blanket = look === cast.josh ? group(Pelvis, 0, -0.143, 0) : null;
  if (blanket) {
    tube(blanket, 0x807d7c, 0, 0, 0, 0.204, 0.287, 0.439).scale.z = 0.73;
    for (let i = 0; i < 6; i++)
      tube(blanket, 0x4a494e, 0, -0.182 + i * 0.007, 0, 0.286 - i * 0.001, 0.287 - i * 0.001, 0.003).scale.z = 0.73;
    sew(blanket, 0.23);
  }
  const court = look === cast.prewitt ? group(Spine2, 0, 0.096, 0.129) : null;
  if (court) {
    for (const s of [-1, 1]) box(court, 0x16151b, s * 0.093, -0.088, 0, 0.134, 0.297, 0.034).rotation.z = -s * 0.28;
    box(court, 0xf1eadf, 0, 0.016, 0.019, 0.078, 0.134, 0.011);
    box(court, 0x261e27, 0, 0.015, 0.029, 0.03, 0.118, 0.011);
    sew(court);
  }
  return (month: number, minutes: number, time: number, props?: readonly import('../../contracts/story').CabProp[]) => {
    for (const g of suit) g.visible = month === 12;
    if (child) child.visible = month >= 5;
    if (court) court.visible = month === 12;
    if (band) {
      band.visible = look === cast.ears || wearingEars(month, minutes, props);
      if (band.visible)
        band.traverse((o) => {
          if (o.name === 'bulb' && 'material' in o)
            (
              o as import('three').Mesh<import('three').BufferGeometry, import('three').MeshStandardMaterial>
            ).material.emissiveIntensity = 0.52 + 0.5 * Math.sin(time * 4.7);
        });
    }
  };
}

/** The hospital supplies the position and heading. Keep the bottom sash still
 * as Erin moves, with ten centimetres of air above the sill. */
export function sash(root: Group) {
  const frame = group(root, 0, 1.11, 0.176);
  // The bottom sash is the only open pane in an existing bay.
  box(frame, 0x313a44, 0, 0, -0.347, 0.843, 0.794, 0.04);
  box(frame, 0xf6e2b8, 0, 0.274, -0.306, 0.68, 0.036, 0.012);
  for (const side of [-1, 1]) {
    box(frame, 0xc2cabc, 0.414 * side, 0, 0, 0.046, 0.793, 0.057);
    box(frame, 0x55726f, 0.352 * side, 0, -0.237, 0.093, 0.773, 0.044);
    for (let i = 0; i < 5; i++) box(frame, 0x7c9c96, (0.28 + i * 0.024) * side, 0, -0.211, 0.014, 0.763, 0.021);
  }
  box(frame, 0xd2d7ce, 0, -0.381, 0, 0.882, 0.051, 0.148);
  box(frame, 0xc2cabc, 0, 0.37, 0, 0.869, 0.058, 0.075);
  box(frame, 0xc2cabc, 0, -0.231, 0, 0.809, 0.047, 0.046);
  box(frame, 0x4c5152, 0, -0.23, 0.033, 0.105, 0.012, 0.026);
  box(frame, 0x727473, 0, -0.422, -0.13, 0.86, 0.083, 0.341);
  const pane = box(frame, 0xadcee2, 0, 0.07, 0, 0.779, 0.54, 0.006);
  pane.material.transparent = true;
  pane.material.opacity = 0.061;
  sew(frame, 0.06);
}
