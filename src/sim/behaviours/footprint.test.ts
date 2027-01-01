import { expect, test } from 'vitest';
import { createFloor } from '../state';
import { at, place, play, sandbox } from '../testHelpers';
import { neighboursOf, whyItDoesNotFit } from './footprint';

test('a piece must stand on a whole tile of the floor', () => {
  const floor = createFloor('f', { w: 3, h: 2 });
  const spot = { kind: 'forge', y: 0, rotation: 0 } as const;
  expect(whyItDoesNotFit(floor, { ...spot, x: 2 })).toBeNull();
  expect(whyItDoesNotFit(floor, { ...spot, x: 3 })).toContain('edge');
  expect(whyItDoesNotFit(floor, { ...spot, x: 0.5 })).toContain('edge');
});

test('neighbours share a side, not a corner', () => {
  const sim = play(sandbox(), place('forge', 1, 1), place('vault', 2, 1), place('vault', 2, 2));
  expect(neighboursOf(sim.state.floors.main!, at(sim, 1, 1))).toEqual([at(sim, 2, 1)]);
});
