import { expect, test } from 'vitest';
import { directionTo, edgeAt, edgeCount, rotatedSize } from './grid';

test('on a 1×1 shape, an edge is a direction that turns with the shape', () => {
  expect(edgeAt({ w: 1, h: 1 }, 1, 0)).toEqual({ tile: { x: 0, y: 0 }, direction: 1 });
  expect(edgeAt({ w: 1, h: 1 }, 1, 3)).toEqual({ tile: { x: 0, y: 0 }, direction: 0 });
});

test('edges of bigger shapes turn with them and stay on the outside', () => {
  const size = { w: 2, h: 1 };
  expect(edgeCount(size)).toBe(6);
  expect(edgeAt(size, 2, 0)).toEqual({ tile: { x: 1, y: 0 }, direction: 1 });
  // A quarter turn clockwise: the right end now points down.
  expect(edgeAt(size, 2, 1)).toEqual({ tile: { x: 0, y: 1 }, direction: 2 });
  for (const rotation of [0, 1, 2, 3] as const) {
    const { w, h } = rotatedSize(size, rotation);
    const seen = new Set<string>();
    for (let edge = 0; edge < 6; edge++) {
      const { tile, direction } = edgeAt(size, edge, rotation);
      expect(tile.x >= 0 && tile.y >= 0 && tile.x < w && tile.y < h).toBe(true);
      seen.add(`${tile.x},${tile.y},${direction}`);
    }
    expect(seen.size).toBe(6);
  }
});

test('directionTo only knows side neighbours', () => {
  expect(directionTo({ x: 1, y: 1 }, { x: 0, y: 1 })).toBe(3);
  expect(directionTo({ x: 1, y: 1 }, { x: 2, y: 2 })).toBeNull();
});
