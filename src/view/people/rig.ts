import { Object3D, Quaternion, Vector3 } from 'three';
import type { PedAnim } from '../../contracts/sim';

const { sin, cos, max, PI } = Math;
const dir = new Vector3(),
  bent = new Vector3(),
  pole = new Vector3(),
  rest = new Vector3();
const rotation = new Quaternion(),
  straight = new Quaternion();
/** Fingers mostly stay as they are from one body to the next, and every turn costs three.js six sines: only what changes is turned. */
const curl = (o: Object3D, z: number): void => {
  if (o.rotation.z !== z) o.rotation.z = z;
};
const level = (o: Object3D): void => {
  const q = o.quaternion;
  if (q.w !== 1 || q.x !== 0 || q.y !== 0 || q.z !== 0) q.identity();
};
export type Gesture = 'liner' | 'smoke' | 'phone' | 'hold' | 'umbrella' | 'hail' | 'talk' | 'lap' | 'relax';

/** All baked joints have parallel rest axes. +Z faces the driver in cabin space. */
export class Rig {
  readonly joint: Record<string, Object3D> = {};
  readonly hip: number;
  readonly height: number;
  constructor(root: Object3D) {
    root.traverse((o) => {
      if (o.type === 'Bone') this.joint[o.name] = o;
    });
    this.hip = this.joint.Pelvis.position.y;
    this.height = this.hip > 0.91 ? 1.73 : 1.82;
  }

  /** Analytical two-link arm in shoulder space. The elbow pole points out and down. */
  private reach(side: 'L' | 'R', x: number, y: number, z: number, up: boolean) {
    const j = this.joint,
      sign = side === 'L' ? 1 : -1;
    const arm = j[side + 'UpperArm'],
      fore = j[side + 'Forearm'],
      hand = j[side + 'Hand'];
    const a = fore.position.length(),
      b = hand.position.length();
    dir.set(sign * x, y, z);
    const d = Math.min(dir.length(), a + b - 0.001);
    dir.normalize();
    const along = (a * a - b * b + d * d) / (2 * d);
    pole.set(sign * 0.56, -1, -0.68);
    pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    bent
      .copy(dir)
      .multiplyScalar(along)
      .addScaledVector(pole, Math.sqrt(max(0, a * a - along * along)));
    arm.quaternion.setFromUnitVectors(rest.copy(fore.position).normalize(), bent.normalize());
    dir.multiplyScalar(d).addScaledVector(bent, -a).normalize();
    rotation.setFromUnitVectors(rest.copy(hand.position).normalize(), dir);
    fore.quaternion.copy(arm.quaternion).invert().multiply(rotation);
    if (up) {
      hand.quaternion.setFromUnitVectors(
        rest.copy(j[side + 'Finger2'].position).normalize(),
        dir.set(-sign * 0.4, 0.89, -0.21).normalize()
      );
      hand.quaternion.premultiply(rotation.invert());
    } else level(hand);
  }

  /** Reach for a point shared between independently moving rigs. Resolve in
   * the clavicle frame after breathing and cornering have moved the shoulders. */
  touch(side: 'L' | 'R', point: Vector3) {
    const arm = this.joint[side + 'UpperArm'],
      sign = side === 'L' ? 1 : -1;
    const goal = arm.parent!.worldToLocal(rest.copy(point)).sub(arm.position);
    this.reach(side, sign * goal.x, goal.y, goal.z, false);
    // Face the palm across the bench, curling the fingers around the other hand.
    const hand = this.joint[side + 'Hand'];
    const at = hand
      .parent!.worldToLocal(dir.set(0, point.y + 0.043, point.z))
      .sub(hand.position)
      .normalize();
    hand.quaternion.setFromUnitVectors(rest.copy(this.joint[side + 'Finger2'].position).normalize(), at);
    for (let i = 1; i <= 4; i++) {
      this.joint[side + 'Finger' + i].rotation.z = -sign * 0.32;
      this.joint[side + 'Finger' + i + '1'].rotation.z = -sign * 0.48;
    }
  }

  private arm(side: 'L' | 'R', action: Gesture, t: number, swing: number, run: boolean, lift = 0, brace = 0) {
    const j = this.joint,
      sign = side === 'L' ? 1 : -1;
    const arm = j[side + 'UpperArm'],
      fore = j[side + 'Forearm'],
      hand = j[side + 'Hand'];
    const dx = arm.position.x + j[side + 'Clavicle'].position.x;
    const small = this.height < 1.8;
    const wave = 0.045 * sin(t * 5);
    switch (action) {
      case 'liner':
        this.reach(side, 0.148 - Math.abs(dx), small ? 0.116 : 0.133, 0.223 + wave * 0.1, true);
        break;
      case 'smoke':
        this.reach(side, 0.093 - Math.abs(dx), 0.117, 0.216 + wave * 0.25, true);
        break;
      case 'phone':
        this.reach(side, 0.119 - Math.abs(dx), -0.16, 0.355 + wave * 0.15, true);
        break;
      case 'hold':
        this.reach(side, 0.141 - Math.abs(dx), -0.25, 0.335, false);
        break;
      case 'umbrella':
        this.reach(side, 0.165 - Math.abs(dx), -0.19, 0.305, true);
        break;
      case 'hail':
        this.reach(side, 0.2 + wave, 0.44, 0.14 + wave, true);
        break;
      case 'talk':
        this.reach(side, 0.015, -0.29 + wave, 0.292, false);
        break;
      case 'lap':
        this.reach(
          side,
          0.137 - Math.abs(dx) + lift * (0.042 + wave) + 0.127 * brace,
          -0.39 + lift * (0.423 + wave * 0.66) + 0.374 * brace,
          0.285 + 0.052 * lift + 0.135 * brace,
          lift + brace > 0
        );
        if (lift + brace > 0) hand.quaternion.slerp(straight, 1 - Math.min(1, (lift + brace) * 1.36));
        break;
      default:
        arm.rotation.set(swing, -sign * 0.025, -sign * 0.658, 'XYZ');
        fore.rotation.set(run ? -1.1 : -0.07 - 0.24 * max(0, -swing), 0, -sign * 0.09);
        hand.rotation.set(0.12, 0, sign * 0.018);
    }
    // Relaxed knuckles at rest, a closed grip around handheld props.
    const grip = ['phone', 'hold', 'smoke', 'liner', 'umbrella'].includes(action);
    for (let i = 1; i <= 4; i++) {
      const finger = side + 'Finger' + i;
      curl(j[finger], -sign * (grip ? 0.62 + i * 0.034 : 0.025 * i + lift * i * 0.045));
      curl(j[finger + '1'], -sign * (grip ? 0.97 - i * 0.034 : 0.12 + lift * 0.065 * i));
    }
    level(j[side + 'Finger0']);
    level(j[side + 'Finger01']);
    if (action === 'liner') {
      // Bring the pads of thumb and index together in wrist space.
      const thumb = j[side + 'Finger0'],
        tip = j[side + 'Finger01'],
        index = j[side + 'Finger1'];
      index.rotation.z = -sign * 1.21;
      const joint = j[side + 'Finger11'];
      joint.rotation.z = -sign * 1.08;
      dir
        .copy(j[side + 'Finger12'].position)
        .applyQuaternion(joint.quaternion)
        .add(joint.position)
        .applyQuaternion(index.quaternion)
        .add(index.position)
        .sub(thumb.position)
        .normalize();
      thumb.quaternion.setFromUnitVectors(rest.copy(tip.position).normalize(), dir);
      tip.quaternion
        .setFromUnitVectors(rest.copy(j[side + 'Finger02'].position).normalize(), dir)
        .premultiply(rotation.copy(thumb.quaternion).invert());
    }
  }

  pose(anim: PedAnim, t: number, phase: number, transition = 1, gesture?: Gesture, still = false, accent = 0, brace = 0) {
    const j = this.joint,
      run = anim === 'run';
    const walking = !still && (anim === 'walk' || run || anim === 'umbrella' || anim === 'drunk');
    const stride = walking ? sin(phase) * (run ? 0.84 : 0.49) : 0;
    const swing = stride * (run ? 0.89 : 0.73);
    const dance = anim === 'dance',
      drunk = anim === 'drunk',
      fall = anim === 'fall' ? transition : 0;
    const seated = anim === 'sit' ? 1 : anim === 'enter' ? transition : anim === 'exit' ? 1 - transition : 0;
    const bend = sin(PI * seated);
    const sway = (drunk ? 0.115 * sin(2 * t) : dance ? 0.13 * sin(4 * t) : 0.014 * sin(t)) + 0.028 * stride;
    const bounce = walking
      ? (run ? -0.012 : 0.005) - (run ? 0.048 : 0.061) * sin(phase) ** 2
      : dance
        ? -0.056 * (1 + sin(8 * t))
        : 0;
    j.Pelvis.position.y = this.hip - (this.hip - 0.54) * seated - (this.hip - 0.155) * fall + bounce;
    j.Pelvis.rotation.set(0, -stride * 0.19, sway * 0.22 - 1.57 * fall);
    j.Spine.rotation.set((run ? 0.22 : 0) + 0.42 * bend - 0.105 * seated + 0.04 * fall, 0.21 * stride, sway * 0.51);
    j.Spine1.rotation.set(0.017 * sin(t * 2.38), 0.17 * stride, sway * 0.27);
    j.Spine2.rotation.set(0.013 * sin(t * 2.38), dance ? 0.39 * sin(t * 3) : 0, 0);
    j.Neck.rotation.set(anim === 'phone' ? 0.32 : 0.023 * sin(1.7 * t), 0.126 * sin(0.94 * t), -sway * 0.26);
    j.Head.rotation.set(anim === 'phone' ? 0.19 : 0, anim === 'wait' ? 0.46 * sin(0.76 * t) : 0, 0.02 * cos(1.4 * t));
    for (const side of ['L', 'R'] as const) {
      const sign = side === 'L' ? 1 : -1;
      // Plant through the support half of the stride, flex on the forward swing.
      const lift = max(0, sign * cos(phase));
      // Nobody runs on stiff legs: the knee gives in front, behind and under the weight.
      const knee = walking ? (run ? 0.32 + lift * 1.2 : lift * 0.73) : dance ? 0.48 * (1 + sin(8 * t)) : 0.04;
      j[side + 'Thigh'].rotation.set(
        (walking && run ? -sign * stride * 0.62 - 0.1 - lift * 0.4 : -sign * stride * 0.85 - knee * 0.48) - 1.52 * seated - 0.47 * fall,
        0,
        sign * 0.085 * seated
      );
      j[side + 'Calf'].rotation.x = knee + 1.44 * seated + 0.7 * fall;
      j[side + 'Foot'].rotation.x = sign * stride * 0.55 - 0.32 * knee;
    }
    const right =
      gesture ??
      (anim === 'hail'
        ? 'hail'
        : anim === 'phone'
          ? 'phone'
          : anim === 'smoke'
            ? 'smoke'
            : anim === 'umbrella'
              ? 'umbrella'
              : anim === 'talk' || dance
                ? 'talk'
                : seated
                  ? 'lap'
                  : 'relax');
    this.arm('R', right, t, -swing, run, accent);
    this.arm('L', dance ? 'hail' : seated ? 'lap' : 'relax', t, swing, run, 0, brace);
  }
}
