import { LAYER } from '../kit/mats';
import { DataTexture, LinearFilter, RedFormat, Vector2, type ShaderMaterial } from 'three';
import type { SimWorld } from '../../../contracts';

const N=768, scale=8;
type Axle={x:number;z:number;heading:number};

/** One snow print per 12.5 cm, centred on the cab. Scroll in whole metres. */
export class Tracks {
  private origin=new Vector2(1e6,1e6);
  private pixels=new Uint8Array(N*N);
  private tex=new DataTexture(this.pixels,N,N,RedFormat);
  private last=new Map<number,Axle>();
  private fade=0; private dirty=false;
  install(m: ShaderMaterial) {
    this.tex.magFilter=this.tex.minFilter=LinearFilter; this.tex.needsUpdate=true;
    m.uniforms.uTracks={value:this.tex}; m.uniforms.uOrigin={value:this.origin};
    m.fragmentShader=m.fragmentShader.replace('void main(){',`
      uniform sampler2D uTracks;
      uniform vec2 uOrigin;
      void main(){`).replace('alb=mix(alb,vec3(.78,.81,.86)',`
      // The Thames is the plain layer on the ground mesh. Falling snow dissolves in moving water.
      if (L==${LAYER.plain}) s=0.;
      vec2 tyres=(P-uOrigin)*${scale/N};
      if (all(greaterThan(tyres,vec2(0.))) && all(lessThan(tyres,vec2(1.)))) {
        float worn=texture2D(uTracks,tyres).r;
        s*=1.-.94*worn;
        film=max(film,worn*.55);
      }
      alb=mix(alb,vec3(.78,.81,.86)`);
  }
  private centre(x:number,z:number) {
    const h=N/scale/2, dx=x-this.origin.x-h, dz=z-this.origin.y-h;
    if (Math.max(Math.abs(dx),Math.abs(dz))<16) return;
    const sx=Math.round(dx)*scale,sz=Math.round(dz)*scale;
    this.origin.x+=sx/scale; this.origin.y+=sz/scale;
    const old=this.pixels.slice(); this.pixels.fill(0);
    if(Math.abs(sx)<N && Math.abs(sz)<N) for(let i=Math.max(0,-sz);i<Math.min(N,N-sz);i++) {
      const start=(i+sz)*N+Math.max(0,sx);
      this.pixels.set(old.subarray(start,start+N-Math.abs(sx)),i*N+Math.max(0,-sx));
    }
    this.last.clear(); this.dirty=true;
  }
  private roll(id:number,a:Axle,r:number) {
    const b=this.last.get(id);
    if(!b) {this.last.set(id,{x:a.x,z:a.z,heading:a.heading});return;}
    const d=Math.hypot(a.x-b.x,a.z-b.z);
    if(d<.048) return;
    if(d<7) for(const side of [-r,r]) {
      const x=a.x+side*Math.cos(a.heading),z=a.z+side*Math.sin(a.heading);
      const dx=b.x+side*Math.cos(b.heading)-x,dz=b.z+side*Math.sin(b.heading)-z;
      const n=Math.ceil(Math.hypot(dx,dz)*scale*1.5);
      for(let j=0;j<=n;j++) {
        const u=(x-this.origin.x+dx*j/Math.max(1,n))*scale, v=(z-this.origin.y+dz*j/Math.max(1,n))*scale;
        if(u<2 || v<2 || u>N-2 || v>N-2) continue;
        for(let i=Math.floor(u)-1;i<=Math.floor(u)+1;i++) for(let k=Math.floor(v)-1;k<=Math.floor(v)+1;k++) {
          const ix=k*N+i; this.pixels[ix]=Math.max(this.pixels[ix],Math.min(255,390-270*Math.hypot(u-i-.5,v-k-.5)));
        }
      }
      this.dirty=true;
    }
    b.x=a.x;b.z=a.z;b.heading=a.heading;
  }
  update(w:SimWorld) {
    if(w.weather.snowCover<.01) {
      if(this.last.size) { this.last.clear(); this.pixels.fill(0); this.tex.needsUpdate=true; }
      return;
    }
    this.centre(w.cab.x,w.cab.z);
    if(w.time>this.fade+2) {
      this.fade=w.time;
      for(let i=0;i<this.pixels.length;i++) this.pixels[i]=Math.max(0,this.pixels[i]-9);
      this.dirty=true;
    }
    if(w.cab.airborne) this.last.delete(-1); else this.roll(-1,w.cab,.79);
    for(const v of w.vehicles) if(Math.abs(v.x-w.cab.x)<36 && Math.abs(v.z-w.cab.z)<36 && v.speed>.1) this.roll(v.id,v,v.width*.41);
    if(this.dirty){this.tex.needsUpdate=true; this.dirty=false;}
  }
  dispose(){ this.tex.dispose(); }
}
