/** What this browser can do, found out before anything is fetched. */
export interface Support { /** What is missing, or null when all is well. */ missing: string | null; /** It has WebGL 2, but with too little room to draw a city in: how much, in words. */ cramped: string | null; /** That is because the browser was told to hide what the chip can do. */ shy: boolean; /** What the graphics chip calls itself. */ chip: string; /** Milliseconds it needs today for a fixed piece of work, where that was asked for: see `paceOf`. */ pace: number | null }

/** The chip by name. Firefox says it straight out, and complains about the back door the others need. */
export function chipOf(gl: WebGL2RenderingContext): string {
  const plain = String(gl.getParameter(gl.RENDERER)); if (!/^webkit/i.test(plain)) return plain;
  const info = gl.getExtension('WEBGL_debug_renderer_info'); return info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : plain;
}

/**
 * What London does not fit into. Every real chip has more than this. Firefox with `privacy.resistFingerprinting` (LibreWolf, Mullvad and Tor come with it) owns up to
 * 8 pictures of 2048 at a time whatever is in the machine, and holds us to it: the lamps and the people are drawn, and no houses and no road.
 */
const ROOM = { MAX_TEXTURE_SIZE: 4096, MAX_TEXTURE_IMAGE_UNITS: 16, MAX_VARYING_VECTORS: 15 } as const;
export function crampedBy(limit: (name: keyof typeof ROOM) => number): string | null {
  const short = (Object.keys(ROOM) as (keyof typeof ROOM)[]).filter((k) => limit(k) < ROOM[k]); return short.length ? short.map((k) => `${k} ${limit(k)}, needs ${ROOM[k]}`).join('; ') : null;
}

/**
 * How fast the chip is today, whatever it is called: the shortest of a few goes at the same arithmetic, in milliseconds. An M3 Pro with nothing else to do needs 3, saving
 * power or shared with other programs 10 or more. A slow one is found out with a sixteenth of the work, so that nobody waits longer than a third of a second for the answer.
 */
export function paceOf(gl: WebGL2RenderingContext): number | null {
  const make = (type: number, src: string): WebGLShader => { const s = gl.createShader(type)!; gl.shaderSource(s, `#version 300 es\nprecision highp float;\n${src}`); gl.compileShader(s); return s; }, p = gl.createProgram()!;
  gl.attachShader(p, make(gl.VERTEX_SHADER, 'void main(){ gl_Position=vec4(vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.),0.,1.); }'));
  gl.attachShader(p, make(gl.FRAGMENT_SHADER, 'out vec4 o; void main(){ vec3 p=vec3(gl_FragCoord.xy/512.,.5); for(int i=0;i<1280;i++){ p=fract(p.yzx*vec3(1.13,1.71,1.37)+dot(p,vec3(.31,.17,.43))); } o=vec4(p,1.); }')); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
  const plate = gl.createRenderbuffer(), frame = gl.createFramebuffer(), one = new Uint8Array(4); gl.bindRenderbuffer(gl.RENDERBUFFER, plate); gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, 512, 512); gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, plate); gl.useProgram(p);
  const go = (side: number): number => { const from = performance.now(); gl.viewport(0, 0, side, side); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); return performance.now() - from; };
  // One that has just woken up, or that somebody else is using this very moment, looks slow at first: it gets up to a dozen goes before we believe it.
  go(16); const from = performance.now(), spent = (): number => performance.now() - from; let taste = Infinity; for (let i = 0; i < 12 && (i < 2 || (taste > 1.2 && spent() < 150)); i++) taste = Math.min(taste, go(128)); if (taste > 8) return taste * 16;
  let best = Infinity; for (let i = 0; i < 6 && (i < 2 || spent() < 300); i++) best = Math.min(best, go(512)); return best;
}

/** `time` has the chip timed as well, which takes some thirty milliseconds. */
export function lookUnderTheBonnet(time = false): Support {
  let gl: WebGL2RenderingContext | null = null; try { gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: false }); } catch { /* Then there is none. */ }
  if (!gl) return { missing: 'WebGL 2', cramped: null, shy: false, chip: 'none', pace: null };
  // Safari calls every chip “Apple GPU”, on an old Intel Mac too. Only Apple's own read ASTC pictures.
  const name = chipOf(gl), /* The picture is put together in half floats. Without either of these the page would stay black. */ halves = gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float'), cramped = crampedBy((k) => Number(gl.getParameter(gl[k]))) ?? (halves ? null : 'EXT_color_buffer_float is missing'), chip = /^apple gpu$/i.test(name) && !gl.getExtension('WEBGL_compressed_texture_astc') ? 'Not made by Apple, says Safari' : name; let pace: number | null = null; try { if (time && !cramped) pace = paceOf(gl); } catch { /* Then nobody knows. */ } gl.getExtension('WEBGL_lose_context')?.loseContext(); // the real one needs the room
  return { missing: typeof DecompressionStream === 'undefined' ? 'DecompressionStream' : typeof Worker === 'undefined' ? 'Web Workers' : null, cramped, shy: /^mozilla$/i.test(name), chip, pace };
}
