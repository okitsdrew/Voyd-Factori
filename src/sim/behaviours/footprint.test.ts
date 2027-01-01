import { expect, test } from 'vitest';
import { coveredTiles, whyItDoesNotFit } from './footprint';
import { createFloor } from '../state';

test('turning a 2×1 piece sideways makes it cover 1×2', () => {
  const spot = { kind: 'testSlab', x: 1, y: 1 };
  expect(coveredTiles({ ...spot, rotation: 0 })).toEqual([{ x: 1, y: 1 }, { x: 2, y: 1 }]);
  expect(coveredTiles({ ...spot, rotation: 1 })).toEqual([{ x: 1, y: 1 }, { x: 1, y: 2 }]);
});

test('a piece must fit fully on the floor', () => {
  const floor = createFloor('f', { w: 3, h: 2 });
  expect(whyItDoesNotFit(floor, { kind: 'testSlab', x: 1, y: 0, rotation: 0 })).toBeNull();
  expect(whyItDoesNotFit(floor, { kind: 'testSlab', x: 2, y: 0, rotation: 0 })).toContain('edge');
  expect(whyItDoesNotFit(floor, { kind: 'testSlab', x: 0.5, y: 0, rotation: 0 })).toContain('edge');
});
