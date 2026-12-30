import{Bt as e,Dt as t,Et as n,F as r,Ft as i,Gt as a,Jt as o,Lt as s,Nt as c,Rt as l,St as u,Ut as d,Vt as f,Wt as p,Zt as m,_t as h,at as g,en as _,ht as v,in as y,it as b,jt as ee,mn as x,mt as S,pt as C,rt as w,st as T,yt as E,zt as D}from"./city-view-D-KWkGf1.js";import{t as O}from"./patches-Bt5kH1lR.js";import{Tt as te,wt as k}from"./main-D5tLD6kO.js";var A=class{city;margin;plane=new o(1,1).rotateX(-Math.PI/2);matrix=new l;scale=new x;material;mesh;count=0;sun;constructor(t,n,r=[1.56,1.214]){if(this.city=t,this.margin=r,this.sun=new O(t),n){this.material=new e({color:0,alphaMap:n,transparent:!0,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-1,polygonOffsetUnits:-1});return}let a=new Uint8Array(16384);for(let e=0;e<64;e++)for(let t=0;t<64;t++){let n=((t+.5)/64-.5)*2,r=((e+.5)/64-.5)*2,i=Math.max(0,1-n**4-r**4);a[(e*64+t)*4+3]=152*i**2}let o=new E(a,64,64);o.needsUpdate=!0,o.magFilter=o.minFilter=i,this.material=new e({map:o,transparent:!0,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-1,polygonOffsetUnits:-1})}add(e,t,n,r,i,a=0,o=0){let[s,l,d]=this.material.alphaMap?[2.03,4.86,1.86]:[r,i,i>7?3.6:r>1.95?2.1:1.5];if(this.sun.add(e.x,e.y+a,e.z,t,n,s,l,d),!this.mesh||this.mesh.instanceMatrix.count<=this.count){let e=this.mesh;this.mesh=new c(this.plane,this.material,Math.max(1,this.count*2)),this.mesh.instanceMatrix.setUsage(u),this.mesh.frustumCulled=!1,this.mesh.renderOrder=-2,e&&(this.mesh.instanceMatrix.array.set(e.instanceMatrix.array),this.city.remove(e),e.dispose()),this.city.add(this.mesh)}this.matrix.makeRotationY(-t),n&&this.matrix.multiply(j.makeRotationX(n)),o&&this.matrix.multiply(j.makeRotationZ(o)),this.matrix.setPosition(e.x,e.y+.017+a,e.z),this.matrix.scale(this.scale.set(r*this.margin[0],1,i*this.margin[1])),this.mesh.setMatrixAt(this.count++,this.matrix)}finish(){this.sun.finish(),this.mesh&&(this.mesh.visible=this.count>0,this.mesh.count=this.count,this.mesh.instanceMatrix.needsUpdate=!0,this.count=0)}dispose(){this.sun.dispose(),this.mesh&&(this.city.remove(this.mesh),this.mesh.dispose()),this.material.map?.dispose(),this.material.alphaMap?.dispose(),this.material.dispose(),this.plane.dispose()}},j=new l,ne=`./models/vehicles/`,re=w(new g().setMeshoptDecoder(b));async function M(e,t){return(await re.loadAsync(ne+e+`-`+t+`.glb`)).scene}function N(e,t){e.traverse(e=>{e instanceof D&&e.material instanceof p&&t(e)})}function P(e){let t=new Set;N(e,e=>{e.geometry.dispose(),t.add(e.material)}),t.forEach(e=>e.dispose())}function F(e,t,n=!1){let r={ultra:1.4,high:1,medium:.75,low:.46}[t];return e<r*(n?32:17)?0:e<r*(n?91:51)?1:2}var I={x:0,y:0,z:0,pitch:0,heading:0,roll:0},L=class{position=new x;heading=0;tick=-1;previous={...I};current={...I};stride=1;follow(e,t,n,r){let i=this.current,a=this.previous,o=Math.abs(i.x-t.x)+Math.abs(i.z-t.z)>4;(n!==this.tick||o)&&(this.stride=Math.max(1,n-this.tick),Object.assign(a,i),i.x=t.x,i.y=t.y,i.z=t.z,i.pitch=t.pitch,i.heading=t.heading,i.roll=t.roll??0,(o||this.tick<0||this.stride>6||n<this.tick)&&Object.assign(a,i),this.tick=n);let c=1-(1-s.clamp(r,0,1))/this.stride;return this.position.lerpVectors(a,i,c),this.heading=a.heading+k(i.heading-a.heading)*c,e.position.copy(this.position),e.rotation.set(s.lerp(a.pitch,i.pitch,c),-this.heading,-s.lerp(a.roll,i.roll,c),`YXZ`),c}},R=new WeakMap;function z(e,t,n){let r=R.get(e);r||R.set(e,r={cab:[],traffic:[]}),r[t]=n,e.setVehicleLights(r.cab.concat(r.traffic))}function B(e,t,n){return(e===2||e===n)&&t%.8<.4}var ie=e=>`{
  float hollow = ${e};
  reflectedLight.indirectDiffuse *= hollow;
  #ifdef USE_CLEARCOAT
    clearcoatSpecularIndirect *= hollow * hollow;
  #endif
  reflectedLight.indirectSpecular *= hollow * hollow;
}`;function V(e){let t=new S,n=[],r=0,i=0;e.updateMatrixWorld(!0);for(let t of e.children){let e=t.name;if(e.startsWith(`Route`))continue;let a=e===`Crank`?4:e.startsWith(`Thigh`)?5:e.startsWith(`Shin`)?6:e.startsWith(`Foot`)?7:e===`Driver`?-1:e===`Scanner`?3:e.startsWith(`Wheel`)?e.startsWith(`WheelF`)?2:1:0;N(t,o=>{let s=o.material,c=s.transparent,l=s.name===`Paint`?1:s.name===`Head`?2:s.name===`Tail`?3:s.name===`Brake`?4:s.name===`Hire`?5:e.startsWith(`Indicator`)?e.endsWith(`L`)?6:7:s.name===`BusPane`?10:s.name===`BusStrip`?11:s.name===`BusRail`?12:s.name===`BusLining`?16:s.name===`Moquette`?17:s.name===`WhitePaint`||s.name===`VanPanel`?13:s.name===`Dome`?14:s.name===`Lens`?18:s.name===`BusRed`?19:s.name===`SirenBlue`?e.endsWith(`L`)?8:9:s.name===`Tyre`||s.name===`Rubber`?15:s.name===`Blue`?e.endsWith(`L`)?8:9:0;n.push({geometry:o.geometry,world:o.matrixWorld,pivot:t.position,wheel:a,colour:s.color,clear:c,finish:[c?s.opacity:s.metalness,s.roughness,l,c?0:s.clearcoat??0]}),r+=o.geometry.attributes.position.count,i+=o.geometry.index.count})}n.sort((e,t)=>+e.clear-t.clear);let a=new Float32Array(r*3),o=new Float32Array(r*3),s=new Float32Array(r*4),c=new Float32Array(r*4),l=new Float32Array(r*4),u=r>65535?new Uint32Array(i):new Uint16Array(i),d=0,f=0,p=0,m=new x;for(let{geometry:e,world:t,pivot:r,wheel:i,colour:h,finish:g,clear:_}of n){let n=e.index,v=e.attributes._ao;for(let e=0;e<n.count;e++)u[f++]=n.getX(e)+d;_||(p=f);for(let n=0;n<e.attributes.position.count;n++,d++)m.fromBufferAttribute(e.attributes.position,n).applyMatrix4(t).toArray(a,3*d),m.fromBufferAttribute(e.attributes.normal,n).transformDirection(t).toArray(o,3*d),h.toArray(s,4*d),s[4*d+3]=v?v.getX(n):1,c.set(g,4*d),r.toArray(l,4*d),l[4*d+3]=i}return t.setIndex(new C(u,1)),t.setAttribute(`position`,new C(a,3)),t.setAttribute(`normal`,new C(o,3)),t.setAttribute(`shade`,new C(s,4)),t.setAttribute(`finishData`,new C(c,4)),t.setAttribute(`axle`,new C(l,4)),t.addGroup(0,p,0),f>p&&t.addGroup(p,f-p,1),t.computeBoundingSphere(),t}var H=`
  attribute vec4 axle;
  attribute vec4 motion;
  // Solve two equal legs in the vertical plane. Keep each shoe horizontal on
  // its pedal. All pivots and the bind pose match riders.py, in metres.
  vec2 knee(vec2 hip, vec2 ankle) {
    vec2 d = ankle - hip;
    return .5*(hip+ankle) + vec2(-d.y,d.x)*sqrt(max(0.,.436*.436/dot(d,d)-.25));
  }
  vec3 turnWheel(vec3 p, bool point) {
    if (axle.w >= 4.) {
      float c = cos(motion.w), s = sin(motion.w);
      if (axle.w == 4.) {
        p.yz = mat2(c,s,-s,c) * p.yz;
        return p;
      }
      float r = .133*sign(axle.x);
      vec2 hip = vec2(1.043,.139);
      vec2 rest = vec2(.416+r,.122);
      vec2 foot = rest + r*vec2(c-1.,s);
      if (axle.w == 7.) {
        if (point) p.yz += foot-rest;
        return p;
      }
      vec2 start = knee(hip,rest), end = knee(hip,foot);
      vec2 a = normalize(axle.w == 5. ? start-hip : rest-start);
      vec2 b = normalize(axle.w == 5. ? end-hip : foot-end);
      float co = dot(a,b), si = a.x*b.y-a.y*b.x;
      p.yz = mat2(co,si,-si,co)*p.yz;
      if (point && axle.w == 6.) p.yz += end-start;
      return p;
    }
    if (axle.w < .5) return p;
    if (axle.w == 3.) {
      float c = cos(motion.w), s = sin(motion.w);
      p.xz = mat2(c,-s,s,c) * p.xz;
      return p;
    }
    float c = cos(motion.x), s = sin(motion.x);
    p.yz = mat2(c,s,-s,c) * p.yz;
    if (axle.w > 1.5) {
      c = cos(motion.y); s = sin(motion.y);
      p.xz = mat2(c,-s,s,c) * p.xz;
    }
    return p;
  }
`;function U(e){return H+e.replace(`#include <begin_vertex>`,`
    #include <begin_vertex>
    transformed = turnWheel(transformed - axle.xyz,true) + axle.xyz;
    if (axle.w == -1. && motion.w < 0.) transformed = axle.xyz;
    if (axle.w > .5 && axle.w < 2.5) transformed.y += motion.z;
  `).replace(`#include <beginnormal_vertex>`,`
    #include <beginnormal_vertex>
    objectNormal = turnWheel(objectNormal,false);
  `)}function W(e){let t={value:0},n=new f({depthPacking:m});n.onBeforeCompile=e=>{e.vertexShader=U(e.vertexShader)};let r=e.quality!==`low`,i=n=>{let i=r&&!n?new d({clearcoat:1,clearcoatRoughness:.035}):new p;n&&function(e){e.transparent=!0,e.depthWrite=!1,e.forceSinglePass=!0,e.blending=5,e.blendSrc=201,e.blendDst=205}(i),e.adopt(i,`vehicle`);let a=i.onBeforeCompile,o=i.customProgramCacheKey();return i.customProgramCacheKey=()=>o+(n?`/traffic-glass-v2`:`/traffic-v2`),i.onBeforeCompile=(e,o)=>{a.call(i,e,o),e.uniforms.darkness=t,e.vertexShader=`
        uniform float darkness;
        attribute vec4 finishData;
        attribute vec4 shade;
        attribute vec3 paint;
        attribute vec4 switches;
        varying vec3 vTread;
        varying vec4 vFinish;
        varying vec4 vShade;
      `+U(e.vertexShader).replace(`#include <color_vertex>`,`
        #include <color_vertex>
        vShade = shade;
        int code = int(finishData.z);
        if (code == 1) vShade.rgb = paint;
        // A high-albedo panel reflects the street lamps. Restrict its diffuse
        // return after dusk without dimming chrome, reflections or actual lamps.
        if (code == 1 || code == 13) {
          vShade.a = max(code == 13 ? .58 : .49, vShade.a);
          float white = smoothstep(.18,.68,min(vShade.r,min(vShade.g,vShade.b)));
          vShade.rgb *= 1. - white * (.16 + .54 * darkness);
          float spray = (1. - smoothstep(.18, .69, position.y)) * (.15 + .17*(1.-shade.a));
          vShade.rgb = mix(vShade.rgb, vec3(.079,.066,.049), spray);
        }
        if (code == 5 && motion.w < .5) vShade.rgb *= .19;
        float glow = code == 2 ? switches.x * 3.4 :
                     code == 3 ? switches.x * 1.5 :
                     code == 4 ? switches.y * 4.0 + .38 * switches.x :
                     code == 5 ? motion.w * 1.9 :
                     code == 6 ? mod(switches.z,2.) * 3.8 :
                     code == 7 ? floor(switches.z/2.) * 3.8 :
                     code == 8 && switches.w == 1. ? 7. :
                     code == 9 && switches.w == 2. ? 7. : 0.;
        if (code == 10 && switches.x > .5) {
          // A subdued, warm band of light behind the distant deck windows.
          vShade.rgb = vec3(.085,.075,.059);
          glow = 1.1;
        }
        if (code == 11) glow = .08 + 2.75 * switches.x;
        if (code == 12) glow = .62 * switches.x;
        if (code == 16) glow = 1.47 * switches.x;
        if (code == 17) glow = 1.05 * switches.x;
        if (code == 14) glow = .52;
        if (code == 19) vShade.a = max(.61, vShade.a);
        if (code == 18 && position.z < -1.2 && switches.x > .5) {
          vShade.rgb = vec3(.81,.89,1.);
          glow = .21 * smoothstep(.38,.96,-normal.z);
        }
        if ((code == 6 || code == 7) && glow == 0.) vShade.rgb *= .32;
        vFinish = vec4(finishData.xy, glow, finishData.w);
        if (code == 15 && axle.w > .5) {
          // Tyre tread, in unrotated coordinates so it follows the wheel.
          vec3 d = position-axle.xyz;
          vTread = vec3(d.yz, d.x);
        } else vTread = vec3(0.);

      `),e.fragmentShader=`varying vec3 vTread;
varying vec4 vFinish;
varying vec4 vShade;
`+e.fragmentShader.replace(`#include <color_fragment>`,`#include <color_fragment>
diffuseColor.rgb = vShade.rgb;`+(n?`diffuseColor.a = vFinish.x;`:`
          if (dot(vTread.xy,vTread.xy) > .02) {
            float tread = atan(vTread.y,vTread.x)*11.46 + abs(vTread.z)*16.;
            float groove = abs(fract(vTread.z*24.)-.5);
            float edge = smoothstep(.052,.11,abs(vTread.z));
            diffuseColor.rgb *= 1. - (1.-edge)*.5*max(step(.84,fract(tread)),step(groove,.08));
          }`)).replace(`#include <roughnessmap_fragment>`,`#include <roughnessmap_fragment>
roughnessFactor = vFinish.y;`).replace(`#include <metalnessmap_fragment>`,`#include <metalnessmap_fragment>
metalnessFactor = `+(n?`0.`:`vFinish.x`)+`;`).replace(`#include <emissivemap_fragment>`,`#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * vFinish.z;`).replace(`#include <lights_physical_fragment>`,`#include <lights_physical_fragment>`+(r&&!n?`
material.clearcoat = vFinish.w;`:``)).replace(`#include <aomap_fragment>`,`#include <aomap_fragment>
`+ie(`vShade.a`))},i};return{darkness:t,body:i(!1),glass:i(!0),depth:n}}var G=new h,K=[2106155,0xd9d9d4,4740449,9513265,9148063,2573937,6644578,3621439,0xb9b5ad,3027770,3422530,0xa8abac],q=class{city;materials;level;geometry;radius;rider;mesh;motion;switches;paint;count=0;constructor(e,t,n,r){this.city=t,this.materials=n,this.level=r,this.radius=e.getObjectByName(`WheelFL`).position.y,this.rider=e.getObjectByName(`Rider`)?.position.clone(),this.geometry=V(e),P(e)}allocate(e){let t=this.mesh,n=this.mesh=new c(this.geometry,[this.materials.body,this.materials.glass],e);n.frustumCulled=!1,n.instanceMatrix.setUsage(u),n.castShadow=this.level===0&&this.city.quality!==`low`,n.receiveShadow=!0,n.customDepthMaterial=this.materials.depth;let r=(n,r)=>{let i=new ee(new Float32Array(e*r),r);return i.setUsage(u),t&&i.array.set(this.geometry.getAttribute(n).array),this.geometry.setAttribute(n,i),i};this.motion=r(`motion`,4),this.switches=r(`switches`,4),this.paint=r(`paint`,3),t&&(n.instanceMatrix.array.set(t.instanceMatrix.array),this.city.remove(t),t.dispose()),this.city.add(n)}slot(e){(!this.mesh||this.count>=this.mesh.instanceMatrix.count)&&this.allocate(Math.max(8,this.count*2));let t=this.count++;return this.mesh.setMatrixAt(t,e),t}park(e,t){let n=this.slot(e);this.motion.setXYZW(n,0,0,0,-1),this.switches.setXYZW(n,0,0,0,0),G.setHex(K[t]),this.paint.setXYZ(n,G.r,G.g,G.b)}add(e,t,n,r,i,a){let o=this.slot(t),s=e.kind===`cycle`||e.kind===`ebike`?-n*1.28%(2*Math.PI):Number(!e.occupied);this.motion.setXYZW(o,-(n/this.radius)%(Math.PI*2),-e.steer,-r,s);let c=a+e.id%17*.068,l=+B(e.indicator,c,-1)+2*B(e.indicator,c,1),u=e.siren?1+Math.floor(c*6)%2:0;this.switches.setXYZW(o,+i,+e.braking,l,u),G.setHex(e.kind===`cab`?1316634:K[e.colour]??e.colour),this.paint.setXYZ(o,G.r,G.g,G.b)}finish(){if(this.mesh&&(this.mesh.count=this.count,this.mesh.visible=this.count>0,this.count)){for(let e of[this.mesh.instanceMatrix,this.motion,this.paint,this.switches])e.clearUpdateRanges(),e.addUpdateRange(0,this.count*e.itemSize),e.needsUpdate=!0;this.count=0}}dispose(){this.mesh&&(this.city.remove(this.mesh),this.mesh.dispose()),this.geometry.dispose()}},J=64,Y=(e,t)=>e*65536+t,X=[`hatch`,`crossover`,`estate`,`compact`,`suv`,`saloon`,`ev`,`offroad`],Z=[0,1,2,4,5,6,9,11,0,1,2,4,3,7,9,11],ae=class{city;cells=new Map;target=new a;slopes=new WeakMap;active;reserved=[];ball=new y(new x,3.2);constructor(e){this.city=e,e.renderer&&r.set(e.renderer,e=>{if(e.kind!==`parked-car`&&e.kind!==`parked-van`)return!1;let t=Y(Math.floor(e.x/J),Math.floor(e.z/J)),n=this.cells.get(t);return n||this.cells.set(t,n=new Map),n.set(Y(Math.round(e.x*10),Math.round(e.z*10)),e),!0})}draw(e,t,n,r,i,a,o){if(!this.cells.size)return;this.active!==a&&(this.active=a,this.reserved=a?.filter(e=>e.kind===`standing`||e.kind===`bay`)??[]);let{camera:s,quality:c}=this.city,{x:l,z:u}=s.position,d=this.target;for(let a=Math.floor((l-n)/J);a<=Math.floor((l+n)/J);a++)for(let l=Math.floor((u-n)/J);l<=Math.floor((u+n)/J);l++){let u=this.cells.get(Y(a,l));if(u)for(let a of u.values()){this.ball.center.set(a.x,a.y+.9,a.z);let l=s.position.distanceTo(this.ball.center);if(l>n||!t.intersectsSphere(this.ball)||this.reserved.some(e=>Math.abs(a.x-e.x)<(e.radius??2.2)&&Math.abs(a.z-e.z)<(e.radius??2.2)))continue;let u=a.kind===`parked-van`,f=a.variant&255,p=u?`van`:X[f%X.length];o?.(p,l);let m=F(l,c),h=r.get(p+m)??r.get(p+1)??r.get(p+2);if(!h)continue;let g=(f>>3)+Math.round(a.x*7)+Math.round(a.z*13),_=u&&f%5?1:Z[Math.abs(g)%Z.length],v=this.slopes.get(a);if(v===void 0){let{nx:t,ny:n,nz:r}=e.ground(a.x,a.z,a.y);v=Math.atan2(r*Math.cos(a.heading)-t*Math.sin(a.heading),n),this.slopes.set(a,v)}d.position.set(a.x,a.y,a.z),d.rotation.set(v,-a.heading,0,`YXZ`),d.updateMatrix(),h.park(d.matrix,_),i.add(d.position,a.heading,v,u?2:1.8,u?5:4.3)}}}dispose(){r.delete(this.city.renderer),this.cells.clear()}},oe=class extends t{canvas=document.createElement(`canvas`);texture=new v(this.canvas);material=new e({map:this.texture,toneMapped:!1});label;constructor(){super(),this.texture.colorSpace=_,this.canvas.width=768,this.canvas.height=320;let e=[!0,!1].map(e=>{let t=new o(e?2.11:.98,.398),n=t.attributes.uv;for(let t=0;t<n.count;t++)n.setY(t,(n.getY(t)+ +e)*.5);return e&&t.rotateY(Math.PI),t.translate(0,e?2.523:2.317,e?-5.534:5.515)});this.add(new D(T(e),this.material));for(let t of e)t.dispose()}write(e){if(this.label===e)return;this.label=e;let t=this.canvas.getContext(`2d`);t.fillStyle=`#0b1014`,t.fillRect(0,0,768,320),t.textAlign=`center`,t.textBaseline=`middle`,t.fillStyle=`#fff5dc`,t.font=`bold 104px sans-serif`,t.fillText(e,384,84,742),t.font=`bold 139px sans-serif`,t.fillText(e.split(` `)[0],384,245,736),this.texture.needsUpdate=!0}dispose(){super.dispose();for(let e of this.children)e.geometry.dispose();this.material.dispose(),this.texture.dispose()}},se=te({TrafficView:()=>$}),Q={car:[`hatch`,`saloon`,`estate`,`compact`,`crossover`,`ev`],cab:[`taxi`,`taxi-old`],suv:[`suv`,`offroad`],van:[`van`],luton:[`luton`],lorry:[`lorry`],bus:[`bus`],"bin-lorry":[`bin-lorry`],cycle:[`cycle`],ebike:[`ebike`],moped:[`moped`],police:[`police`],ambulance:[`ambulance`],fire:[`fire`]};function ce(e){let t=Q[e.kind];return t[Math.abs(e.variant|0)%t.length]}var le=class extends L{distance=0;last=new x;touched=0;rider},$=class{city;materials;batches=new Map;tracks=new Map;target=new a;frustum=new n;sphere=new y;projection=new l;blinds=[];frame=0;contacts;parked;disposed=!1;loading;asked=new Set;constructor(e){this.city=e,this.contacts=new A(e),this.parked=new ae(e),this.materials=W(e)}riderMatrix(e){return this.tracks.get(e)?.rider}load(){return this.loading??=this.prepare()}async prepare(){let e=[2,1].flatMap(e=>Object.values(Q).flat().map(t=>({name:t,level:e})));await Promise.all(Array.from({length:4},async()=>{for(;e.length&&!this.disposed;){let{name:t,level:n}=e.shift(),r=await M(t,n).catch(()=>null);if(!r)setTimeout(()=>{this.disposed||this.again(t,n)},2e4);else{if(this.disposed){P(r);break}this.batches.set(t+n,new q(r,this.city,this.materials,n))}}}))}async again(e,t){try{let n=await M(e,t);this.disposed?P(n):this.batches.set(e+t,new q(n,this.city,this.materials,t))}catch(n){console.warn(`A vehicle is missing for now: `+e,String(n)),setTimeout(()=>{this.disposed||this.again(e,t)},2e4)}}close=(e,t)=>{this.asked.has(e)||F(t/2,this.city.quality)>0||(this.asked.add(e),M(e,0).then(t=>{this.disposed?P(t):this.batches.set(e+0,new q(t,this.city,this.materials,0))},t=>{console.warn(`A vehicle stays simple for now: `+e,String(t)),setTimeout(()=>this.asked.delete(e),2e4)}))};update(e,t,n){if(this.disposed)return;let{camera:r,quality:i}=this.city;r.updateWorldMatrix(!0,!1),this.frustum.setFromProjectionMatrix(this.projection.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse));let a=[],o=n.clock.minutes<415||n.clock.minutes>=1065||n.weather.rain>.18||n.weather.fog>.19,s=Math.min(n.clock.minutes-365,1115-n.clock.minutes);this.materials.darkness.value=1-Math.max(0,Math.min(1,s/90));let c=i===`low`?98:i===`medium`?156:236,u=0;this.frame++;for(let s of e.vehicles){if(r.position.distanceToSquared(s)>c*c)continue;let d=this.tracks.get(s.id);d||this.tracks.set(s.id,d=new le),d.last.copy(d.position),d.follow(this.target,s,e.tick,t);let f=d.position;if(d.touched){let e=f.z-d.last.z,t=f.x-d.last.x;Math.abs(e)+Math.abs(t)<5&&(d.distance+=t*Math.sin(d.heading)-e*Math.cos(d.heading))}d.touched=this.frame;let p=r.position.distanceTo(f),m=o||s.siren,h=p/Math.max(1,s.length/5.4),g=F(h,i),_=s.kind===`car`&&s.variant===0&&Q.car.length>=6?[`hatch`,`hatch`,`crossover`,`ev`][Math.abs(s.id)%4]:ce(s),v=this.batches.get(_+g)??this.batches.get(_+1)??this.batches.get(_+2);if(v&&(m||s.braking)&&p<68&&a.push({x:f.x,y:f.y,z:f.z,heading:d.heading,head:m,brake:s.braking,width:s.width,length:s.length}),this.sphere.center.copy(f),this.sphere.center.y+=1,this.sphere.radius=Math.max(2,s.length*.65),!this.frustum.intersectsSphere(this.sphere)||(this.close(_,h),!v)){d.rider=void 0;continue}this.contacts.add(f,d.heading,this.target.rotation.x,s.width,s.length);let y=Math.sin(d.distance*1.41+s.id)*Math.min(.013,Math.abs(s.speed)*.0014);if(this.target.position.y+=y,this.target.rotation.x-=s.braking?Math.min(.013,Math.abs(s.speed)*.003):0,this.target.rotation.z-=Math.min(.058,Math.max(-.058,s.steer*Math.abs(s.speed)*.008)),this.target.updateMatrix(),v.add(s,this.target.matrix,d.distance,y,m,n.time),v.rider?(d.rider??=new l,d.rider.copy(this.target.matrix).setPosition(this.sphere.center.copy(v.rider).applyMatrix4(this.target.matrix))):d.rider=void 0,s.kind===`bus`&&g<2){let e=this.blinds[u++];e||(this.blinds.push(e=new oe),e.matrixAutoUpdate=!1,this.city.add(e)),e.visible=!0,e.write(s.label.trim()||`15  Tower Hill`),e.matrix.copy(this.target.matrix),e.matrixWorldNeedsUpdate=!0}}this.parked.draw(e.map,this.frustum,c,this.batches,this.contacts,e.streets?.active,this.close),this.contacts.finish();for(let e=u;e<this.blinds.length;e++)this.blinds[e].visible=!1;for(let[e,t]of this.tracks)t.touched!==this.frame&&this.tracks.delete(e);for(let e of this.batches.values())e.finish();z(this.city,`traffic`,a)}dispose(){this.disposed=!0,this.parked.dispose(),this.contacts.dispose();for(let e of this.batches.values())e.dispose();for(let e of this.blinds)this.city.remove(e),e.dispose();this.materials.body.dispose(),this.materials.glass.dispose(),this.materials.depth.dispose(),this.batches.clear(),this.blinds.length=0,this.tracks.clear(),z(this.city,`traffic`,[])}};export{F as a,M as c,B as i,z as l,se as n,P as o,L as r,N as s,$ as t,A as u};