import type { PerspectiveCamera } from 'three';
import { afterglow } from './afterglow';
import type { CameraPose } from './rig';

export * from './rig';

/** Point a three.js camera the way the rig says. The window's aspect stays the business of whoever resizes it. */
export function applyCamera(pose: CameraPose, camera: PerspectiveCamera): void {
  camera.position.set(pose.x, pose.y, pose.z);
  camera.rotation.set(pose.pitch, -pose.heading, -pose.roll, 'YXZ');
  if (camera.fov !== pose.fov || camera.near !== pose.near) { camera.fov = pose.fov; camera.near = pose.near; camera.updateProjectionMatrix(); }
  afterglow(camera, pose.tunnel);
}
