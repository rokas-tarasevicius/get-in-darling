import { CanvasTexture, Group, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry } from 'three';

/** Small feathered shadows ground the feet even outside the city's shadow map. */
export class Contact {
  private mesh?: InstancedMesh<PlaneGeometry, MeshBasicMaterial>;
  private matrix = new Matrix4();
  private mat: MeshBasicMaterial;
  private geometry = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  constructor(private group: Group) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const c = canvas.getContext('2d')!;
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, '#000b');
    g.addColorStop(0.46, '#0005');
    g.addColorStop(1, '#0000');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    this.mat = new MeshBasicMaterial({
      map: new CanvasTexture(canvas),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
  }
  begin(n: number) {
    if (!this.mesh || this.mesh.instanceMatrix.count < n) {
      this.mesh?.removeFromParent();
      this.mesh?.dispose();
      this.mesh = new InstancedMesh(this.geometry, this.mat, Math.max(64, 2 * n));
      this.mesh.frustumCulled = false;
      this.group.add(this.mesh);
    }
    this.mesh.count = 0;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  put(x: number, y: number, z: number, fall: number) {
    this.matrix.makeScale(0.96 + 1.2 * fall, 1, 0.63).setPosition(x, y + 0.012, z);
    this.mesh!.setMatrixAt(this.mesh!.count++, this.matrix);
  }
  dispose() {
    this.mesh?.removeFromParent();
    this.mesh?.dispose();
    this.mat.map?.dispose();
    this.mat.dispose();
    this.geometry.dispose();
  }
}
