import { NormalBlending, type IUniform, type Material } from 'three';
import { G_LIGHT, G_SUNNY, G_UTIL } from './glsl';
import { SKY_FN, SKY_UNIFORMS, skyUniforms } from '../sky/dome';
import { U } from './shared';

const HEAD = /* glsl */ `
precision highp sampler3D; precision highp usampler2D; precision highp sampler2DShadow;
varying vec3 vCityW; ${G_UTIL} ${G_LIGHT} ${G_SUNNY} ${SKY_UNIFORMS} ${SKY_FN}
vec3 cityMirror(vec3 P, vec3 R, vec4 vis, float rough){
  float h=1.02-vis.a, s=.05+rough*.5; vec3 sky=skyApprox(vec3(R.x,max(R.y,.02),R.z)); float bands=.55+.45*sin(atan(R.x,R.z)*9.+P.x*.22+P.z*.31);
  vec3 wall=uAmbSide*vis.a*.42+uSun*.012+shopGlow(P+R*5.)*(.25+.55*bands)*exp(-max(R.y,0.)*3.5)+vec3(1.,.74,.46)*uLampK*.0016*bands;
  vec3 road=(uAmbUp*vis.a*.10+shopGlow(P)*.22+vec3(1.,.8,.55)*uLampK*.0010)*(1.+2.*uWet); return mix(road,mix(wall,sky,smoothstep(h-s,h+s,R.y)),smoothstep(-.10-rough*.3,.06+rough*.3,R.y));
}
`;
/** Shader for weather particles: how much lamp, shop and headlamp light reaches a point in the air. Declares what it needs. */
export const G_LIGHT_AT = /* glsl */ `
precision highp sampler3D; precision highp usampler2D; precision highp sampler2DShadow;
${G_UTIL.replace("#define PI", "#undef PI\n#define PI")} ${G_LIGHT.replace(/fract\(ign\(gl_FragCoord\.xy\)\+uJit\)/g, 'uJit')}
vec3 lightAtPoint(vec3 p){ Lit s=streetLamps(p,vec3(0.,1.,0.),vec3(0.,1.,0.),.8,4); vec3 d=s.a*1.1, sp=vec3(0.); vehicleLamps(p,vec3(0.,1.,0.),vec3(0.,1.,0.),.8,d,sp); vec3 w=textureLod(tWorld,p.xz/1024.,2.).rgb; return d+w*w*6.*uSpillK*uWhite*exp(-max(above(p),0.)*.35)+uAmbUp*.5; }
`;
/** People and umbrellas between the camera and the cab make way: whoever comes close to the lens, and whoever stands behind the cab in the line of sight to it. A person goes as a whole,
 * measured at their feet. Not from the driver's seat, not in the wet road or the rear window, and not where a scene has placed the camera (`uWay`). */
const WAY = /* glsl */ `
float wayFor(vec3 o){
  vec2 to=uCab.xz-uCam.xz, d=o.xz-uCam.xz; float far=length(to); if(uPass!=0||uWay<.5||far<2.6) return 1.; to/=far;
  float v=smoothstep(min(.62*far,4.2),min(.93*far,6.3),length(vec3(d,uCam.y-uCab.y-.8))), a=dot(d,to), side=abs(d.x*to.y-d.y*to.x), r=mix(.7,1.6,clamp(a/max(far-2.4,.5),0.,1.));
  v=min(v,1.-.8*smoothstep(r*1.3,r*.8,side)*smoothstep(far-2.1,far-3.1,a)*smoothstep(9.,6.,a)); return mix(1.,v,smoothstep(2.6,3.6,far));
}`;
/**
 * three.js writes a shader of its own for every mixture of colours in the corners, two sides, holes and glass. On a computer that has never seen them each costs a tenth of a second
 * before the front page opens, one after the other. With all of it switched on they are one text, whose machine code is made once: a side that is never drawn has no second face, a
 * colour that is not there is white, and nothing is thinner than a threshold of nought. For people and what they carry, who had nine; the shader of a thing without holes must not learn to throw pixels away.
 */
const ONE_TEXT = '#ifndef DOUBLE_SIDED\n#define DOUBLE_SIDED\n#endif\n#ifndef USE_ALPHATEST\n#define USE_ALPHATEST\n#endif\n#if !defined(USE_COLOR)&&!defined(USE_COLOR_ALPHA)\n#define USE_COLOR\n#endif\n#undef OPAQUE\nuniform bool uSolid;\n';
const WHITE = { pars: '#include <color_pars_vertex>\n#if !defined(USE_COLOR)&&!defined(USE_COLOR_ALPHA)&&!defined(USE_INSTANCING_COLOR)&&!defined(USE_BATCHING_COLOR)\n#define PLAIN_WHITE\nvarying vec4 vColor;\n#endif\n', main: '#include <color_vertex>\n#ifdef PLAIN_WHITE\nvColor=vec4(1.);\n#endif\n' };
/** Give any three.js material the city's light: lamps, shops, headlamps, sun, sky, wetness and snow. */
export function adoptMaterial<M extends Material>(m: M, kind: 'vehicle' | 'person' | 'prop'): M {
  const u = m.userData as { city?: string; /** People: 1 while they sit in a vehicle, whose coachwork keeps headlamps and brake lights off them. */ cabin?: { value: number } }; if (u.city) return m; u.city = kind; const cabin = kind === 'person' ? (u.cabin = { value: 0 }) : null; const before = m.onBeforeCompile.bind(m), wetness = kind === 'vehicle' ? .25 : .55;
  m.onBeforeCompile = (s, r) => {
    before(s, r); Object.assign(s.uniforms, U as unknown as Record<string, IUniform>, skyUniforms, cabin && { uCabin: cabin });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vCityW;${cabin ? `\nvarying float vWay; uniform vec3 uCam, uCab; uniform int uPass; uniform float uWay, uCabin;${WAY}` : ''}`).replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 cw=vec4(transformed,1.);\n#ifdef USE_BATCHING\n cw=batchingMatrix*cw;\n#endif\n#ifdef USE_INSTANCING\n cw=instanceMatrix*cw;\n#endif\n vCityW=(modelMatrix*cw).xyz; }${cabin ? `
      { vec4 o=vec4(0.,0.,0.,1.);\n#ifdef USE_INSTANCING\n o=instanceMatrix*o;\n#endif\n vWay=uCabin>0.?1.:wayFor((modelMatrix*o).xyz); if(vWay<=0.) gl_Position=vec4(2.,2.,2.,1.); }` : ''}`);
    if (cabin) s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if(vWay<1.&&vWay<=fract(ign(gl_FragCoord.xy)+uJit)) discard;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n#undef PI\n${cabin ? 'uniform float uCabin; varying float vWay;\n' : ''}${HEAD.replace(/#define sat\(x\).*\n/, '#define sat(x) clamp(x,0.,1.)\n')}`);
    const std = s.fragmentShader.includes('#include <lights_fragment_end>') && s.fragmentShader.includes('RE_Direct') || s.fragmentShader.includes('#include <lights_physical_fragment>');
    if (std) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec3 cV=normalize(uCam-vCityW); vec3 cN=inverseTransformDirection(normal,viewMatrix); vec4 vis=skyVis(vCityW,cN*.3); float wetK=uWet*${wetness.toFixed(2)};
        vec3 dc=material.diffuseColor*mix(1.,${kind === 'vehicle' ? '.92' : '.66'},wetK); float ro=mix(material.roughness,min(material.roughness,.22),wetK); vec3 f0=material.specularColor;
        #ifdef STANDARD
          float cc=0.;
          #ifdef USE_CLEARCOAT
            cc=material.clearcoat;
          #endif
        #else
          float cc=0.;
        #endif
        ${kind === 'vehicle' ? 'if(uWet>.05){ vec2 q=vCityW.xz*31.+vCityW.y*vec2(23.,37.); vec2 c=floor(q); vec2 r=h22(c); float b=smoothstep(.30,.10,length(fract(q)-.5-(r-.5)*.5))*step(.45,r.x)*uWet; cN=normalize(cN+vec3(r.x-.5,0.,r.y-.5)*b*.7); }' : ''}
        float sn=smoothstep(.45,.8,cN.y)*uSnow*${kind === 'vehicle' ? '.25' : '.5'}; dc=mix(dc,vec3(.8,.83,.88),sn);
        float up=above(vCityW); vec3 sky=skyLight(cN,vis)+streetBounce(cN,vis,sunnyGround(vCityW,cN),${kind === 'vehicle' ? 'mix(.12,1.,smoothstep(.1,1.1,up+.5*cN.y))' : 'mix(.55,1.,sat(up*1.6))'}); Lit L=streetLamps(vCityW,cN,cV,max(ro,.08),uPass==0?8:4); vec3 dd=L.d, sp=vec3(0.), dv=vec3(0.); vehicleLamps(vCityW,cN,cV,ro,dv,sp); ${kind === 'vehicle' ? '' : 'dv/=1.+.9*lum(dv); sp*=.2/(1.+.5*lum(sp)); /* wet cloth is no chrome, and whoever sees the street by these lamps is not blinded by a pair of black trousers in them */'} dd+=dv*${kind === 'vehicle' ? '.3' : cabin ? '.6*(1.-uCabin)' : '.6'};${cabin ? ' sp*=1.-uCabin;' : ''} /* a dipped beam stays under the bumper of the car in front */
        vec3 spill=shopSpill(vCityW,cN,up); vec3 I=sky+L.a*.085+shopGlow(vCityW)*.16; float nl=max(dot(cN,uSunDir),0.); vec3 sun=uSun*nl*(nl>0.?sunShadow(vCityW,cN):0.);
        reflectedLight.indirectDiffuse+=dc*I; reflectedLight.directDiffuse+=dc*(dd+spill+sun);
        vec3 H=normalize(uSunDir+cV); reflectedLight.directSpecular+=(L.s+sp)*f0*22.*(1.+cc)+sun*ggx(max(dot(cN,H),0.),max(ro*ro,.02))*.3*f0*8.;
        float nv=max(dot(cN,cV),0.); vec3 R=reflect(-cV,cN); vec3 F=f0+(max(vec3(1.-ro),f0)-f0)*pow(1.-nv,5.); vec3 mir=cityMirror(vCityW,R,vis,ro); reflectedLight.indirectSpecular+=mir*F*(1.-.55*ro);
        if(cc>0.){ float Fc=.04+.96*pow(1.-nv,5.); reflectedLight.indirectSpecular+=cityMirror(vCityW,R,vis,.05)*Fc*cc; }
      }`);
    if (cabin) {
      s.uniforms.uSolid = { value: !m.transparent && m.blending === NormalBlending && !m.alphaToCoverage }; s.fragmentShader = ONE_TEXT + s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n if(uSolid) gl_FragColor.a=2.5;');
      s.vertexShader = s.vertexShader.replace('#include <color_pars_vertex>', WHITE.pars).replace('#include <color_vertex>', WHITE.main);
    }
    // a flag for the temporal pass: this moves
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n').replace('#include <dithering_fragment>', '#include <dithering_fragment>\n #ifdef OPAQUE\n gl_FragColor.a=2.5;\n #endif');
    s.fragmentShader = s.fragmentShader.replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', '');
  };
  const key = m.customProgramCacheKey.bind(m); m.customProgramCacheKey = () => `${key()}|city-${kind}`; m.toneMapped = false; m.needsUpdate = true; return m;
}
