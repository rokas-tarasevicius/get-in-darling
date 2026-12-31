import{$t as e,Bt as t,Ft as n,Gt as r,Ht as i,Kt as a,L as o,Lt as s,Nt as c,Ot as l,Ut as u,Vt as d,Xt as f,_t as p,at as m,gn as h,gt as g,ht as _,kt as v,lt as y,nn as ee,on as b,ot as x,qt as S,st as te,wt as C,xt as ne,yt as w,zt as T}from"./city-view-wEiPWlHF.js";import{t as E}from"./patches-D_KHqPmi.js";import{Ot as D,kt as O}from"./main-ooWQs0Oy.js";var k=class{city;margin;plane=new f(1,1).rotateX(-Math.PI/2);matrix=new t;scale=new h;material;mesh;count=0;sun;constructor(e,t,n=[1.56,1.214]){if(this.city=e,this.margin=n,this.sun=new E(e),t){this.material=new i({color:0,alphaMap:t,transparent:!0,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-1,polygonOffsetUnits:-1});return}let r=new Uint8Array(16384);for(let e=0;e<64;e++)for(let t=0;t<64;t++){let n=((t+.5)/64-.5)*2,i=((e+.5)/64-.5)*2,a=Math.max(0,1-n**4-i**4);r[(e*64+t)*4+3]=152*a**2}let a=new ne(r,64,64);a.needsUpdate=!0,a.magFilter=a.minFilter=s,this.material=new i({map:a,transparent:!0,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-1,polygonOffsetUnits:-1})}add(e,t,r,i,a,o=0,s=0){let[c,l,u]=this.material.alphaMap?[2.03,4.86,1.86]:[i,a,a>7?3.6:i>1.95?2.1:1.5];if(this.sun.add(e.x,e.y+o,e.z,t,r,c,l,u),!this.mesh||this.mesh.instanceMatrix.count<=this.count){let e=this.mesh;this.mesh=new n(this.plane,this.material,Math.max(1,this.count*2)),this.mesh.instanceMatrix.setUsage(C),this.mesh.frustumCulled=!1,this.mesh.renderOrder=-2,e&&(this.mesh.instanceMatrix.array.set(e.instanceMatrix.array),this.city.remove(e),e.dispose()),this.city.add(this.mesh)}this.matrix.makeRotationY(-t),r&&this.matrix.multiply(A.makeRotationX(r)),s&&this.matrix.multiply(A.makeRotationZ(s)),this.matrix.setPosition(e.x,e.y+.017+o,e.z),this.matrix.scale(this.scale.set(i*this.margin[0],1,a*this.margin[1])),this.mesh.setMatrixAt(this.count++,this.matrix)}finish(){this.sun.finish(),this.mesh&&(this.mesh.visible=this.count>0,this.mesh.count=this.count,this.mesh.instanceMatrix.needsUpdate=!0,this.count=0)}dispose(){this.sun.dispose(),this.mesh&&(this.city.remove(this.mesh),this.mesh.dispose()),this.material.map?.dispose(),this.material.alphaMap?.dispose(),this.material.dispose(),this.plane.dispose()}},A=new t,re=`./models/vehicles/`,ie=m(new te().setMeshoptDecoder(x));async function j(e,t){return(await ie.loadAsync(re+e+`-`+t+`.glb`)).scene}function M(e,t){e.traverse(e=>{e instanceof d&&e.material instanceof a&&t(e)})}function N(e){let t=new Set;M(e,e=>{e.geometry.dispose(),t.add(e.material)}),t.forEach(e=>e.dispose())}function P(e,t,n=!1){let r={ultra:1.4,high:1,medium:.75,low:.46}[t];return e<r*(n?32:17)?0:e<r*(n?91:51)?1:2}var F={x:0,y:0,z:0,pitch:0,heading:0,roll:0},I=class{position=new h;heading=0;tick=-1;previous={...F};current={...F};stride=1;follow(e,t,n,r){let i=this.current,a=this.previous,o=Math.abs(i.x-t.x)+Math.abs(i.z-t.z)>4;(n!==this.tick||o)&&(this.stride=Math.max(1,n-this.tick),Object.assign(a,i),i.x=t.x,i.y=t.y,i.z=t.z,i.pitch=t.pitch,i.heading=t.heading,i.roll=t.roll??0,(o||this.tick<0||this.stride>6||n<this.tick)&&Object.assign(a,i),this.tick=n);let s=1-(1-T.clamp(r,0,1))/this.stride;return this.position.lerpVectors(a,i,s),this.heading=a.heading+D(i.heading-a.heading)*s,e.position.copy(this.position),e.rotation.set(T.lerp(a.pitch,i.pitch,s),-this.heading,-T.lerp(a.roll,i.roll,s),`YXZ`),s}},L=new WeakMap;function R(e,t,n){let r=L.get(e);r||L.set(e,r={cab:[],traffic:[]}),r[t]=n,e.setVehicleLights(r.cab.concat(r.traffic))}function z(e,t,n){return(e===2||e===n)&&t%.8<.4}var ae=e=>`{
  float hollow = ${e};
  reflectedLight.indirectDiffuse *= hollow;
  #ifdef USE_CLEARCOAT
    clearcoatSpecularIndirect *= hollow * hollow;
  #endif
  reflectedLight.indirectSpecular *= hollow * hollow;
}`;function B(e){let t=new g,n=[],r=0,i=0;e.updateMatrixWorld(!0);for(let t of e.children){let e=t.name;if(e.startsWith(`Route`))continue;let a=e===`Crank`?4:e.startsWith(`Thigh`)?5:e.startsWith(`Shin`)?6:e.startsWith(`Foot`)?7:e===`Driver`?-1:e===`Scanner`?3:e.startsWith(`Wheel`)?e.startsWith(`WheelF`)?2:1:0;M(t,o=>{let s=o.material,c=s.transparent,l=s.name===`Paint`?1:s.name===`Head`?2:s.name===`Tail`?3:s.name===`Brake`?4:s.name===`Hire`?5:e.startsWith(`Indicator`)?e.endsWith(`L`)?6:7:s.name===`BusPane`?10:s.name===`BusStrip`?11:s.name===`BusRail`?12:s.name===`BusLining`?16:s.name===`Moquette`?17:s.name===`WhitePaint`||s.name===`VanPanel`?13:s.name===`Dome`?14:s.name===`Lens`?18:s.name===`BusRed`?19:s.name===`SirenBlue`?e.endsWith(`L`)?8:9:s.name===`Tyre`||s.name===`Rubber`?15:s.name===`Blue`?e.endsWith(`L`)?8:9:0;n.push({geometry:o.geometry,world:o.matrixWorld,pivot:t.position,wheel:a,colour:s.color,clear:c,finish:[c?s.opacity:s.metalness,s.roughness,l,c?0:s.clearcoat??0]}),r+=o.geometry.attributes.position.count,i+=o.geometry.index.count})}n.sort((e,t)=>+e.clear-t.clear);let a=new Float32Array(r*3),o=new Float32Array(r*3),s=new Float32Array(r*4),c=new Float32Array(r*4),l=new Float32Array(r*4),u=r>65535?new Uint32Array(i):new Uint16Array(i),d=0,f=0,p=0,m=new h;for(let{geometry:e,world:t,pivot:r,wheel:i,colour:h,finish:g,clear:_}of n){let n=e.index,v=e.attributes._ao;for(let e=0;e<n.count;e++)u[f++]=n.getX(e)+d;_||(p=f);for(let n=0;n<e.attributes.position.count;n++,d++)m.fromBufferAttribute(e.attributes.position,n).applyMatrix4(t).toArray(a,3*d),m.fromBufferAttribute(e.attributes.normal,n).transformDirection(t).toArray(o,3*d),h.toArray(s,4*d),s[4*d+3]=v?v.getX(n):1,c.set(g,4*d),r.toArray(l,4*d),l[4*d+3]=i}return t.setIndex(new _(u,1)),t.setAttribute(`position`,new _(a,3)),t.setAttribute(`normal`,new _(o,3)),t.setAttribute(`shade`,new _(s,4)),t.setAttribute(`finishData`,new _(c,4)),t.setAttribute(`axle`,new _(l,4)),t.addGroup(0,p,0),f>p&&t.addGroup(p,f-p,1),t.computeBoundingSphere(),t}var V=`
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
`;function H(e){return V+e.replace(`#include <begin_vertex>`,`
    #include <begin_vertex>
    transformed = turnWheel(transformed - axle.xyz,true) + axle.xyz;
    if (axle.w == -1. && motion.w < 0.) transformed = axle.xyz;
    if (axle.w > .5 && axle.w < 2.5) transformed.y += motion.z;
  `).replace(`#include <beginnormal_vertex>`,`
    #include <beginnormal_vertex>
    objectNormal = turnWheel(objectNormal,false);
  `)}function U(t){let n={value:0},i=new u({depthPacking:e});i.onBeforeCompile=e=>{e.vertexShader=H(e.vertexShader)};let o=t.quality!==`low`,s=e=>{let i=o&&!e?new r({clearcoat:1,clearcoatRoughness:.035}):new a;e&&function(e){e.transparent=!0,e.depthWrite=!1,e.forceSinglePass=!0,e.blending=5,e.blendSrc=201,e.blendDst=205}(i),t.adopt(i,`vehicle`);let s=i.onBeforeCompile,c=i.customProgramCacheKey();return i.customProgramCacheKey=()=>c+(e?`/traffic-glass-v2`:`/traffic-v2`),i.onBeforeCompile=(t,r)=>{s.call(i,t,r),t.uniforms.darkness=n,t.vertexShader=`
        uniform float darkness;
        attribute vec4 finishData;
        attribute vec4 shade;
        attribute vec3 paint;
        attribute vec4 switches;
        varying vec3 vTread;
        varying vec4 vFinish;
        varying vec4 vShade;
      `+H(t.vertexShader).replace(`#include <color_vertex>`,`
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

      `),t.fragmentShader=`varying vec3 vTread;
varying vec4 vFinish;
varying vec4 vShade;
`+t.fragmentShader.replace(`#include <color_fragment>`,`#include <color_fragment>
diffuseColor.rgb = vShade.rgb;`+(e?`diffuseColor.a = vFinish.x;`:`
          if (dot(vTread.xy,vTread.xy) > .02) {
            float tread = atan(vTread.y,vTread.x)*11.46 + abs(vTread.z)*16.;
            float groove = abs(fract(vTread.z*24.)-.5);
            float edge = smoothstep(.052,.11,abs(vTread.z));
            diffuseColor.rgb *= 1. - (1.-edge)*.5*max(step(.84,fract(tread)),step(groove,.08));
          }`)).replace(`#include <roughnessmap_fragment>`,`#include <roughnessmap_fragment>
roughnessFactor = vFinish.y;`).replace(`#include <metalnessmap_fragment>`,`#include <metalnessmap_fragment>
metalnessFactor = `+(e?`0.`:`vFinish.x`)+`;`).replace(`#include <emissivemap_fragment>`,`#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * vFinish.z;`).replace(`#include <lights_physical_fragment>`,`#include <lights_physical_fragment>`+(o&&!e?`
material.clearcoat = vFinish.w;`:``)).replace(`#include <aomap_fragment>`,`#include <aomap_fragment>
`+ae(`vShade.a`))},i};return{darkness:n,body:s(!1),glass:s(!0),depth:i}}var W=new w,G=[2106155,0xd9d9d4,4740449,9513265,9148063,2573937,6644578,3621439,0xb9b5ad,3027770,3422530,0xa8abac],K=class{city;materials;level;geometry;radius;rider;mesh;motion;switches;paint;count=0;constructor(e,t,n,r){this.city=t,this.materials=n,this.level=r,this.radius=e.getObjectByName(`WheelFL`).position.y,this.rider=e.getObjectByName(`Rider`)?.position.clone(),this.geometry=B(e),N(e)}allocate(e){let t=this.mesh,r=this.mesh=new n(this.geometry,[this.materials.body,this.materials.glass],e);r.frustumCulled=!1,r.instanceMatrix.setUsage(C),r.castShadow=this.level===0&&this.city.quality!==`low`,r.receiveShadow=!0,r.customDepthMaterial=this.materials.depth;let i=(n,r)=>{let i=new c(new Float32Array(e*r),r);return i.setUsage(C),t&&i.array.set(this.geometry.getAttribute(n).array),this.geometry.setAttribute(n,i),i};this.motion=i(`motion`,4),this.switches=i(`switches`,4),this.paint=i(`paint`,3),t&&(r.instanceMatrix.array.set(t.instanceMatrix.array),this.city.remove(t),t.dispose()),this.city.add(r)}slot(e){(!this.mesh||this.count>=this.mesh.instanceMatrix.count)&&this.allocate(Math.max(8,this.count*2));let t=this.count++;return this.mesh.setMatrixAt(t,e),t}park(e,t){let n=this.slot(e);this.motion.setXYZW(n,0,0,0,-1),this.switches.setXYZW(n,0,0,0,0),W.setHex(G[t]),this.paint.setXYZ(n,W.r,W.g,W.b)}add(e,t,n,r,i,a){let o=this.slot(t),s=e.kind===`cycle`||e.kind===`ebike`?-n*1.28%(2*Math.PI):Number(!e.occupied);this.motion.setXYZW(o,-(n/this.radius)%(Math.PI*2),-e.steer,-r,s);let c=a+e.id%17*.068,l=+z(e.indicator,c,-1)+2*z(e.indicator,c,1),u=e.siren?1+Math.floor(c*6)%2:0;this.switches.setXYZW(o,+i,+e.braking,l,u),W.setHex(e.kind===`cab`?1316634:G[e.colour]??e.colour),this.paint.setXYZ(o,W.r,W.g,W.b)}finish(){if(this.mesh&&(this.mesh.count=this.count,this.mesh.visible=this.count>0,this.count)){for(let e of[this.mesh.instanceMatrix,this.motion,this.paint,this.switches])e.clearUpdateRanges(),e.addUpdateRange(0,this.count*e.itemSize),e.needsUpdate=!0;this.count=0}}dispose(){this.mesh&&(this.city.remove(this.mesh),this.mesh.dispose()),this.geometry.dispose()}},q=64,J=(e,t)=>e*65536+t,Y=[`hatch`,`crossover`,`estate`,`compact`,`suv`,`saloon`,`ev`,`offroad`],X=[0,1,2,4,5,6,9,11,0,1,2,4,3,7,9,11],oe=class{city;cells=new Map;target=new S;slopes=new WeakMap;active;reserved=[];rocking=new Map;ball=new b(new h,3.2);constructor(e){this.city=e,e.renderer&&o.set(e.renderer,e=>{if(e.kind!==`parked-car`&&e.kind!==`parked-van`)return!1;let t=J(Math.floor(e.x/q),Math.floor(e.z/q)),n=this.cells.get(t);return n||this.cells.set(t,n=new Map),n.set(J(Math.round(e.x*10),Math.round(e.z*10)),e),!0})}hit(e,t,n,r,i){let a,o=3.4;for(let n=Math.floor((e-o)/q);n<=Math.floor((e+o)/q);n++)for(let r=Math.floor((t-o)/q);r<=Math.floor((t+o)/q);r++)for(let i of this.cells.get(J(n,r))?.values()??[]){let n=Math.hypot(i.x-e,i.z-t),r=Math.sin(i.heading),s=Math.cos(i.heading);Math.abs((e-i.x)*r-(t-i.z)*s)>2.8||Math.abs((e-i.x)*s+(t-i.z)*r)>1.3||n<o&&(o=n,a=i)}if(!a)return;let s=Math.hypot(a.x-n,a.z-r)||1,c=(a.x-n)/s,l=(a.z-r)/s,u=Math.min(8,i/1500),d=Math.sin(a.heading),f=Math.cos(a.heading),p=this.rocking.get(a);this.rocking.set(a,{lean:p?.lean??0,leaning:-.14*u*(c*f+l*d),nod:p?.nod??0,nodding:.1*u*(c*d-l*f)})}settle(e){for(let[t,n]of this.rocking){for(let t=Math.min(e,.1);t>0;t-=1/120){let e=Math.min(t,1/120);n.leaning-=(90*n.lean+5.5*n.leaning)*e,n.lean+=n.leaning*e,n.nodding-=(90*n.nod+5.5*n.nodding)*e,n.nod+=n.nodding*e}Math.abs(n.lean)+Math.abs(n.nod)+.1*(Math.abs(n.leaning)+Math.abs(n.nodding))<.001&&this.rocking.delete(t)}}draw(e,t,n,r,i,a,o,s=0){if(!this.cells.size)return;this.settle(s),this.active!==a&&(this.active=a,this.reserved=a?.filter(e=>e.kind===`standing`||e.kind===`bay`)??[]);let{camera:c,quality:l}=this.city,{x:u,z:d}=c.position,f=this.target;for(let a=Math.floor((u-n)/q);a<=Math.floor((u+n)/q);a++)for(let s=Math.floor((d-n)/q);s<=Math.floor((d+n)/q);s++){let u=this.cells.get(J(a,s));if(u)for(let a of u.values()){this.ball.center.set(a.x,a.y+.9,a.z);let s=c.position.distanceTo(this.ball.center);if(s>n||!t.intersectsSphere(this.ball)||this.reserved.some(e=>Math.abs(a.x-e.x)<(e.radius??2.2)&&Math.abs(a.z-e.z)<(e.radius??2.2)))continue;let u=a.kind===`parked-van`,d=a.variant&255,p=u?`van`:Y[d%Y.length];o?.(p,s);let m=P(s,l),h=r.get(p+m)??r.get(p+1)??r.get(p+2);if(!h)continue;let g=(d>>3)+Math.round(a.x*7)+Math.round(a.z*13),_=u&&d%5?1:X[Math.abs(g)%X.length],v=this.slopes.get(a);if(v===void 0){let{nx:t,ny:n,nz:r}=e.ground(a.x,a.z,a.y);v=Math.atan2(r*Math.cos(a.heading)-t*Math.sin(a.heading),n),this.slopes.set(a,v)}f.position.set(a.x,a.y,a.z);let y=this.rocking.get(a);f.rotation.set(v+(y?.nod??0),-a.heading,-(y?.lean??0),`YXZ`),f.updateMatrix(),h.park(f.matrix,_),this.city.carries?.(a,f.matrix,u?2:1.8,u?5.4:4.5),i.add(f.position,a.heading,v,u?2:1.8,u?5:4.3)}}}dispose(){o.delete(this.city.renderer),this.cells.clear()}},se=class extends v{canvas=document.createElement(`canvas`);texture=new p(this.canvas);material=new i({map:this.texture,toneMapped:!1});label;constructor(){super(),this.texture.colorSpace=ee,this.canvas.width=768,this.canvas.height=320;let e=[!0,!1].map(e=>{let t=new f(e?2.11:.98,.398),n=t.attributes.uv;for(let t=0;t<n.count;t++)n.setY(t,(n.getY(t)+ +e)*.5);return e&&t.rotateY(Math.PI),t.translate(0,e?2.523:2.317,e?-5.534:5.515)});this.add(new d(y(e),this.material));for(let t of e)t.dispose()}write(e){if(this.label===e)return;this.label=e;let t=this.canvas.getContext(`2d`);t.fillStyle=`#0b1014`,t.fillRect(0,0,768,320),t.textAlign=`center`,t.textBaseline=`middle`,t.fillStyle=`#fff5dc`,t.font=`bold 104px sans-serif`,t.fillText(e,384,84,742),t.font=`bold 139px sans-serif`,t.fillText(e.split(` `)[0],384,245,736),this.texture.needsUpdate=!0}dispose(){super.dispose();for(let e of this.children)e.geometry.dispose();this.material.dispose(),this.texture.dispose()}},Z=O({TrafficView:()=>$}),Q={car:[`hatch`,`saloon`,`estate`,`compact`,`crossover`,`ev`],cab:[`taxi`,`taxi-old`],suv:[`suv`,`offroad`],van:[`van`],luton:[`luton`],lorry:[`lorry`],bus:[`bus`],"bin-lorry":[`bin-lorry`],cycle:[`cycle`],ebike:[`ebike`],moped:[`moped`],police:[`police`],ambulance:[`ambulance`],fire:[`fire`]};function ce(e){let t=Q[e.kind];return t[Math.abs(e.variant|0)%t.length]}var le=class extends I{distance=0;last=new h;touched=0;rider},$=class{city;materials;batches=new Map;tracks=new Map;target=new S;frustum=new l;sphere=new b;projection=new t;blinds=[];frame=0;contacts;parked;heard;off;disposed=!1;loading;asked=new Set;constructor(e){this.city=e,this.contacts=new k(e),this.parked=new oe(e),this.materials=U(e)}riderMatrix(e){return this.tracks.get(e)?.rider}load(){return this.loading??=this.prepare()}async prepare(){let e=[2,1].flatMap(e=>Object.values(Q).flat().map(t=>({name:t,level:e})));await Promise.all(Array.from({length:4},async()=>{for(;e.length&&!this.disposed;){let{name:t,level:n}=e.shift(),r=await j(t,n).catch(()=>null);if(!r)setTimeout(()=>{this.disposed||this.again(t,n)},2e4);else{if(this.disposed){N(r);break}this.batches.set(t+n,new K(r,this.city,this.materials,n))}}}))}async again(e,t){try{let n=await j(e,t);this.disposed?N(n):this.batches.set(e+t,new K(n,this.city,this.materials,t))}catch(n){console.warn(`A vehicle is missing for now: `+e,String(n)),setTimeout(()=>{this.disposed||this.again(e,t)},2e4)}}close=(e,t)=>{this.asked.has(e)||P(t/2,this.city.quality)>0||(this.asked.add(e),j(e,0).then(t=>{this.disposed?N(t):this.batches.set(e+0,new K(t,this.city,this.materials,0))},t=>{console.warn(`A vehicle stays simple for now: `+e,String(t)),setTimeout(()=>this.asked.delete(e),2e4)}))};update(e,n,r){if(this.disposed)return;this.heard!==e&&(this.off?.(),this.heard=e,this.off=e.on?.(`collision`,t=>{t.with===`solid`&&this.parked.hit(t.x,t.z,e.cab.x,e.cab.z,t.impulse)}));let{camera:i,quality:a}=this.city;i.updateWorldMatrix(!0,!1),this.frustum.setFromProjectionMatrix(this.projection.multiplyMatrices(i.projectionMatrix,i.matrixWorldInverse));let o=[],s=r.clock.minutes<415||r.clock.minutes>=1065||r.weather.rain>.18||r.weather.fog>.19,c=Math.min(r.clock.minutes-365,1115-r.clock.minutes);this.materials.darkness.value=1-Math.max(0,Math.min(1,c/90));let l=a===`low`?98:a===`medium`?156:236,u=0;this.frame++;for(let c of e.vehicles){if(i.position.distanceToSquared(c)>l*l)continue;let d=this.tracks.get(c.id);d||this.tracks.set(c.id,d=new le),d.last.copy(d.position),d.follow(this.target,c,e.tick,n);let f=d.position;if(d.touched){let e=f.z-d.last.z,t=f.x-d.last.x;Math.abs(e)+Math.abs(t)<5&&(d.distance+=t*Math.sin(d.heading)-e*Math.cos(d.heading))}d.touched=this.frame;let p=i.position.distanceTo(f),m=s||c.siren,h=p/Math.max(1,c.length/5.4),g=P(h,a),_=c.kind===`car`&&c.variant===0&&Q.car.length>=6?[`hatch`,`hatch`,`crossover`,`ev`][Math.abs(c.id)%4]:ce(c),v=this.batches.get(_+g)??this.batches.get(_+1)??this.batches.get(_+2);if(v&&(m||c.braking)&&p<68&&o.push({x:f.x,y:f.y,z:f.z,heading:d.heading,head:m,brake:c.braking,width:c.width,length:c.length}),this.sphere.center.copy(f),this.sphere.center.y+=1,this.sphere.radius=Math.max(2,c.length*.65),!this.frustum.intersectsSphere(this.sphere)||(this.close(_,h),!v)){d.rider=void 0;continue}this.contacts.add(f,d.heading,this.target.rotation.x,c.width,c.length);let y=Math.sin(d.distance*1.41+c.id)*Math.min(.013,Math.abs(c.speed)*.0014);if(this.target.position.y+=y,this.target.rotation.x-=c.braking?Math.min(.013,Math.abs(c.speed)*.003):0,this.target.rotation.z-=Math.min(.058,Math.max(-.058,c.steer*Math.abs(c.speed)*.008)),this.target.updateMatrix(),v.add(c,this.target.matrix,d.distance,y,m,r.time),this.city.carries?.(c.id,this.target.matrix,c.width,c.length),v.rider?(d.rider??=new t,d.rider.copy(this.target.matrix).setPosition(this.sphere.center.copy(v.rider).applyMatrix4(this.target.matrix))):d.rider=void 0,c.kind===`bus`&&g<2){let e=this.blinds[u++];e||(this.blinds.push(e=new se),e.matrixAutoUpdate=!1,this.city.add(e)),e.visible=!0,e.write(c.label.trim()||`15  Tower Hill`),e.matrix.copy(this.target.matrix),e.matrixWorldNeedsUpdate=!0}}this.parked.draw(e.map,this.frustum,l,this.batches,this.contacts,e.streets?.active,this.close,r.dt),this.contacts.finish();for(let e=u;e<this.blinds.length;e++)this.blinds[e].visible=!1;for(let[e,t]of this.tracks)t.touched!==this.frame&&this.tracks.delete(e);for(let e of this.batches.values())e.finish();R(this.city,`traffic`,o)}dispose(){this.disposed=!0,this.off?.(),this.parked.dispose(),this.contacts.dispose();for(let e of this.batches.values())e.dispose();for(let e of this.blinds)this.city.remove(e),e.dispose();this.materials.body.dispose(),this.materials.glass.dispose(),this.materials.depth.dispose(),this.batches.clear(),this.blinds.length=0,this.tracks.clear(),R(this.city,`traffic`,[])}};export{P as a,j as c,z as i,R as l,Z as n,N as o,I as r,M as s,$ as t,k as u};