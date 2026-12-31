import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { Bone, Group, Vector3 } from 'three';
import type { Ped, PedAnim } from '../../contracts/sim';
import { animation, stance } from './index';
import { Rig } from './rig';

const anims: PedAnim[] = [
  'idle',
  'walk',
  'run',
  'hail',
  'phone',
  'talk',
  'drunk',
  'sit',
  'smoke',
  'dance',
  'wait',
  'enter',
  'exit',
  'fall',
  'umbrella',
];
test('a raised arm yields to a fall or boarding', () => {
  const p = { anim: 'idle' } as Ped;
  expect(animation(p)).toBe('idle');
  expect(animation({ ...p, underTen: true, anim: 'smoke', hailing: true })).toBe('idle');
  expect(animation({ ...p, hailing: true })).toBe('hail');
  expect(animation({ ...p, anim: 'enter', hailing: true })).toBe('enter');
  expect(animation({ ...p, anim: 'fall' })).toBe('fall');
});

test('only the door of our own cab leads to a seat', () => {
  for (const anim of ['enter', 'exit'] as const) {
    expect(stance(anim)).toBe('idle');
    expect(stance(anim, 0.4)).toBe('enter');
    expect(stance(anim, -1)).toBe('walk');
  }
  expect(stance('run')).toBe('run');
});

for (const id of ['m3', 'bf1'])
  test('all poses keep ' + id + ' finite, with raised hand and grounded pelvis', () => {
    const glb = readFileSync('public/models/people/' + id + '.glb');
    const doc = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)));
    const group = new Group();
    const joints: Bone[] = doc.nodes.map((node: { name: string; translation: number[] }) => {
      const b = new Bone();
      b.name = node.name;
      if (node.translation) b.position.fromArray(node.translation);
      return b;
    });
    for (const [i, node] of doc.nodes.entries()) for (const c of node.children ?? []) joints[i].add(joints[c]);
    group.add(joints[0]);
    const rig = new Rig(group);
    for (const anim of anims) {
      rig.pose(anim, 3, 0.34, 0.8);
      group.updateMatrixWorld();
      for (const b of Object.values(rig.joint)) expect(b.matrixWorld.elements.every(Number.isFinite), anim).toBe(true);
      if (anim === 'hail')
        expect(rig.joint.RHand.matrixWorld.elements[13]).toBeGreaterThan(rig.joint.Head.matrixWorld.elements[13]);
      if (anim === 'sit') expect(rig.joint.Pelvis.position.y).toBeCloseTo(0.54);
    }
    rig.pose('sit', 1, 0, 1, 'liner');
    const grip = rig.joint.RFinger02.getWorldPosition(new Vector3());
    expect(grip.distanceTo(rig.joint.RFinger12.getWorldPosition(new Vector3()))).toBeLessThan(0.045);
    rig.pose('sit', 1, 0, 1, 'lap', false, 1, 1);
    for (const side of ['R', 'L']) {
      const hand = rig.joint[side + 'Hand'].getWorldPosition(new Vector3());
      expect(hand.y).toBeGreaterThan(rig.joint.Spine2.getWorldPosition(new Vector3()).y);
    }
  });

test('the wrists of two independently moving passengers meet over their knees', () => {
  const make = (id: string, x: number) => {
    const glb = readFileSync('public/models/people/' + id + '.glb');
    const doc = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)));
    const root = new Group();
    const joints: Bone[] = doc.nodes.map((node: { name: string; translation?: number[] }) => {
      const b = new Bone();
      b.name = node.name;
      if (node.translation) b.position.fromArray(node.translation);
      return b;
    });
    for (const [i, n] of doc.nodes.entries()) for (const c of n.children ?? []) joints[i].add(joints[c]);
    root.add(joints[0]);
    root.position.set(x, 0.725, 1.62);
    root.rotation.y = Math.PI + x * 0.33;
    return new Rig(root);
  };
  const a = make('m3', -0.239),
    b = make('f4', 0.239);
  for (const t of [0, 1, 4, 7]) {
    a.pose('sit', t, 0);
    b.pose('sit', t + 3, 0);
    a.joint.Pelvis.position.y = b.joint.Pelvis.position.y = 0.105;
    a.joint.Spine.rotation.z = 0.12;
    b.joint.Spine.rotation.z = 0.085;
    a.touch('R', new Vector3(-0.069, 1.245, 1.31));
    b.touch('L', new Vector3(0.069, 1.262, 1.282));
    const palm = a.joint.RFinger2.getWorldPosition(new Vector3());
    expect(palm.distanceTo(b.joint.LFinger2.getWorldPosition(new Vector3()))).toBeLessThan(0.05);
  }
});

test('nobody jumps from walking into standing, or from their pockets to a telephone', () => {
  const glb = readFileSync('public/models/people/m7.glb'), doc = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12))), group = new Group();
  const joints: Bone[] = doc.nodes.map((n: { name: string; translation?: number[] }) => { const b = new Bone(); b.name = n.name; if (n.translation) b.position.fromArray(n.translation); return b; });
  for (const [i, n] of doc.nodes.entries()) for (const c of n.children ?? []) joints[i].add(joints[c]);
  group.add(joints[0]);
  const rig = new Rig(group), at = new Vector3(), worst: Record<string, number> = {};
  for (const manner of [0.05, 0.4, 0.8, 0.95]) {
    rig.manner = manner;
    const last = new Map<string, Vector3>(), acts: PedAnim[] = ['walk', 'idle', 'photo', 'talk', 'phone', 'walk', 'wait', 'walk'];
    for (let f = 0; f < acts.length * 90; f++) {
      const n = Math.floor(f / 90), t = f / 60;
      rig.was = acts[n - 1]; rig.since = Math.min(1, (f % 90) / 33);
      rig.pose(acts[n], t, t * 6, 1); group.updateMatrixWorld();
      for (const name of ['LHand', 'RHand', 'LFoot', 'RFoot', 'Head']) { rig.joint[name].getWorldPosition(at); const p = last.get(name); if (p) worst[name] = Math.max(worst[name] ?? 0, p.distanceTo(at)); last.set(name, at.clone()); }
    }
  }
  for (const [name, metres] of Object.entries(worst)) expect(metres, name).toBeLessThan(0.075); // 4.5 m/s, for a hand on its way up
});
