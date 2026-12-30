import { BoxGeometry, Group, Mesh, type MeshStandardMaterial } from 'three';
import { box, part, sew } from '../people/pieces';

/** A sprung double tied across the roof with two luggage straps. The piped
 * ticking dips at each button and compresses beneath the webbing. */
export function roofLoad() {
  const root = new Group();
  const width = 1.36,
    length = 1.94;
  const bed = new BoxGeometry(width, 0.218, length, 20, 2, 30);
  const p = bed.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const edge = Math.max(Math.abs(x) / (width / 2), Math.abs(z) / (length / 2));
    const tuft = Math.pow(Math.cos(13.86 * x) * Math.cos(12.95 * z), 12);
    const strap = Math.exp(-650 * (Math.abs(z) - 0.565) ** 2);
    const round = 1 - 0.023 * (y / 0.109) ** 4;
    p.setXYZ(i, x * round, y + (y > 0 ? 0.024 - 0.019 * tuft - 0.032 * strap - 0.021 * edge ** 10 : 0), z * round);
  }
  bed.computeVertexNormals();
  part(root, bed, 0xc6b99f, 0, 0, 0);
  for (const s of [-1, 1]) {
    for (const y of [-0.081, 0.078]) {
      box(root, 0xf1e0bc, 0, y, s * 0.967, 1.344, 0.012, 0.013);
      box(root, 0xf1e0bc, s * 0.678, y, 0, 0.013, 0.012, 1.918);
    }
    const web = 0xd26026;
    box(root, web, 0, 0.112, s * 0.565, 1.378, 0.014, 0.047);
    for (const side of [-1, 1]) {
      box(root, web, side * 0.686, -0.003, s * 0.565, 0.011, 0.229, 0.047);
      box(root, web, side * 0.722, -0.157, s * 0.565, 0.011, 0.132, 0.047).rotation.z = side * 0.62;
      box(root, 0x49433d, side * 0.691, -0.041, s * 0.565, 0.017, 0.075, 0.062);
      box(root, 0xc7b88f, side * 0.702, -0.041, s * 0.565, 0.009, 0.022, 0.052);
    }
  }
  sew(root, 0.1);
  const mesh = root.children[0] as Mesh<BoxGeometry, MeshStandardMaterial>;
  mesh.name = 'Roof mattress';
  mesh.position.set(0, 1.967, 0.59);
  return mesh;
}
