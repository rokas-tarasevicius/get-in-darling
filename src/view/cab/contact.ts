import {
  DataTexture, DynamicDrawUsage, InstancedMesh, LinearFilter, Matrix4,
  MeshBasicMaterial, PlaneGeometry, Texture, Vector3,
} from 'three';
import type { CityView } from '../contracts';
import { SunPatches } from '../core/patches';

/** A soft occlusion footprint remains under the chassis on overcast days and
 * beyond the shadow cascade. All visible vehicles share one transparent draw. */
export class Contacts {
  private plane = new PlaneGeometry(1,1).rotateX(-Math.PI/2);
  private matrix = new Matrix4();
  private scale = new Vector3();
  private material: MeshBasicMaterial;
  private mesh?: InstancedMesh;
  private count = 0;
  private readonly sun: SunPatches;
  /** `print` replaces the soft rectangle with a baked one, in grey: white where the road is darkest, nose at the top.
   * It covers `margin` times the width and length given to `add`. */
  constructor(private city: CityView, print?: Texture, private margin: readonly [number, number] = [1.56, 1.214]) {
    this.sun = new SunPatches(city);
    if (print) {
      this.material = new MeshBasicMaterial({color:0,alphaMap:print,transparent:true,depthWrite:false,polygonOffset:true,
        polygonOffsetFactor:-1,polygonOffsetUnits:-1});
      return;
    }
    const size = 64;
    const rgba = new Uint8Array(size*size*4);
    for (let y=0; y<size; y++) for (let x=0; x<size; x++) {
      const u = ((x+.5)/size-.5)*2, v = ((y+.5)/size-.5)*2;
      const opacity = Math.max(0,1-u**4-v**4);
      rgba[(y*size+x)*4+3] = 152 * opacity**2;
    }
    const map = new DataTexture(rgba,size,size);
    map.needsUpdate = true; map.magFilter = map.minFilter = LinearFilter;
    this.material = new MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,
      polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  }

  add(position: Vector3, heading: number, pitch: number, width: number, length: number, lift = 0, bank = 0) {
    // The player's own cab brings its print, and its size with it.
    const [w,l,h] = this.material.alphaMap ? [2.03,4.86,1.86] : [width,length,length > 7 ? 3.6 : width > 1.95 ? 2.1 : 1.5];
    this.sun.add(position.x,position.y+lift,position.z,heading,pitch,w,l,h);
    if (!this.mesh || this.mesh.instanceMatrix.count <= this.count) {
      const old = this.mesh;
      this.mesh = new InstancedMesh(this.plane,this.material,Math.max(1,this.count*2));
      this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      this.mesh.frustumCulled = false;
      this.mesh.renderOrder = -2;
      if (old) {
        this.mesh.instanceMatrix.array.set(old.instanceMatrix.array);
        this.city.remove(old); old.dispose();
      }
      this.city.add(this.mesh);
    }
    this.matrix.makeRotationY(-heading);
    if (pitch) this.matrix.multiply(rotation.makeRotationX(pitch));
    if (bank) this.matrix.multiply(rotation.makeRotationZ(bank));
    this.matrix.setPosition(position.x,position.y+.017+lift,position.z);
    this.matrix.scale(this.scale.set(width*this.margin[0],1,length*this.margin[1]));
    this.mesh.setMatrixAt(this.count++,this.matrix);
  }
  finish() {
    this.sun.finish();
    if (!this.mesh) return;
    this.mesh.visible = this.count>0;
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.count = 0;
  }
  dispose() {
    this.sun.dispose();
    if (this.mesh) { this.city.remove(this.mesh); this.mesh.dispose(); }
    this.material.map?.dispose(); this.material.alphaMap?.dispose(); this.material.dispose(); this.plane.dispose();
  }
}
const rotation = new Matrix4();
