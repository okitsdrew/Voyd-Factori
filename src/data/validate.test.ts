import { expect, test } from 'vitest';
import { PIECE_DEFS, type PieceDef } from './pieces';
import { findPieceProblems } from './validate';

test('the real data is valid', () => {
  expect(findPieceProblems(PIECE_DEFS)).toEqual([]);
});

test('every mistake is listed by name', () => {
  const bad = {
    oops: { name: 'Oops', footprint: [0, 1], placeholderColor: 'red', behaviours: { pulse: { everySeconds: 0 }, dance: {} } },
  } as unknown as Record<string, PieceDef>;
  expect(findPieceProblems(bad)).toEqual([
    'Piece "oops": footprint must be whole numbers above 0.',
    'Piece "oops": placeholderColor must look like #aabbcc.',
    'Piece "oops": pulse.everySeconds must be more than 0.',
    'Piece "oops": there is no behaviour called "dance".',
  ]);
});
