import { expect, test } from 'vitest';
import { PIECE_DEFS, priceOf } from './pieces';
import { findDataProblems, GAME_DATA, type GameData } from './validate';

test('the real data is valid', () => {
  expect(findDataProblems(GAME_DATA)).toEqual([]);
});

test('every mistake is listed by name', () => {
  const bad = {
    ...GAME_DATA,
    pieces: {
      ...GAME_DATA.pieces,
      oops: {
        name: 'Oops',
        footprint: [0, 1],
        placeholderColor: 'red',
        behaviours: { helper: { clicksPerSecond: 0 }, dance: {}, crafter: { recipes: ['soup'], inputCrafts: 1, outputBuffer: 1 } },
      },
    },
    quests: [{ id: 'q', title: '', text: '', goal: { type: 'deliver', item: 'cheese', count: 1 }, unlocks: ['castle'] }],
  } as unknown as GameData;
  expect(findDataProblems(bad)).toEqual([
    'Piece "oops": footprint must be whole numbers above 0.',
    'Piece "oops": placeholderColor must look like #aabbcc.',
    'Piece "oops": helper.clicksPerSecond must be more than 0.',
    'Piece "oops": there is no behaviour called "dance".',
    'Piece "oops": there is no recipe called "soup".',
    'Quest "q": there is no item called "cheese".',
    'Quest "q": there is no piece called "castle".',
  ]);
});

test('prices are the ones agreed in BALANCE.md', () => {
  const prices = (kind: string) => [0, 1, 2, 3].map((bought) => priceOf(PIECE_DEFS[kind]!.price!, bought));
  expect(prices('apprentice')).toEqual([{ nugget: 15 }, { ingot: 15 }, { ingot: 23 }, { ingot: 34 }]);
  expect(prices('forge')).toEqual([{ nugget: 30 }, { ingot: 30 }, { ingot: 45 }, { ingot: 68 }]);
  expect(prices('copperGate').slice(0, 3)).toEqual([{ ingot: 15 }, { ingot: 23 }, { ingot: 34 }]);
  expect(prices('vault').slice(0, 3)).toEqual([{ ingot: 10 }, { ingot: 15 }, { ingot: 23 }]);
});
