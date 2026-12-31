import type { Prop } from '../../contracts/tile';
import type { SimMap, StreetPiece } from '../../contracts';
import { parkedFleet } from '../../contracts/parking';
import { Frustum, Object3D, Sphere, Vector3 } from 'three';
import type { CityView } from '../contracts';
import { detail } from '../cab/vehicles';
import type { Contacts } from '../cab/contact';
import type { Batch } from './batch';

const size = 64;
const key = (x:number,z:number) => x * 65536 + z;
const bodies = ['hatch','crossover','estate','compact','suv','saloon','ev','offroad'];
const colours = [0,1,2,4,5,6,9,11,0,1,2,4,3,7,9,11];

interface Rock { lean: number; leaning: number; nod: number; nodding: number }

/** Store the map's permanent parking spaces in short rows. A tile can stream
 * out and back many times. Its centres are quantised identically each time. */
export class Parked {
  private cells = new Map<number, Map<number,Prop>>();
  private target = new Object3D();
  private slopes = new WeakMap<Prop,number>();
  private active?: readonly StreetPiece[];
  private reserved: StreetPiece[] = [];
  /** Those that somebody has just driven into, rocking on their springs. */
  private rocking = new Map<Prop,Rock>();
  private ball = new Sphere(new Vector3(),3.2);

  constructor(private city: CityView) {
    if (!city.renderer) return; // Stand-alone model workshops have no tile stream.
    parkedFleet.set(city.renderer, p => {
      if (p.kind !== 'parked-car' && p.kind !== 'parked-van') return false;
      const cell = key(Math.floor(p.x/size),Math.floor(p.z/size));
      let row = this.cells.get(cell);
      if (!row) this.cells.set(cell, row = new Map());
      row.set(key(Math.round(p.x*10),Math.round(p.z*10)),p);
      return true;
    });
  }

  /** Driven into at (x, z), from the direction of (fromX, fromZ), with so many N s. */
  hit(x: number, z: number, fromX: number, fromZ: number, impulse: number) {
    let best: Prop | undefined, near = 3.4;
    for (let i=Math.floor((x-near)/size); i<=Math.floor((x+near)/size); i++)
      for (let j=Math.floor((z-near)/size); j<=Math.floor((z+near)/size); j++)
        for (const p of this.cells.get(key(i,j))?.values() ?? []) {
          const d = Math.hypot(p.x-x,p.z-z), sin = Math.sin(p.heading), cos = Math.cos(p.heading);
          // A post beside a car is not the car.
          if (Math.abs((x-p.x)*sin-(z-p.z)*cos) > 2.8 || Math.abs((x-p.x)*cos+(z-p.z)*sin) > 1.3) continue;
          if (d < near) { near = d; best = p; }
        }
    if (!best) return;
    const l = Math.hypot(best.x-fromX,best.z-fromZ) || 1, dx = (best.x-fromX)/l, dz = (best.z-fromZ)/l;
    const by = Math.min(8,impulse/1500), s = Math.sin(best.heading), c = Math.cos(best.heading), was = this.rocking.get(best);
    // The body stays behind while the wheels are pushed, then swings back.
    this.rocking.set(best,{ lean: was?.lean ?? 0, leaning: -.14*by*(dx*c+dz*s), nod: was?.nod ?? 0, nodding: .1*by*(dx*s-dz*c) });
  }

  /** The rocking dies down in about a second. */
  private settle(seconds: number) {
    for (const [p,r] of this.rocking) {
      for (let left=Math.min(seconds,.1); left>0; left-=1/120) {
        const dt = Math.min(left,1/120);
        r.leaning -= (90*r.lean+5.5*r.leaning)*dt; r.lean += r.leaning*dt;
        r.nodding -= (90*r.nod+5.5*r.nodding)*dt; r.nod += r.nodding*dt;
      }
      if (Math.abs(r.lean)+Math.abs(r.nod)+.1*(Math.abs(r.leaning)+Math.abs(r.nodding)) < .001) this.rocking.delete(p);
    }
  }

  draw(map: SimMap, frustum: Frustum, limit: number, batches: Map<string,Batch>, contacts: Contacts, active?: readonly StreetPiece[], close?: (name: string, distance: number) => void, seconds = 0) {
    if (!this.cells.size) return;
    this.settle(seconds);
    // Keep the same scripted bays clear as the street furniture pass.
    if (this.active !== active) {
      this.active = active;
      this.reserved = active?.filter(piece => piece.kind === 'standing' || piece.kind === 'bay') ?? [];
    }
    const {camera,quality} = this.city, {x,z} = camera.position, o = this.target;
    for (let i=Math.floor((x-limit)/size); i<=Math.floor((x+limit)/size); i++)
      for (let j=Math.floor((z-limit)/size); j<=Math.floor((z+limit)/size); j++) {
        const row = this.cells.get(key(i,j));
        if (!row) continue;
        for (const p of row.values()) {
          this.ball.center.set(p.x,p.y+.9,p.z);
          const d = camera.position.distanceTo(this.ball.center);
          if (d>limit || !frustum.intersectsSphere(this.ball)) continue;
          if (this.reserved.some(bay => Math.abs(p.x-bay.x)<(bay.radius??2.2) && Math.abs(p.z-bay.z)<(bay.radius??2.2))) continue;
          const van = p.kind === 'parked-van', seed = p.variant & 255;
          const name = van ? 'van' : bodies[seed % bodies.length];
          close?.(name,d);
          const level = detail(d,quality), batch = batches.get(name+level) ?? batches.get(name+1) ?? batches.get(name+2);
          if (!batch) continue;
          const colourSeed = (seed >> 3) + Math.round(p.x*7) + Math.round(p.z*13);
          const paint = van && seed%5 ? 1 : colours[Math.abs(colourSeed) % colours.length];
          let pitch = this.slopes.get(p);
          if (pitch === undefined) {
            const {nx,ny,nz} = map.ground(p.x,p.z,p.y);
            pitch = Math.atan2(nz*Math.cos(p.heading)-nx*Math.sin(p.heading),ny);
            this.slopes.set(p,pitch);
          }
          o.position.set(p.x,p.y,p.z);
          const rock = this.rocking.get(p);
          o.rotation.set(pitch+(rock?.nod ?? 0),-p.heading,-(rock?.lean ?? 0),'YXZ');
          o.updateMatrix();
          batch.park(o.matrix,paint); this.city.carries?.(p,o.matrix,van ? 2 : 1.8,van ? 5.4 : 4.5);
          contacts.add(o.position,p.heading,pitch,van ? 2 : 1.8,van ? 5 : 4.3);
        }
      }
  }

  dispose() {
    parkedFleet.delete(this.city.renderer);
    this.cells.clear();
  }
}
