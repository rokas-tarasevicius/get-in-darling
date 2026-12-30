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

/** Store the map's permanent parking spaces in short rows. A tile can stream
 * out and back many times. Its centres are quantised identically each time. */
export class Parked {
  private cells = new Map<number, Map<number,Prop>>();
  private target = new Object3D();
  private slopes = new WeakMap<Prop,number>();
  private active?: readonly StreetPiece[];
  private reserved: StreetPiece[] = [];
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

  draw(map: SimMap, frustum: Frustum, limit: number, batches: Map<string,Batch>, contacts: Contacts, active?: readonly StreetPiece[], close?: (name: string, distance: number) => void) {
    if (!this.cells.size) return;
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
          o.rotation.set(pitch,-p.heading,0,'YXZ');
          o.updateMatrix();
          batch.park(o.matrix,paint);
          contacts.add(o.position,p.heading,pitch,van ? 2 : 1.8,van ? 5 : 4.3);
        }
      }
  }

  dispose() {
    parkedFleet.delete(this.city.renderer);
    this.cells.clear();
  }
}
