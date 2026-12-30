import { inPassage } from '../../../contracts/setpieces';
import type { TileData } from '../../../contracts';

/** The tower and gatehouse footprints often come through as several stacked buildings.
 * Drop only these pieces, including their shop signs and baked shadows. */
export function underArches(t: TileData | null) {
  // The programme draws the four removable posts, both standing and laid aside.
  if(t && t.i===-1 && t.j===-6) t.props=t.props.filter(p=>p.kind!=='bollard' || !inPassage(p.x,p.z));
  if (t && t.i===14 && (t.j===-2 || t.j===-1)) {
    const clearSpan=(p:{x:number;z:number})=>{
      const x=p.x-3673,z=p.z+265;
      return Math.abs(x*.9304+z*.3665)>19 || Math.abs(x*.3665-z*.9304)>150;
    };
    t.trees=t.trees.filter(clearSpan);
    t.props=t.props.filter(p=>p.kind!=='lamp' || clearSpan(p));
    t.buildings=t.buildings.filter(b=>{
      const r=b.rings[0]; let x=0,z=0,lo=Infinity,hi=-Infinity;
      for (let i=0;i<r.length;i+=2) {
        x+=r[i]; z+=r[i+1];
        const along=(r[i]-3673)*.3665-(r[i+1]+265)*.9304;
        lo=Math.min(lo,along); hi=Math.max(hi,along);
      }
      x=x*2/r.length-3673; z=z*2/r.length+265;
      // The two raised walkways are also individual building parts in newer tiles.
      // Their long footprints run between the towers, already in the detailed model.
      if(b.base>35 && Math.abs(x*.9304+z*.3665)<15 && lo<-25 && hi>25) return false;
      const d=Math.abs(x*.3665-z*.9304);
      return Math.abs(x*.9304+z*.3665)>23 || (Math.abs(d-41)>15 && Math.abs(d-139)>11);
    });
  }
  if(t && t.i===3 && t.j===-4) {
    t.buildings=t.buildings.filter(b=>b.id!==481710040);
    t.props=t.props.filter(p=>p.kind!=='cab-shelter' || Math.hypot(p.x-928.5,p.z+808)>4);
  }
  if(t && t.i>=3 && t.i<=4 && t.j===-3)
    t.buildings=t.buildings.filter(b=>b.id!==153701560 && b.id!==204064503 && b.id!==204067695);
  if(t && t.i===1 && t.j===1) t.buildings=t.buildings.filter(b=>{
    // The height survey picked up the belfry on the neighbouring palace roofs.
    // Keep the lower walls and their footprint. A corrected bake takes precedence.
    if(b.eaves>40 && [72331579,72331578,72331580,72331577,60887601].includes(b.id)) {
      const palace=b.id===60887601;
      b.eaves=palace?26:16;
      b.ridge=palace?29:16;
      b.levels=Math.max(1,Math.round((b.eaves-b.base)/3.8));
      if(!palace) b.style='portland-commercial';
    }
    const r=b.rings[0];
    for(let i=0;i<r.length;i+=2) if(Math.abs(r[i]-271.8)>9 || Math.abs(r[i+1]-359.1)>9) return true;
    return false;
  });
  return t;
}

/** The model already carries ornate lamps on the fixed parts of the span. */
export function onLeaf(x: number,z: number) {
  x-=3673; z+=265;
  return Math.abs(x)<25 && Math.abs(x*.9304+z*.3665)<10 && Math.abs(x*.3665-z*.9304)<31;
}
