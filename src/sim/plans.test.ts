import { expect, test } from 'vitest';
import type { PortsMemory } from './behaviours/ports';
import { extendPath, planBelts } from './planBelts';
import { planMove } from './planMove';
import { at, place, play, sandbox } from './testHelpers';

const floorOf = (sim: ReturnType<typeof sandbox>) => sim.state.floors.main!;

test('dropping a piece on another swaps them', () => {
  const sim = play(sandbox(), place('forge', 0, 0, 1), place('vault', 3, 2));
  expect(planMove(floorOf(sim), ['p1'], { x: 3, y: 2 })).toEqual([
    { piece: 'p1', x: 3, y: 2, rotation: 1 },
    { piece: 'p2', x: 0, y: 0, rotation: 0 },
  ]);
  expect(planMove(floorOf(sim), ['p1'], { x: -1, y: 0 })).toBeNull();
});

test('a row pushed one tile makes the piece ahead jump behind it', () => {
  const sim = play(sandbox(), place('belt', 0, 0), place('belt', 1, 0), place('belt', 2, 0), place('vault', 3, 0));
  const moves = planMove(floorOf(sim), ['p1', 'p2', 'p3'], { x: 1, y: 0 })!;
  expect(moves.map(({ piece, x }) => [piece, x])).toEqual([['p1', 1], ['p2', 2], ['p3', 3], ['p4', 0]]);
  play(sim, { type: 'move', floor: 'main', moves });
});

test('a piece can turn while it’s carried, or on the spot', () => {
  const sim = play(sandbox(), place('belt', 0, 0, 3));
  expect(planMove(floorOf(sim), ['p1'], { x: 0, y: 0 }, 1)).toEqual([{ piece: 'p1', x: 0, y: 0, rotation: 0 }]);
});

test('painting a line makes belts that follow it, and machine ports move to meet it', () => {
  const sim = play(sandbox(), place('copperGate', 0, 0), place('forge', 2, 2));
  const path = [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]].map(([x, y]) => ({ x: x!, y: y! }));
  play(sim, { type: 'group', commands: planBelts('main', floorOf(sim), path, 'belt', 0) });
  expect([at(sim, 0, 1).rotation, at(sim, 0, 2).rotation, at(sim, 1, 2).rotation]).toEqual([2, 1, 1]);
  expect((at(sim, 0, 0).memory.ports as PortsMemory).out[0]!.edge).toBe(2);
  sim.undo();
  expect(Object.keys(floorOf(sim).pieces)).toHaveLength(2);
  expect((at(sim, 0, 0).memory.ports as PortsMemory).out[0]!.edge).toBe(1);
});

test('painting never moves a port that is already connected', () => {
  const sim = play(sandbox(), place('copperGate', 0, 0), place('vault', 1, 0));
  const path = [{ x: 0, y: 0 }, { x: 0, y: 1 }];
  const kinds = planBelts('main', floorOf(sim), path, 'belt', 0).map(({ type }) => type);
  expect(kinds).toEqual(['place']);
});

test('painting over belts turns them, and ending on a belt joins it', () => {
  const sim = play(sandbox(), place('belt', 1, 0, 0), place('belt', 2, 0, 2));
  const path = [0, 1, 2].map((x) => ({ x, y: 0 }));
  play(sim, { type: 'group', commands: planBelts('main', floorOf(sim), path, 'belt', 0) });
  expect([0, 1, 2].map((x) => at(sim, x, 0).rotation)).toEqual([1, 1, 2]);
});

test('a drawn line fills in skipped tiles and shortens when you go back', () => {
  const line = extendPath([{ x: 0, y: 0 }], { x: 2, y: 1 });
  expect(line).toEqual([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 1 }]);
  expect(extendPath(line, { x: 1, y: 0 })).toEqual([{ x: 0, y: 0 }, { x: 1, y: 0 }]);
});
