import { Group } from 'three';
import type { Look } from './cast';
import { box, discard, group, oval, ring, sew, tube } from './pieces';

export type Animal = 'raven' | 'dachshund' | 'terrier' | 'lobster';

/** No human geometry for the four animal roles, even at the kerb. */
export function animal(kind: Animal) {
  const root = new Group(),
    body = group(root, 0, 0, 0),
    head = group(root, 0, 0, 0);
  const black = 0x1b1c20,
    brown = 0x884329;
  const feet: Group[] = [];
  if (kind === 'raven') {
    oval(body, 0x202236, 0, 0.192, 0, 0.116, 0.146, 0.214).rotation.x = 0.32;
    for (const s of [-1, 1]) {
      for (let i = 0; i < 7; i++)
        oval(
          body,
          i % 2 ? 0x202737 : 0x11161e,
          s * 0.083,
          0.196 - i * 0.009,
          -0.065 - i * 0.026,
          0.041,
          0.077,
          0.184
        ).rotation.x = 0.28;
      const foot = group(root, s * 0.042, 0.094, 0);
      feet.push(foot);
      tube(foot, black, 0, -0.04, 0, 0.008, 0.008, 0.087, 6);
      if (s === 1) tube(foot, 0x318ac2, 0, -0.041, 0, 0.012, 0.012, 0.021, 8);
      for (let i = -1; i < 2; i++) oval(foot, black, 0.014 * i, -0.08, 0.024, 0.007, 0.008, 0.047).rotation.y = 0.42 * i;
    }
    head.position.set(0, 0.302, 0.104);
    oval(head, 0x151622, 0, 0, 0, 0.085, 0.093, 0.094);
    oval(head, 0x232425, 0, -0.009, 0.111, 0.041, 0.032, 0.092).rotation.x = 0.13;
    for (const s of [-1, 1]) {
      oval(head, 0x878989, s * 0.062, 0.011, 0.06, 0.014, 0.013, 0.01);
      oval(head, black, s * 0.064, 0.011, 0.065, 0.012, 0.011, 0.012);
    }
  } else if (kind === 'lobster') {
    const shell = 0x233240;
    for (let i = 0; i < 7; i++) oval(body, shell, 0, 0.046, 0.129 - i * 0.043, 0.051 - i * 0.003, 0.034, 0.044);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++)
        box(body, shell, s * 0.073, 0.018, 0.126 - i * 0.034, 0.087, 0.006, 0.009).rotation.y = s * (i - 2) * 0.17;
      const claw = group(body, 0.097 * s, 0.045, 0.179);
      claw.scale.setScalar(s < 0 ? 1.3 : 0.92);
      oval(claw, shell, 0, 0, 0, 0.042, 0.029, 0.098);
      oval(claw, shell, -0.039 * s, 0, 0.036, 0.017, 0.022, 0.058);
      ring(claw, 0xe9c333, 0, 0, 0.051, 0.045, 0.006).scale.y = 0.57;
      tube(head, shell, 0.049 * s, 0.082, 0.22, 0.002, 0.003, 0.266, 5).rotation.set(1.3, 0, -s * 0.32);
      oval(head, 0x121314, s * 0.026, 0.079, 0.154, 0.009, 0.009, 0.011);
    }
  } else {
    const short = kind === 'dachshund',
      fur = short ? black : 0x756153;
    oval(body, fur, 0, 0.171, 0, 0.099, 0.101, short ? 0.245 : 0.171);
    if (!short)
      for (let i = 0; i < 9; i++) oval(body, i % 3 ? 0x763a34 : 0xbf9265, 0, 0.195, -0.121 + i * 0.028, 0.114, 0.108, 0.029);
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        const paw = group(root, 0.059 * s, 0.145, t * (short ? 0.15 : 0.108));
        feet.push(paw);
        oval(paw, fur, 0, -0.052, 0, 0.031, 0.084, 0.034);
        oval(paw, brown, 0, -0.117, 0.017, 0.032, 0.026, 0.051);
      }
    oval(body, fur, 0, 0.217, -0.21, 0.017, 0.126, 0.019).rotation.x = -0.52;
    const collar = ring(body, short ? 0x408243 : 0xa73d37, 0, 0.235, 0.173, 0.084, 0.008);
    collar.rotation.x = 2.1;
    head.position.set(0, 0.293, 0.21);
    oval(head, fur, 0, 0, 0, 0.092, 0.09, 0.104);
    oval(head, short ? brown : 0xb2a89b, 0, -0.029, 0.092, 0.056, 0.045, 0.084);
    oval(head, 0x171619, 0, -0.016, 0.165, 0.026, 0.019, 0.023);
    for (const s of [-1, 1]) {
      oval(head, s === 1 && short ? 0x824237 : fur, s * 0.083, -0.036, -0.005, 0.028, 0.098, 0.046).rotation.z = s * 0.27;
      oval(head, brown, s * 0.046, 0.037, 0.077, 0.022, 0.011, 0.011);
      oval(head, 0x171619, s * 0.046, 0.014, 0.083, 0.013, 0.015, 0.012);
      oval(head, 0xf4e5dc, s * 0.044, 0.02, 0.093, 0.004, 0.004, 0.003);
    }
  }
  sew(body, 0.18);
  sew(head, 0.13);
  return {
    root,
    pose(time: number, walking: boolean) {
      head.rotation.y = Math.sin(time * 2.3) * 0.47;
      head.rotation.z = 0.1 * Math.sin(time * 4.1);
      for (const [i, foot] of feet.entries()) foot.rotation.x = walking ? 0.48 * Math.sin(13 * time + i * Math.PI) : 0;
    },
  };
}

export class AnimalActor {
  private animal;
  readonly root = new Group();
  constructor(readonly look: Look) {
    this.animal = animal(look.animal!);
    this.root.add(this.animal.root);
  }
  get eyeHeight() {
    return 1.5;
  }
  street(anim: string, time: number) {
    this.animal.pose(time, anim === 'walk' || anim === 'run');
  }
  seated(time: number) {
    const bird = this.look.animal === 'raven';
    const lobster = this.look.animal === 'lobster';
    this.animal.root.position.set(bird ? 0.114 * Math.sin(time) : 0, bird ? 0.51 : lobster ? 0.708 : 0.477, 0.02);
    this.animal.root.rotation.x = lobster ? 0.62 : 0;
    this.animal.root.rotation.y = bird ? (Math.cos(time) > 0 ? 1.18 : -1.18) : this.look.animal === 'terrier' ? -0.51 : 0.55;
    this.animal.pose(time, bird);
  }
  dispose() {
    discard(this.root);
  }
}
