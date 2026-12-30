/** The cab, in metres and kilograms, measured from `public/models/vehicles/cab-0.glb`. The cab state's x, z is the middle of the box. */
export const CAB = {
  length: 4.88, width: 1.89, height: 1.9, mass: 2350,
  /** Axles, metres ahead of the middle. */ front: 1.49, rear: -1.5, wheelbase: 2.99, track: 1.606,
  /** Tyre radius and width. */ wheel: 0.351, tyreWidth: 0.226,
  /** Centre of gravity above the ground. Low for a tall cab: the battery is under the floor. */ cg: 0.6,
} as const;
/** Kerb to kerb turning circles in metres, measured to the outside of the outer front tyre. */
export const TURNING_CIRCLE = { normal: 10.8, savoy: 7.6 } as const;
/** Steering angle at the middle of the front axle that gives a kerb to kerb circle. */
export const lockFor = (circle: number): number => {
  const outer = circle / 2 - CAB.tyreWidth / 2, rear = Math.sqrt(outer * outer - CAB.wheelbase * CAB.wheelbase) - CAB.track / 2;
  return Math.atan(CAB.wheelbase / rear);
};
