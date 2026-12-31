import type { IUniform, Material, WebGLRenderer } from 'three';

/** One name of a shader, as three.js holds it for each program. `sent` and `mark`: which list it was given last, and in which state. */
interface Slot { id: string; addr: WebGLUniformLocation; setValue(gl: WebGL2RenderingContext, v: unknown, textures: unknown): void; sent?: object; mark?: number }
interface Uniforms { upload(gl: WebGL2RenderingContext, seq: Slot[], values: Record<string, IUniform & { needsUpdate?: boolean }>, textures: unknown): void; steady?: true }
/** A list as plain numbers. `mark` goes up when they change, `turn` is when we last looked. */
interface Flat { data: Float32Array; mark: number; turn: number }
type Part = number | { toArray(to: Float32Array, at: number): unknown };

/** Lists that all materials share, and the numbers in one entry: the lamps of vehicles, the three shadow maps, what walls and rooms are made of, the floodlights of landmarks. Nobody may change them while a scene is being drawn. */
const SHARED: Record<string, number> = { uDyn: 4, uShMat: 16, uLayer: 4, uRoomLeast: 1, lmLamps: 4, lmBeams: 4, lmColours: 3, lmRooms: 1 };

/** The renderer that is drawing now. A level chosen in the settings brings a new one, which counts its scenes from the beginning. */ let now: { gl: unknown; info: WebGLRenderer['info'] } | null = null;
const scratch = new Float32Array(16), flats = new WeakMap<object, Flat>();

/** The list as it is, looked at once for each scene that is drawn. */
function look(list: Part[], each: number, turn: number): Flat {
  let f = flats.get(list); if (!f) flats.set(list, (f = { data: new Float32Array(list.length * each).fill(NaN), mark: 0, turn: -1 })); if (f.turn === turn) return f; f.turn = turn; const { data } = f; let moved = false;
  for (let i = 0; i < list.length; i++) { const p = list[i]!, at = i * each; if (typeof p === 'number') scratch[0] = p; else p.toArray(scratch, 0); for (let k = 0; k < each; k++) if (data[at + k] !== scratch[k]) { data[at + k] = scratch[k]!; moved = true; } }
  if (moved) f.mark++; return f;
}

/** Say which renderer draws from here on, before its first picture. */
export function follow(r: WebGLRenderer): void { now = { gl: r.getContext(), info: r.info }; }
/**
 * three.js sends every list again each time it changes from one material to the next, and writes it out afresh: some three hundred times for one picture, and nearly always what the
 * program had already. From here on a list is written out once for each scene that is drawn, and goes only to programs that do not have it as it is now. `m` has just been drawn
 * with: then its program is finished, and can be asked where three.js keeps this without waiting for the driver.
 */
export function steady(r: WebGLRenderer, m: Material): void {
  const used = (r.properties.get(m) as { currentProgram?: { getUniforms(): object } }).currentProgram, all = used?.getUniforms().constructor as unknown as Uniforms | undefined; if (!all?.upload || all.steady) return; all.steady = true;
  all.upload = (gl, seq, values, textures) => {
    for (let i = 0, n = seq.length; i < n; i++) {
      const u = seq[i]!, v = values[u.id]!; if (v.needsUpdate === false) continue; const each = SHARED[u.id];
      if (each === undefined || gl !== now?.gl) { u.setValue(gl, v.value, textures); continue; }
      const f = look(v.value as Part[], each, now.info.render.frame); if (u.sent === f && u.mark === f.mark) continue; u.sent = f; u.mark = f.mark; u.setValue(gl, f.data, textures);
    }
  };
}
