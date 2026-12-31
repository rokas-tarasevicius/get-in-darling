import { Tracks } from './tracks';
import { Vector4, type ShaderMaterial } from 'three';
import type { StreetPiece } from '../../../contracts';

/** Clip the top deck only. Keep Thames water and any tunnel underneath it. */
export class RoadCut {
  readonly tracks=new Tracks();
  readonly pulse=new Vector4(0,0,0,-1);
  /** What all of this does to a wall or a road stands in their own shaders (`glsl-city.ts`, `glsl-ground.ts`), so that there is only one of each to make. */
  glass(...materials: ShaderMaterial[]) { for (const m of materials) m.uniforms.uBrass={value:this.pulse}; }
  private readonly centre = new Vector4();
  private readonly axis = new Vector4();
  install(...materials: ShaderMaterial[]) {
    for (const m of materials) { this.tracks.install(m); m.uniforms.uCut={value:this.centre}; m.uniforms.uCutFrame={value:this.axis}; }
  }
  set(p?: StreetPiece) {
    if (!p) { this.centre.w=0; return; }
    this.centre.set(p.x,p.y,p.z,p.kind==="lift"?2.5:.6);
    this.axis.set(Math.cos(p.heading),Math.sin(p.heading),p.width/2-.095,p.depth/2-.095);
  }
}
