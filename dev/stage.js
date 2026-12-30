// A photographic stage for the workshop: a CC0 street panorama as light, reflections and backdrop, with the
// cab's shadow and wet-road mirror laid over its ground, seen through a camera with a real lens and print curve.
// Workshop only; the game has its own city.
import * as T from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// h is the height the panorama was shot from. foot is the line where the ground meets anything upright, as pairs of
// (turn, drop) fractions of the picture, read off it by eye. With it the ground lies flat and the houses, walls and
// parked cars stand up, so the camera may step away from the spot the panorama was shot from.
// sun is the direct part of the light, measured from the original file; direct is its share of the light on the road.
export const PLACES = {
  terrace: { file:'urban_street_04', h:1.5, exposure:1, sun:{ dir:[.705,.49,.512], light:[8.8,7.9,5.9] }, direct:.42, foot:[
    0,.521, .0425,.521, .043,.70, .06,.73, .082,.755, .09,.715, .142,.715, .15,.74, .165,.735, .1775,.70, .178,.524, .205,.53, .22,.533,
    .25,.54, .2618,.541, .262,.5595, .2652,.5595, .2654,.541, .305,.538, .35,.543, .37,.547, .38,.552, .40,.5575, .412,.5575, .42,.555,
    .44,.552, .47,.546, .485,.5435, .511,.5395, .512,.527, .5345,.527, .535,.5435, .537,.5435, .5375,.528, .551,.528, .56,.523, .58,.518,
    .60,.5195, .605,.514, .613,.51, .62,.508, .63,.5005, .64,.505, .651,.508, .66,.5125, .665,.5165, .668,.5235, .686,.5235, .69,.531,
    .705,.539, .717,.54, .718,.546, .74,.551, .745,.56, .765,.557, .7725,.553, .773,.535, .79,.5385, .81,.5435, .85,.545, .87,.547,
    .89,.5475, .915,.5425, .93,.5365, .9305,.521, .9505,.521, .951,.5415, .9525,.5415, .953,.521, 1,.521] },
  square: { file:'rathaus', h:1.6, exposure:.5, balance:[.80,1,1.5], direct:0, foot:[
    0,.516, .0232,.517, .0233,.536, .04,.536, .0402,.517, .05,.521, .08,.523, .10,.52, .103,.516, .147,.516, .148,.521, .18,.5255, .198,.525,
    .1985,.5145, .2158,.514, .216,.537, .2205,.537, .2207,.514, .2234,.514, .2235,.5215, .228,.5215, .229,.5145, .2534,.516, .2536,.552,
    .2725,.552, .2727,.515, .3003,.511, .3005,.5185, .303,.5185, .3032,.514, .35,.511, .375,.511, .3776,.513, .3778,.5185, .3825,.5185,
    .3827,.512, .40,.511, .4478,.512, .448,.5185, .4535,.5185, .4537,.512, .47,.511, .50,.513, .5224,.517, .5226,.537, .5375,.537, .5377,.517,
    .56,.5205, .58,.5225, .62,.524, .66,.522, .6875,.52, .70,.517, .7163,.517, .7165,.537, .7285,.537, .7287,.516, .75,.513, .77,.51,
    .8003,.511, .8005,.5185, .803,.5185, .8032,.509, .83,.507, .8528,.506, .853,.518, .8595,.518, .8597,.505, .87,.5025, .88,.5025,
    .9053,.505, .9055,.5185, .9125,.5185, .9127,.506, .93,.511, .9473,.512, .9475,.519, .951,.519, .9512,.513, .975,.515, 1,.516] },
};

// Pictures. look is the part of the panorama behind the cab, or ahead the part it is driving towards. The camera stands
// where the panorama was shot unless from puts that spot elsewhere (x, z in cab space).
export const SHOTS = {
  front34: { place:'terrace', look:.655, cam:[-4.75,1.5,-6.6], at:[.12,.86,-.1], fov:29, steer:-.2 },
  rear34: { place:'terrace', look:.60, cam:[4.6,1.62,6.9], at:[-.1,.9,.15], fov:28, steer:0 },
  side: { place:'terrace', look:.86, cam:[-8.9,1.32,.05], at:[0,.95,.05], fov:31, steer:0, from:[-5.3,0] },
  front: { place:'terrace', look:.62, cam:[-.35,1.42,-9.2], at:[0,.93,0], fov:20, steer:0 },
  driver: { place:'terrace', ahead:.632, angle:'driver', steer:0, from:[2.1,-.1], focus:30, blur:.12, ev:2.1 },
  'night-rain': { place:'square', look:.09, cam:[-4.6,1.42,-6.7], at:[.1,.84,-.1], fov:30, steer:-.2, night:1, rain:1 },
};

// The print: three's AgX curve is flat on purpose. A photograph has a firmer toe and a little more colour.
T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',
  `vec3 CustomToneMapping( vec3 color ) {
    vec3 d = pow( max( AgXToneMapping( color ), 0. ), vec3( 1. / 2.2 ) );
    d = mix( d, d * d * ( 3. - 2. * d ), .62 );
    d = mix( vec3( dot( d, vec3( .2126, .7152, .0722 ) ) ), d, 1.16 );
    return pow( max( d, 0. ), vec3( 2.2 ) );
  }`);

const quad = new FullScreenQuad();
const flat = 'varying vec2 at; void main(){ at=uv; gl_Position=vec4(position.xy,0.,1.); }';
function paint(renderer, target, material) {
  const tone = renderer.toneMapping;
  if (target) renderer.toneMapping = T.NoToneMapping;
  quad.material = material;
  renderer.setRenderTarget(target); quad.render(renderer); renderer.setRenderTarget(null);
  renderer.toneMapping = tone;
}
const pass = (fragmentShader, uniforms) => new T.ShaderMaterial({ uniforms, fragmentShader, vertexShader:flat, depthTest:false, depthWrite:false });

/** Ground out to the foot of whatever stands there, then that thing as an upright wall, then sky. */
function surroundings(p, yaw) {
  const N = 1440, G = 40, U = 60, at = [], index = [];
  const drop = u => {
    u -= Math.floor(u);
    let i = 0; while (i < p.foot.length - 4 && p.foot[i+2] <= u) i += 2;
    const [u0,v0,u1,v1] = p.foot.slice(i, i+4);
    return v0 + (v1-v0) * Math.min(1, Math.max(0, (u-u0)/(u1-u0)));
  };
  for (let i=0; i<=N; i++) {
    const a = (i/N-.5)*2*Math.PI, c = Math.cos(a), s = Math.sin(a);
    const r = Math.min(110, p.h / Math.tan((drop(i/N+yaw/360)-.5)*Math.PI));
    for (let j=0; j<=G; j++) { const q = r*(j/G)**1.6; at.push(q*c, -p.h, q*s); }
    const low = -Math.atan2(p.h, r);
    for (let j=0; j<=U; j++) {
      const e = low + (Math.PI/2-low)*j/U, k = Math.min(r/Math.max(Math.cos(e),1e-4), r*2.2);
      at.push(k*Math.cos(e)*c, k*Math.sin(e), k*Math.cos(e)*s);
    }
  }
  const w = G+U+2;
  for (let i=0; i<N; i++) for (let j=0; j<w-1; j++) { const a = i*w+j; index.push(a,a+1,a+w, a+1,a+w+1,a+w); }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(at,3)); g.setIndex(index);
  return g;
}

export async function setStage({ renderer, scene, camera, place, look=.5, ahead, from, wet=0, blur=1, focus, exposure=1, rain=0 }) {
  const p = PLACES[place], [cx,cz] = from ?? [camera.position.x, camera.position.z];
  const yaw = 360*(ahead === undefined ? look - Math.atan2(-cz,-cx)/(2*Math.PI) - .5 : ahead - .25);
  const map = await new T.TextureLoader().loadAsync('/dev/stage/' + p.file + '.webp');
  map.colorSpace = T.NoColorSpace; map.generateMipmaps = false; map.minFilter = T.LinearFilter;
  const { width, height } = map.image;
  const pano = new T.WebGLRenderTarget(width, height, { type:T.HalfFloatType, wrapS:T.RepeatWrapping, generateMipmaps:false, depthBuffer:false });
  const unpack = pass(`varying vec2 at; uniform sampler2D map; uniform float yaw; uniform vec3 gain;
    void main(){ vec3 e = min(pow(texture2D(map, vec2(fract(at.x + yaw), at.y)).rgb, vec3(2.2)), .9955);
      gl_FragColor = vec4(gain * e/(1.-e), 1.); }`, { map:{ value:map }, yaw:{ value:yaw/360 }, gain:{ value:new T.Vector3(...p.balance ?? [1,1,1]).multiplyScalar(p.exposure*exposure) } });
  paint(renderer, pano, unpack); unpack.dispose(); map.dispose();

  const geometry = surroundings(p, yaw);
  // lens is the width of the aperture in metres. A blurred point is as wide as its cone of light where it lands.
  const material = new T.ShaderMaterial({ depthWrite:false, side:T.DoubleSide,
    uniforms:{ pano:{ value:pano.texture }, lens:{ value:0 }, focus:{ value:7 } },
    vertexShader:'varying vec3 d; varying vec3 w; void main(){ d=position; vec4 q=modelMatrix*vec4(position,1.); w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }',
    fragmentShader:`varying vec3 d; varying vec3 w; uniform sampler2D pano; uniform float lens, focus;
      vec3 see(vec3 q){ q=normalize(q); return textureLod(pano, vec2(atan(q.z,q.x)*.15915494+.5, asin(clamp(q.y,-1.,1.))*.31830989+.5), 0.).rgb; }
      void main(){
        float r = .5*lens*abs(1./focus - 1./distance(cameraPosition,w));
        vec3 n = normalize(d), a = normalize(cross(n, vec3(0.,1.,.001))), b = cross(n,a), c = see(n);
        float k = 1.;
        if (r > .0004) for (int i=0;i<72;i++){ float f = float(i)+.5, s = sqrt(f/72.)*r, t = f*2.399963;
          c += see(n + a*s*cos(t) + b*s*sin(t)); k += 1.; }
        gl_FragColor = vec4(c/k,1.);
      }` });
  const backdrop = new T.Mesh(geometry, material);
  backdrop.position.set(cx, p.h, cz); backdrop.renderOrder = -10; backdrop.frustumCulled = false;

  // The cab mirrors the street from where it stands, not from where the panorama was shot.
  const pmrem = new T.PMREMGenerator(renderer), around = new T.Scene();
  around.add(backdrop); around.updateMatrixWorld();
  const env = pmrem.fromScene(around, 0, .05, 400, { size:1024, position:new T.Vector3(0,1.05,0) });
  pmrem.dispose();
  scene.environment = env.texture; scene.environmentIntensity = 1; scene.background = null; scene.fog = null;
  scene.add(backdrop);
  material.uniforms.lens.value = .062*blur;
  material.uniforms.focus.value = focus ?? camera.position.distanceTo(new T.Vector3(0,.9,-1));

  // The panorama already holds the sky's light. Only the sun is added, so that it can cast.
  if (p.sun) {
    const [r,g,b] = p.sun.light, m = Math.max(r,g,b);
    const sun = new T.DirectionalLight(new T.Color(r/m,g/m,b/m), m*p.exposure*exposure*.62);
    sun.position.fromArray(p.sun.dir).applyAxisAngle(new T.Vector3(0,1,0), yaw*Math.PI/180).multiplyScalar(12);
    sun.castShadow = true; sun.shadow.mapSize.set(2048,2048); sun.shadow.radius = 5;
    Object.assign(sun.shadow.camera, { left:-5, right:5, top:5, bottom:-5, near:1, far:26 });
    sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
    scene.add(sun, sun.target);
    const catcher = new T.Mesh(new T.PlaneGeometry(40,40).rotateX(-Math.PI/2), new T.ShadowMaterial({ opacity:p.direct, depthWrite:false }));
    catcher.receiveShadow = true; catcher.position.y = .004; catcher.renderOrder = -4; scene.add(catcher);
  }
  const mirror = wet > 0 ? puddles(renderer, scene, wet) : undefined;
  if (rain) scene.add(drizzle(rain));
  const film = new Film(renderer);
  return { backdrop, env, focus:v => { material.uniforms.focus.value = v; }, resize:(w,h) => film.resize(w,h),
    render(camera) { mirror?.(camera); film.shoot(scene, camera); } };
}

/** Half-float picture, glare from anything brighter than paper white, print curve, vignette and grain. */
class Film {
  constructor(renderer) {
    this.renderer = renderer;
    const target = extra => new T.WebGLRenderTarget(1, 1, { type:T.HalfFloatType, ...extra });
    this.frame = target({ samples:4 });
    this.glare = [0,1,2,3,4].map(() => [target({ depthBuffer:false }), target({ depthBuffer:false })]);
    this.bright = pass(`varying vec2 at; uniform sampler2D map; uniform vec2 px;
      void main(){ vec3 c = vec3(0.);
        for (int i=-1;i<=1;i+=2) for (int j=-1;j<=1;j+=2) c += min(texture2D(map, at+px*vec2(i,j)).rgb, 60.);
        c *= .25; float l = max(c.r,max(c.g,c.b)); gl_FragColor = vec4(c*smoothstep(.8,3.2,l),1.); }`, { map:{ value:null }, px:{ value:new T.Vector2() } });
    this.blur = pass(`varying vec2 at; uniform sampler2D map; uniform vec2 px;
      void main(){ vec3 c = vec3(0.); float k = 0.; for (int i=-7;i<=7;i++){ float g = exp(-float(i*i)/18.); c += g*texture2D(map, at+px*float(i)).rgb; k += g; }
        gl_FragColor = vec4(c/k,1.); }`, { map:{ value:null }, px:{ value:new T.Vector2() } });
    this.print = pass(`varying vec2 at; uniform sampler2D map, g0, g1, g2, g3, g4; uniform float seed;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7))+seed)*43758.5453); }
      void main(){
        vec3 c = texture2D(map,at).rgb;
        c += .10*texture2D(g0,at).rgb + .055*texture2D(g1,at).rgb + .035*texture2D(g2,at).rgb + .022*texture2D(g3,at).rgb + .014*texture2D(g4,at).rgb;
        vec2 q = at-.5; c *= 1.-.42*dot(q,q);
        gl_FragColor = vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += (h(gl_FragCoord.xy)+h(gl_FragCoord.xy+17.)-1.)*.021;
      }`, { map:{ value:null }, seed:{ value:3 }, ...Object.fromEntries([0,1,2,3,4].map(i => ['g'+i, { value:this.glare[i][0].texture }])) });
    this.resize(innerWidth, innerHeight);
  }
  resize(w, h) {
    const k = this.renderer.getPixelRatio();
    this.frame.setSize(w*k, h*k);
    this.glare.forEach((pair,i) => pair.forEach(t => t.setSize(Math.max(1,w*k >> i+2), Math.max(1,h*k >> i+2))));
  }
  shoot(scene, camera) {
    const r = this.renderer;
    r.setRenderTarget(this.frame); r.render(scene, camera); r.setRenderTarget(null);
    let from = this.frame.texture;
    this.glare.forEach(([a,b],i) => {
      const m = i ? this.blur : this.bright;
      if (!i) { m.uniforms.map.value = from; m.uniforms.px.value.set(1/this.frame.width, 1/this.frame.height); paint(r, a, m); from = a.texture; }
      const u = this.blur.uniforms;
      u.map.value = from; u.px.value.set(1/b.width, 0); paint(r, b, this.blur);
      u.map.value = b.texture; u.px.value.set(0, 1/a.height); paint(r, a, this.blur);
      from = a.texture;
    });
    this.print.uniforms.map.value = this.frame.texture;
    paint(r, null, this.print);
  }
}

/** Planar reflection of the cab on wet ground: it hides the lamps the photograph mirrors there and adds its own image. */
function puddles(renderer, scene, wet) {
  const rt = new T.WebGLRenderTarget(1600, 900, { type:T.HalfFloatType, samples:4, generateMipmaps:true, minFilter:T.LinearMipmapLinearFilter });
  const eye = new T.PerspectiveCamera(), matrix = new T.Matrix4();
  const m = new T.ShaderMaterial({ transparent:true, depthWrite:false, premultipliedAlpha:true,
    uniforms:{ mirror:{ value:rt.texture }, matrix:{ value:matrix }, wet:{ value:wet } },
    vertexShader:'uniform mat4 matrix; varying vec4 m; varying vec3 w; void main(){ vec4 q=modelMatrix*vec4(position,1.); w=q.xyz; m=matrix*q; gl_Position=projectionMatrix*viewMatrix*q; }',
    fragmentShader:`uniform sampler2D mirror; uniform float wet; varying vec4 m; varying vec3 w;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){
        vec2 uv = m.xy/m.w; vec3 v = normalize(cameraPosition-w);
        float pool = smoothstep(.50,.68, .55*n2(w.xz*.55)+.3*n2(w.xz*1.6+7.)+.15*n2(w.xz*5.));
        float rough = mix(1.,.16,pool);
        vec2 grit = vec2(n2(w.xz*170.)-.5, n2(w.xz*170.+31.)-.5);
        vec4 c = vec4(0.); float k = 0.;
        for (int i=0;i<26;i++){ float f=(float(i)+h(gl_FragCoord.xy+float(i)))/26.-.5;
          float g = exp(-f*f*7.);
          vec2 o = vec2(grit.x*.012 + (h(gl_FragCoord.yx+float(i)*3.)-.5)*.014, f*.13 + grit.y*.025)*rough;
          c += g*textureLod(mirror, uv+o, rough*1.8); k += g; }
        c /= k;
        float F = .02 + .98*pow(1.-max(v.y,0.),5.);
        float a = clamp(F*mix(1.3,2.,pool)*wet, 0., 1.) * smoothstep(12.,6.,length(w.xz));
        gl_FragColor = vec4(c.rgb*a, c.a*min(1.,a*2.6));
      }` });
  const plane = new T.Mesh(new T.PlaneGeometry(26,26).rotateX(-Math.PI/2), m);
  plane.position.y = .006; plane.renderOrder = -3; scene.add(plane);
  const clear = new T.Color();
  return camera => {
    eye.copy(camera, false);
    camera.updateMatrixWorld();
    const p = new T.Vector3().setFromMatrixPosition(camera.matrixWorld), d = new T.Vector3(), up = new T.Vector3(0,1,0);
    camera.getWorldDirection(d); up.applyQuaternion(camera.getWorldQuaternion(new T.Quaternion()));
    p.y *= -1; d.y *= -1; up.y *= -1;
    eye.position.copy(p); eye.up.copy(up); eye.lookAt(p.clone().add(d)); eye.scale.set(1,1,1);
    eye.projectionMatrix.copy(camera.projectionMatrix); eye.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    eye.updateMatrixWorld();
    matrix.set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    const hidden = scene.children.filter(o => (o.renderOrder < 0 || o.name === 'Rain') && o.visible); hidden.forEach(o => o.visible = false);
    renderer.getClearColor(clear); const alpha = renderer.getClearAlpha(), shadow = renderer.shadowMap.autoUpdate;
    renderer.setClearColor(0,0); renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, eye); renderer.setRenderTarget(null);
    renderer.setClearColor(clear, alpha); renderer.shadowMap.autoUpdate = shadow;
    hidden.forEach(o => o.visible = true);
  };
}

/** Falling rain, frozen at a sixtieth of a second. Each streak is lit by the street behind it. */
function drizzle(amount) {
  const n = Math.round(2600*amount), at = [], end = [], tone = [];
  const rng = (s => () => (s = s*16807 % 2147483647)/2147483647)(77);
  for (let i=0; i<n; i++) {
    const x = (rng()-.5)*13, y = rng()*4.2, z = (rng()-.5)*15, l = .09+.07*rng(), t = .35+.65*rng();
    for (const [e,s] of [[0,-1],[0,1],[1,1],[0,-1],[1,1],[1,-1]]) { at.push(x+.012*e, y+l*e, z); end.push(s); tone.push(t*(e ? .25 : 1)); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(at,3));
  g.setAttribute('side', new T.Float32BufferAttribute(end,1)); g.setAttribute('tone', new T.Float32BufferAttribute(tone,1));
  const m = new T.ShaderMaterial({ transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    vertexShader:`attribute float side, tone; varying float k; varying vec2 q; void main(){ vec4 v = viewMatrix*vec4(position,1.);
      float w = max(.0011, -v.z*.00042); v.x += side*w; q = vec2(side,0.); k = tone*min(1.,.0011/w)*smoothstep(1.2,3.5,-v.z); gl_Position = projectionMatrix*v; }`,
    fragmentShader:'varying float k; varying vec2 q; void main(){ gl_FragColor = vec4(vec3(1.,.93,.80)*.40*k*(1.-q.x*q.x),1.); }' });
  const o = new T.Mesh(g, m); o.name = 'Rain'; o.frustumCulled = false; o.renderOrder = 20;
  return o;
}
