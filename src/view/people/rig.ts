import { Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import type { PedAnim } from '../../contracts/sim';

const { sin, cos, max, PI } = Math;
const dir = new Vector3(),
  bent = new Vector3(),
  pole = new Vector3(),
  rest = new Vector3();
const rotation = new Quaternion(),
  straight = new Quaternion(),
  palm = new Quaternion(),
  turn = new Matrix4(),
  third = new Vector3();
/** Fingers mostly stay as they are from one body to the next, and every turn costs three.js six sines: only what changes is turned. */
const curl = (o: Object3D, z: number): void => {
  if (o.rotation.z !== z) o.rotation.z = z;
};
const level = (o: Object3D): void => {
  const q = o.quaternion;
  if (q.w !== 1 || q.x !== 0 || q.y !== 0 || q.z !== 0) q.identity();
};
/** Between these one goes over into the other. Getting in, falling and leaping have a time of their own. */
const SOFT = new Set<PedAnim>(['idle', 'walk', 'run', 'talk', 'phone', 'wait', 'smoke', 'umbrella', 'photo', 'hail']);
const kept = [new Quaternion(), new Quaternion(), new Quaternion()];
export type Gesture = 'liner' | 'smoke' | 'phone' | 'hold' | 'umbrella' | 'hail' | 'talk' | 'lap' | 'relax' | 'photo' | 'pocket';

/** All baked joints have parallel rest axes. +Z faces the driver in cabin space. */
export class Rig {
  readonly joint: Record<string, Object3D> = {};
  readonly hip: number;
  readonly height: number;
  /** How somebody stands, from 0 to 1: which leg carries them, and whether their hands are in their pockets. In the middle they stand to attention. */
  manner = 0.5;
  /** What they were doing before, and how long ago they stopped, from 0 to 1. */
  was?: PedAnim;
  since = 1;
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

  /** Turns a hand so that its fingers point one way and its palm faces another, both as seen from the shoulders. After `reach`. */
  private present(side: 'L' | 'R', fx: number, fy: number, fz: number, px: number, py: number, pz: number) {
    const sign = side === 'L' ? 1 : -1;
    const basis = (to: Quaternion, a: Vector3, b: Vector3) => {
      a.normalize();
      b.addScaledVector(a, -b.dot(a)).normalize();
      return to.setFromRotationMatrix(turn.makeBasis(a, b, third.crossVectors(a, b)));
    };
    basis(straight, rest.copy(this.joint[side + 'Finger2'].position), dir.set(-sign * 0.7, -0.7, 0));
    basis(palm, rest.set(-sign * fx, fy, fz), dir.set(-sign * px, py, pz));
    const { quaternion } = this.joint[side + 'Hand'];
    quaternion.copy(this.joint[side + 'UpperArm'].quaternion).multiply(this.joint[side + 'Forearm'].quaternion).invert().multiply(palm).multiply(straight.invert());
    straight.identity();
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
        this.reach(side, 0.119 - Math.abs(dx), -0.2, 0.3 + wave * 0.15, false);
        this.present(side, 0.5, 0.72, 0.3, -0.1, 0.5, -0.86);
        break;
      case 'photo':
        this.reach(side, 0.088 - Math.abs(dx), 0.15 + wave * 0.1, 0.33, false);
        this.present(side, 0.12, 0.72, 0.6, 1, 0, 0.1);
        break;
      case 'pocket':
        this.reach(side, (small ? 0.172 : 0.19) - Math.abs(dx), small ? -0.385 : -0.43, 0.03, false);
        this.present(side, 0.42, -0.9, 0.06, 0.85, 0.3, -0.1);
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
        arm.rotation.set(swing, -sign * 0.025, -sign * 0.7, 'XYZ');
        fore.rotation.set(run ? -1.1 : -0.07 - 0.24 * max(0, -swing), 0, -sign * 0.09);
        hand.rotation.set(0.12, 0, sign * 0.018);
    }
    // Relaxed knuckles at rest, a closed grip around handheld props.
    const grip = action === 'phone' || action === 'hold' || action === 'smoke' || action === 'liner' || action === 'umbrella' || action === 'photo', loose = action === 'relax' || action === 'talk' || action === 'pocket';
    for (let i = 1; i <= 4; i++) {
      const finger = side + 'Finger' + i;
      curl(j[finger], -sign * (grip ? 0.62 + i * 0.034 : loose ? 0.17 + 0.055 * i : 0.025 * i + lift * i * 0.045));
      curl(j[finger + '1'], -sign * (grip ? 0.97 - i * 0.034 : loose ? 0.36 + 0.05 * i : 0.12 + lift * 0.065 * i));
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
    // The first step is a small one, and so is the last.
    const blend = this.was ? this.since * this.since * (3 - 2 * this.since) : 1, walked = this.was === 'walk' || this.was === 'run';
    const pace = walking ? (walked ? 1 : blend) : walked && SOFT.has(anim) ? 1 - blend : 0;
    const stride = pace ? sin(phase) * (run ? 0.84 : 0.49) * pace : 0;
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
    // Nobody stands on both legs alike: the weight is on one, and the knee of the other gives.
    const stands = !walking && !seated && !dance && !fall && !drunk, rests = stands ? (walked ? blend : 1) : walking && !walked && SOFT.has(this.was!) ? 1 - blend : 0, lazy = (this.manner - 0.5) * 2 * rests, shift = 0.042 * lazy;
    j.Pelvis.position.x = shift;
    if (lazy) {
      j.Pelvis.rotation.z -= 0.055 * lazy;
      j.Spine.rotation.z += 0.075 * lazy;
      j.Pelvis.rotation.y += 0.1 * lazy;
      j.Pelvis.position.y -= 0.006 * Math.abs(lazy);
    }
    for (const side of ['L', 'R'] as const) {
      const sign = side === 'L' ? 1 : -1;
      // Plant through the support half of the stride, flex on the forward swing.
      const lift = max(0, sign * cos(phase)) * (walking || pace ? pace : 1);
      // Nobody runs on stiff legs: the knee gives in front, behind and under the weight.
      const knee = walking ? (run ? 0.32 + lift * 1.2 : lift * 0.73 + (0.04 + 0.34 * max(0, -sign * lazy)) * rests) : pace ? lift * 0.73 + (0.04 + 0.34 * max(0, -sign * lazy)) * rests : dance ? 0.48 * (1 + sin(8 * t)) : 0.04 + 0.34 * max(0, -sign * lazy);
      j[side + 'Thigh'].rotation.set(
        (walking && run ? -sign * stride * 0.62 - 0.1 - lift * 0.4 : -sign * stride * 0.85 - knee * 0.48) - 1.52 * seated - 0.47 * fall,
        sign * 0.09 * rests + 0.16 * sign * max(0, -sign * lazy),
        sign * 0.085 * seated + 0.055 * lazy - shift / 0.86 + sign * (0.03 * rests + 0.04 * Math.abs(lazy))
      );
      j[side + 'Calf'].rotation.x = knee + 1.44 * seated + 0.7 * fall;
      j[side + 'Foot'].rotation.x = sign * stride * 0.55 - 0.32 * knee;
    }
    if (anim === 'photo') j.Head.rotation.x -= 0.09;
    const upright = !seated && !dance && !fall && !drunk;
    const gestures = (a: PedAnim, side: 'L' | 'R'): Gesture => {
      if (a === 'photo') return 'photo';
      const loose = upright && (a === 'idle' || a === 'wait' || a === 'talk' || a === 'phone' || a === 'smoke'), both = loose && (a === 'idle' || a === 'wait') && (this.manner < 0.24 || this.manner > 0.86);
      if (side === 'L') return a === 'dance' ? 'hail' : seated ? 'lap' : both || (loose && this.manner > 0.7) ? 'pocket' : 'relax';
      if (a === 'hail' || a === 'phone' || a === 'smoke' || a === 'umbrella') return a;
      return a === 'talk' || a === 'dance' ? 'talk' : seated ? 'lap' : both ? 'pocket' : 'relax';
    };
    const soft = blend < 1 && !gesture && SOFT.has(anim) && SOFT.has(this.was!);
    for (const side of ['R', 'L'] as const) {
      const swings = side === 'R' ? -swing : swing, to = side === 'R' ? (gesture ?? gestures(anim, 'R')) : gestures(anim, 'L'), up = side === 'R' ? accent : 0, held = side === 'L' ? brace : 0;
      const before = soft ? gestures(this.was!, side) : to;
      if (before === to) {
        this.arm(side, to, t, swings, run, up, held);
        continue;
      }
      // Hands go to a pocket or to the ear, and do not turn up there.
      this.arm(side, before, t, swings, run, up, held);
      const bones = [j[side + 'UpperArm'], j[side + 'Forearm'], j[side + 'Hand']];
      bones.forEach((o, i) => kept[i].copy(o.quaternion));
      this.arm(side, to, t, swings, run, up, held);
      bones.forEach((o, i) => o.quaternion.copy(kept[i].slerp(o.quaternion, blend)));
    }
  }
}
