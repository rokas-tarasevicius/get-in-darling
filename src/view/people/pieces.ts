import {
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function part(parent: Object3D, geo: BufferGeometry, colour: number, x: number, y: number, z: number) {
  const m = new Mesh(geo, new MeshStandardMaterial({ color: colour, roughness: 0.61 }));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
export function oval(parent: Object3D, c: number, x: number, y: number, z: number, w: number, h: number, d: number) {
  const m = part(parent, new SphereGeometry(1, 12, 8), c, x, y, z);
  m.scale.set(w, h, d);
  return m;
}
export function box(parent: Object3D, c: number, x: number, y: number, z: number, w: number, h: number, d: number) {
  return part(parent, new BoxGeometry(w, h, d), c, x, y, z);
}
export function group(parent: Object3D, x: number, y: number, z: number) {
  const g = new Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
export function ring(p: Object3D, c: number, x: number, y: number, z: number, r: number, t: number) {
  const m = part(p, new TorusGeometry(r, t, 6, 28), c, x, y, z);
  m.material.metalness = 0.34;
  return m;
}
export function tube(
  parent: Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  top: number,
  bottom: number,
  h: number,
  n = 20
) {
  return part(parent, new CylinderGeometry(top, bottom, h, n), c, x, y, z);
}
/** A painted sign facing local +Z. The mirror reverses lettering once. */
export function sign(
  parent: Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  paint: (ctx: CanvasRenderingContext2D) => void,
  street = false
) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  if (!street) {
    ctx.translate(256, 0);
    ctx.scale(-1, 1);
  }
  paint(ctx);
  const mesh = part(parent, new PlaneGeometry(w, h), 0xffffff, x, y, z);
  mesh.material.map = new CanvasTexture(canvas);
  mesh.material.map.colorSpace = SRGBColorSpace;
  mesh.material.alphaTest = 0.4;
  return mesh;
}

/** Bake fixed pieces relative to one moving joint. Leave labels, glass and articulated parts independent. */
export function sew(root: Group, grain = 0) {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert(),
    pieces: Mesh<BufferGeometry, MeshStandardMaterial>[] = [];
  root.traverse((o) => {
    if (o instanceof Mesh && !o.material.map && !o.material.transparent && !o.material.vertexColors && !o.name)
      pieces.push(o);
  });
  if (pieces.length < 2) return;
  const colour = new Color();
  const geometry = mergeGeometries(
    pieces.map((m) => {
      const g = m.geometry;
      g.applyMatrix4(m.matrixWorld.premultiply(inverse));
      const pos = g.getAttribute('position'),
        rgb = [];
      for (let i = 0; i < pos.count; i++) {
        const wave = Math.sin(pos.getX(i) * 718 + pos.getY(i) * 337) * Math.cos(pos.getZ(i) * 713 - pos.getY(i) * 844);
        rgb.push(
          ...colour
            .copy(m.material.color)
            .multiplyScalar(1 + grain * wave)
            .toArray()
        );
      }
      g.setAttribute('color', new Float32BufferAttribute(rgb, 3));
      return g;
    })
  );
  for (const m of pieces) {
    m.removeFromParent();
    m.geometry.dispose();
    m.material.dispose();
  }
  root.add(new Mesh(geometry, new MeshStandardMaterial({ vertexColors: true, roughness: 0.76 })));
}
export function discard(root: Group) {
  root.removeFromParent();
  root.traverse((m) => {
    if (m instanceof Mesh) {
      m.geometry.dispose();
      m.material.map?.dispose();
      m.material.dispose();
    }
  });
}
