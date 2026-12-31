import { BoxGeometry, BufferAttribute, BufferGeometry, Color, DepthTexture, HalfFloatType, Mesh, NoToneMapping, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, UnsignedIntType, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget } from 'three';
import type { Clock, WeatherPreset, WeatherState } from '../../../contracts/sim';
import type { Quality } from '../../contracts';
import { computeEnv, skyState } from '../../sky/atmosphere';
import { SKY_FN, SKY_UNIFORMS, SkyDome, skyUniforms } from '../../sky/dome';
import { newEnv } from '../../sky/env';
import { Precip } from '../../sky/precip';
import { PRESETS } from '../../sky/presets';
import { Rng } from '../kit/rng';

const LAMPS = 6, LIGHT = /* glsl */`
uniform vec3 uLamp[${LAMPS}]; uniform vec3 uLampCol;
vec3 lightAtPoint(vec3 p){ vec3 s=vec3(0.); for(int i=0;i<${LAMPS};i++){ vec3 d=uLamp[i]-p; float q=dot(d,d); s+=uLampCol*49./(q+.25)*smoothstep(-.35,.5,d.y/sqrt(q)); } return s; }
`;
/** ACES as most games fit it (Hill), then sRGB. */
const OUT = /* glsl */`
uniform sampler2D tC; varying vec2 vU;
void main(){ vec3 c=texture2D(tC,vU).rgb/.6; c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c; c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081); c=clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);
  gl_FragColor=vec4(mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)),1.); }`;

async function sheet(q: URLSearchParams): Promise<object> {
  const list = q.get('sheet')!.split('~'), cols = Number(q.get('cols') ?? 3), box = document.createElement('div'); box.style.cssText = `position:fixed;inset:0;display:grid;gap:2px;background:#000;grid-template-columns:repeat(${cols},1fr);grid-auto-rows:1fr`; document.body.append(box);
  await Promise.all(list.map(async (s) => {
    const p = new URLSearchParams(q), f = document.createElement('iframe'), tag = document.createElement('div'), cell = document.createElement('div'); p.delete('sheet'); for (const e of s.split(',')) { const [k, v] = e.split('='); p.set(k, v); } p.set('freeze', '1');
    cell.style.cssText = 'position:relative'; f.style.cssText = 'border:0;width:100%;height:100%;display:block'; tag.style.cssText = 'position:absolute;left:4px;bottom:3px;font:11px monospace;color:#fff;text-shadow:0 0 3px #000,0 0 3px #000'; tag.textContent = s.replaceAll(',', ' '); f.src = `?${p}`; cell.append(f, tag); box.append(cell);
    for (;;) { if ((f.contentWindow as unknown as { __bl?: { ready: boolean } } | null)?.__bl?.ready) return; await new Promise((ok) => setTimeout(ok, 50)); }
  }));
  return { views: list.length };
}

/**
 * Judge the sky, the light and the weather on plain boxes:
 * `?lab=sky-lab&month=11&day=15&time=23:40&weather=rain&az=250&el=6&fov=55`. `az` is a compass heading. Any WeatherState number can be set by name
 * (`&cloud=.5&lightning=1`). `sheet=month=5,time=15:00~month=11,time=23:40,weather=rain` puts many views in one picture, `cols=` across. `lamps=0`, `boxes=0`, `approx=1` (the cheap sky), `t=` start time, `freeze=1`, `speed=` metres per second, `ev=` stops, `bench=1`.
 */
export async function run(canvas: HTMLCanvasElement, q: URLSearchParams): Promise<object> {
  if (q.has('sheet')) return sheet(q);
  const num = (k: string, d: number): number => (q.has(k) ? Number(q.get(k)) : d), [hh, mm] = (q.get('time') ?? '12:00').split(':').map(Number);
  const clock: Clock = { month: num('month', 6), day: num('day', 15), weekday: 3, minutes: hh * 60 + (mm || 0), rate: 4 }, w: WeatherState = { ...PRESETS[(q.get('weather') ?? 'clear') as WeatherPreset] };
  for (const k of Object.keys(w) as (keyof WeatherState)[]) if (k !== 'preset' && q.has(k)) w[k] = num(k, 0);
  const W = innerWidth, H = innerHeight, r = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); r.setPixelRatio(1); r.setSize(W, H, false); r.toneMapping = NoToneMapping; r.autoClear = false;
  const env = newEnv(); computeEnv(clock, w, env); env.exposure *= 2 ** num('ev', 0);
  // `look=moon` or `look=sun` aims there, `el` and `az` then shift it.
  const at = skyState(env), aim = q.get('look') === 'moon' ? at.moon : q.get('look') === 'sun' ? at.sun : null, A = num('az', 0) * Math.PI / 180 + (aim ? Math.atan2(aim.x, -aim.z) : 0), E = num('el', aim ? 0 : 6) * Math.PI / 180 + (aim ? Math.asin(aim.y) : 0), cam = new PerspectiveCamera(num('fov', 55), W / H, .1, 6000); cam.position.set(0, num('eye', 1.6), 0);
  cam.lookAt(Math.sin(A) * Math.cos(E), cam.position.y + Math.sin(E), -Math.cos(A) * Math.cos(E)); cam.updateMatrixWorld();
  // Boxes stand in front of the camera wherever it looks: `s` to the right, `f` ahead.
  const put = (s: number, f: number): [number, number] => [Math.cos(A) * s + Math.sin(A) * f, Math.sin(A) * s - Math.cos(A) * f];
  const lamps = ([[-5.2, 11], [5.6, 24], [-5.2, 38], [5.6, 54], [-5.2, 72], [5.6, 92]] as const).map(([s, f]) => { const [x, z] = put(s, f); return new Vector3(x, 7, z); });
  const lampCol = new Color(1.12, .97, .72), light: Record<string, { value: unknown }> = { uLamp: { value: lamps }, uLampCol: { value: new Color() } };
  const scene = new Scene(), dome = new SkyDome(num('steps', 28)); scene.add(dome.mesh);
  if (q.get('approx') === '1') { const m = dome.mesh.material; m.fragmentShader = m.fragmentShader.replace('max(skyFull(normalize(vD)),0.)', 'skyApprox(normalize(vD))'); m.needsUpdate = true; }
  const boxes: { c: Vector3; h: Vector3 }[] = [], shade = { value: [] as Vector3[] }, half = { value: [] as Vector3[] };
  const surf = (albedo: [number, number, number], ground: boolean, glow = 0): ShaderMaterial => new ShaderMaterial({
    uniforms: { ...skyUniforms, ...light, uAlb: { value: new Color(...albedo) }, uGlow: { value: glow }, uUp: { value: new Color() }, uSideL: { value: new Color() }, uSunSide: { value: new Color() }, uSunL: { value: new Color() }, uSunD: { value: env.sunDir }, uHz: { value: new Color() }, uFog: { value: new Vector2() }, uWet: { value: w.wet }, uSnow: { value: w.snowCover }, uBC: shade, uBH: half, uTurn: { value: new Vector2(Math.sin(A), -Math.cos(A)) } },
    defines: { GROUND: ground ? 1 : 0 },
    vertexShader: 'varying vec3 vP; varying vec3 vN; void main(){ vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `${SKY_UNIFORMS}${SKY_FN}${LIGHT}
      varying vec3 vP; varying vec3 vN; uniform vec3 uAlb,uUp,uSideL,uSunSide,uSunL,uSunD,uHz; uniform float uGlow,uWet,uSnow; uniform vec2 uFog,uTurn; uniform vec3 uBC[NB], uBH[NB];
      vec3 turn(vec3 p){ return vec3(dot(p.xz,vec2(-uTurn.y,uTurn.x)),p.y,-dot(p.xz,uTurn)); }
      float hid(vec3 o,vec3 d){ o=turn(o); d=turn(d); for(int i=0;i<NB;i++){ vec3 k=1./d, n=k*(o-uBC[i]), e=abs(k)*uBH[i], a=-n-e, b=-n+e; float t0=max(max(a.x,a.y),a.z), t1=min(min(b.x,b.y),b.z); if(t0<t1&&t1>.02) return 0.; } return 1.; }
      void main(){ vec3 n=normalize(vN), v=normalize(vP-cameraPosition), a=uAlb; float u=n.y;
        #if GROUND
          vec2 g=vec2(dot(vP.xz,vec2(-uTurn.y,uTurn.x)),dot(vP.xz,uTurn)); float kerb=step(4.3,abs(g.x)); a=mix(a,vec3(.2,.19,.17),kerb); a=mix(a,vec3(.62),step(abs(g.x),.06)*step(.5,fract(g.y/6.))); a*=.85+.3*texture2D(tSkyNoise,vP.xz/7.).g;
        #endif
        a=mix(a,vec3(.8,.82,.85),uSnow*smoothstep(.4,.8,u)); float wet=uWet*max(0.,u); a*=1.-.45*wet;
        vec3 sideL=uSideL+uSunSide*max(0.,dot(n.xz,uSkySunXZ)), E=u>0.?mix(sideL,uUp,u):sideL*(1.+.6*u); if(uSunL.g>0.) E+=uSunL*max(0.,dot(n,uSunD))*hid(vP+n*.02,uSunD);
        float g0=texture2D(tSkyNoise,vP.xz/2.3).b; vec3 c=vec3(0.); for(int i=0;i<${LAMPS};i++){ vec3 d=uLamp[i]-vP; float q=dot(d,d); E+=uLampCol*49./(q+.25)*max(0.,dot(n,d)/sqrt(q)); vec3 rv=reflect(v,n), dn=d/sqrt(q); float ha=cross(vec3(normalize(rv.xz),0.),vec3(normalize(dn.xz),0.)).z, up=rv.y-dn.y; c+=uLampCol*wet*step(0.,dot(rv.xz,dn.xz))*exp(-ha*ha*2600.*(.6+g0))*exp(-up*up*(up>0.?70.:26.))*.55*(.55+g0); }
        c+=a*E+uGlow*uLampCol; vec3 rv=reflect(v,n); rv.y=abs(rv.y); float F=.02+.98*pow(1.-max(0.,-dot(v,n)),5.); c+=skyApprox(rv)*F*mix(.12,.85,wet)*hid(vP+n*.02,rv);
        float D=distance(vP,cameraPosition), y0=max(0.,cameraPosition.y), y1=max(0.,vP.y), dy=abs(y1-y0), m=dy<.5?exp(-y0/uFog.y):uFog.y*abs(exp(-y0/uFog.y)-exp(-y1/uFog.y))/dy; gl_FragColor=vec4(mix(skyHaze(v),c,exp(-uFog.x*D*m)),0.); }`.replaceAll('NB', '32'),
  });
  const mats: ShaderMaterial[] = [], add = (s: number, f: number, wx: number, h: number, wz: number, alb: [number, number, number], y = 0, glow = 0): void => {
    const [x, z] = put(s, f), m = surf(alb, false, glow), b = new Mesh(new BoxGeometry(wx, h, wz), m); b.position.set(x, y + h / 2, z); b.rotation.y = -A; scene.add(b); mats.push(m);
    if (boxes.length < 32 && !glow) boxes.push({ c: new Vector3(s, y + h / 2, -f), h: new Vector3(wx, h, wz).multiplyScalar(.5) });
  };
  const rng = new Rng(5), brick: [number, number, number][] = [[.2, .15, .09], [.3, .11, .065], [.55, .52, .45], [.62, .6, .55], [.35, .34, .31], [.24, .18, .11]];
  if (q.get('boxes') !== '0') {
    add(-2.2, 8, .8, .8, .8, [.18, .18, .18]); add(2.1, 9, .5, 1.6, .5, [.42, .02, .015]); add(3.3, 12, 1.8, 1.45, 4.3, [.03, .05, .12]); add(-3.4, 14, .4, 1.75, .4, [.75, .75, .74]); add(-3.6, 19, 1.9, 1.5, 4.4, [.55, .55, .55]);
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const h = rng.r(9, 17), wd = rng.r(8, 11); add(s * (7 + wd / 2 + (i > 4 ? rng.r(0, 3) : 0)), 14 + i * 13 + (s > 0 ? 9 : 0), wd, h, 11.5, rng.pick(brick)); }
    for (let i = 0; i < 26; i++) add(rng.r(-900, 900), rng.r(320, 1500), rng.r(20, 60), rng.r(18, 60) + (rng.chance(.25) ? rng.r(40, 150) : 0), rng.r(20, 60), rng.pick(brick));
  }
  while (boxes.length < 32) boxes.push({ c: new Vector3(0, -99, 0), h: new Vector3(.1, .1, .1) }); shade.value = boxes.map((b) => b.c); half.value = boxes.map((b) => b.h);
  for (const l of lamps) { const s = Math.cos(A) * l.x + Math.sin(A) * l.z, f = Math.sin(A) * l.x - Math.cos(A) * l.z; add(s, f, .09, 7, .09, [.02, .02, .02]); add(s, f, .5, .1, .26, [.8, .8, .8], 6.95, 12); }
  const gm = surf([.075, .075, .078], true), floor = new Mesh(new PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), gm); scene.add(floor); mats.push(gm);
  const target = (d: boolean): WebGLRenderTarget => { const t = new WebGLRenderTarget(W, H, { type: HalfFloatType, depthBuffer: d }); if (d) t.depthTexture = new DepthTexture(W, H, UnsignedIntType); return t; }, one = target(true), two = target(false);
  const shared: Record<string, { value: unknown }> = { ...light, tDepth: { value: one.depthTexture }, uNear: { value: cam.near }, uFar: { value: cam.far }, uRes: { value: new Vector2(W, H) } }, rain = new Precip((q.get('q') ?? 'high') as Quality, shared, LIGHT), wetScene = new Scene(); wetScene.add(rain.group);
  const flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1), tri = new BufferGeometry(); tri.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const VS = 'varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
  const pass = (fs: string, t: WebGLRenderTarget): Scene => { const s = new Scene(), m = new Mesh(tri, new ShaderMaterial({ uniforms: { tC: { value: t.texture } }, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false })); m.frustumCulled = false; s.add(m); return s; };
  const copy = pass('uniform sampler2D tC; varying vec2 vU; void main(){ gl_FragColor=texture2D(tC,vU); }', one), out = pass(OUT, two);
  let time = num('t', 40), last = performance.now(); const speed = num('speed', 0), on = q.get('lamps') === '0' ? 0 : 1;
  const draw = (dt: number): void => {
    time += dt; cam.position.x += Math.sin(A) * speed * dt; cam.position.z -= Math.cos(A) * speed * dt; cam.updateMatrixWorld(); dome.update(env, w, time, cam); rain.update({ dt, time }, w, env, cam, 0); (light.uLampCol.value as Color).copy(lampCol).multiplyScalar(env.exposure * env.lamps * on);
    for (const m of mats) { const u = m.uniforms, e = env.exposure; u.uUp.value.copy(env.skyUp).multiplyScalar(e); u.uSideL.value.copy(env.skySide).multiplyScalar(e); u.uSunSide.value.copy(env.skySun).multiplyScalar(e); u.uSunL.value.copy(env.sun).multiplyScalar(e); u.uHz.value.copy(env.haze).multiplyScalar(e); u.uFog.value.set(env.fog, env.fogHeight); }
    r.setRenderTarget(one); r.clear(); r.render(scene, cam); r.setRenderTarget(two); r.render(copy, flat); r.render(wetScene, cam); r.setRenderTarget(null); r.render(out, flat);
  };
  for (let i = 0; i < 12; i++) draw(1 / 60);
  const bench: Record<string, number> = {};
  if (q.get('bench') === '1') { const px = new Uint8Array(4), gl = r.getContext(), timeIt = (n: number): number => { draw(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const t0 = performance.now(); for (let i = 0; i < n; i++) draw(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return Math.round((performance.now() - t0) / n * 100) / 100; };
    bench.all = timeIt(60); dome.mesh.visible = false; bench.noSky = timeIt(60); dome.mesh.visible = true; rain.group.visible = false; bench.noRain = timeIt(60); rain.group.visible = true; }
  if (q.get('freeze') !== '1') r.setAnimationLoop(() => { const n = performance.now(); draw(Math.min(.05, (n - last) / 1000)); last = n; });
  const s = skyState(env), f = (c: Color): string => [c.r, c.g, c.b].map((v) => (v * env.exposure).toFixed(3)).join(' ');
  return { sunAlt: +s.sunAlt.toFixed(1), sunAz: Math.round(Math.atan2(s.sun.x, -s.sun.z) * 180 / Math.PI + 360) % 360, moonAlt: +s.moonAlt.toFixed(1), moonAz: Math.round(Math.atan2(s.moon.x, -s.moon.z) * 180 / Math.PI + 360) % 360, moonLit: +s.moonLit.toFixed(2), exposure: +env.exposure.toPrecision(3), lamps: +env.lamps.toFixed(2), night: +env.night.toFixed(2), fog: +env.fog.toFixed(5), picture: { sun: f(env.sun), up: f(env.skyUp), side: f(env.skySide), haze: f(env.haze), hi: f(s.cloudHi) }, bench };
}
