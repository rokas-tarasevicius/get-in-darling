import { CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Two enamel-black route blinds share a single canvas. Only redraw on a route change. */
export class Blind extends Group {
  private canvas = document.createElement('canvas');
  private texture = new CanvasTexture(this.canvas);
  private material = new MeshBasicMaterial({ map: this.texture, toneMapped:false });
  private label?: string;

  constructor() {
    super();
    this.texture.colorSpace = SRGBColorSpace;
    this.canvas.width = 768;
    this.canvas.height = 320;
    const faces = [true,false].map(front => {
      const plane = new PlaneGeometry(front ? 2.11 : .98, .398);
      const uv = plane.attributes.uv;
      for (let i=0; i<uv.count; i++) uv.setY(i, (uv.getY(i) + +front)*.5);
      if (front) plane.rotateY(Math.PI);
      return plane.translate(0,front ? 2.523 : 2.317,front ? -5.534 : 5.515);
    });
    this.add(new Mesh(mergeGeometries(faces),this.material));
    for (const face of faces) face.dispose();
  }

  write(label: string) {
    if (this.label === label) return;
    this.label = label;
    const c = this.canvas.getContext('2d')!;
    c.fillStyle = '#0b1014';
    c.fillRect(0,0,768,320);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#fff5dc';
    c.font = 'bold 104px sans-serif';
    c.fillText(label,384,84,742);
    c.font = 'bold 139px sans-serif';
    c.fillText(label.split(' ')[0],384,245,736);
    this.texture.needsUpdate = true;
  }
  override dispose() {
    super.dispose();
    for (const child of this.children) (child as Mesh).geometry.dispose();
    this.material.dispose(); this.texture.dispose();
  }
}
