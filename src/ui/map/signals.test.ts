import { expect, it } from 'vitest';
import type { RoadGraph, SignalColour } from '../../contracts';
import { simLike } from '../sample';
import { lightAhead } from './signals';

const graph = {
  edges: [{ lanes: [0] }],
  lanes: [{
    pts: Float32Array.from([0, 0, 0, 0, 0, -15]),
    links: [
      { signal: 0, phases: [0, 1], cab: true, turn: 'straight' },
      { signal: 0, phases: [1], cab: true, turn: 'right' },
    ],
  }],
} as unknown as RoadGraph;
const approach = (a: SignalColour, b: SignalColour) => ({
  ...simLike({ edge: 0, x: 0, z: 0, heading: 0 }), signal: (_group: number, phase: number) => phase === 0 ? a : b,
});
it('labels a light only on approach, when every turn agrees', () => {
  expect(lightAhead(graph, approach('red', 'red'))).toBe('red');
  expect(lightAhead(graph, approach('red', 'green'))).toBe('green');
  expect(lightAhead(graph, approach('green', 'red'))).toBeNull();
  const cab = approach('red', 'amber');
  expect(lightAhead(graph, cab)).toBe('amber');
  cab.cab.z = -20;
  expect(lightAhead(graph, cab)).toBeNull();
  cab.cab.z = 40;
  expect(lightAhead(graph, cab)).toBeNull();
  cab.cab.z = 0;
  cab.cab.heading = Math.PI;
  expect(lightAhead(graph, cab)).toBeNull();
});
