declare module 'three/addons/libs/meshopt_simplifier.module.js' {
  export const MeshoptSimplifier: {
    ready: Promise<void>;
    simplify(
      indices: Uint16Array,
      positions: Float32Array,
      stride: number,
      count: number,
      tolerance: number,
      flags?: string[]
    ): [Uint16Array, number];
    simplifySloppy(
      indices: Uint16Array,
      positions: Float32Array,
      stride: number,
      locks: null,
      count: number,
      tolerance: number
    ): [Uint16Array, number];
  };
}
