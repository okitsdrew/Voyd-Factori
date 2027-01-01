import { expect, test } from 'vitest';
import type { BeltMemory } from './behaviours/belt';
import type { CrafterMemory } from './behaviours/crafter';
import type { Command } from './commands';
import type { GameState } from './state';
import { at, place, play, sandbox, seconds } from './testHelpers';

/** What the player sees. Ids keep counting up after an undo on purpose, so the counter is left out. */
const visible = ({ nextPieceNumber: _, ...rest }: GameState) => structuredClone(rest);

test('the same commands always give the same game', () => {
  const run = () => {
    const sim = play(sandbox(), place('copperGate', 0, 0), place('apprentice', 0, 1));
    sim.run(33);
    play(sim, place('belt', 1, 0, 1), place('forge', 2, 0));
    sim.run(500);
    return JSON.stringify(sim.state);
  };
  expect(run()).toBe(run());
});

test('undo and redo restore the exact state, money, stock and contents included', () => {
  const sim = sandbox();
  const steps: Command[] = [
    place('copperGate', 0, 0),
    place('forge', 1, 0),
    { type: 'click', floor: 'main', piece: 'p1' },
    { type: 'move', floor: 'main', moves: [{ piece: 'p1', x: 1, y: 0, rotation: 0 }, { piece: 'p2', x: 0, y: 0, rotation: 1 }] },
    { type: 'pickUp', floor: 'main', pieces: ['p1', 'p2'] },
    place('forge', 3, 3),
    { type: 'group', commands: [place('belt', 0, 0, 1), place('belt', 1, 0, 1), place('forge', 2, 0)] },
  ];
  const history: ReturnType<typeof visible>[] = [];
  for (const step of steps) {
    if (step.type !== 'click') history.push(visible(sim.state));
    expect(sim.execute(step)).toBeNull();
  }
  const end = visible(sim.state);
  // The click can't be undone, so states from before it still have its nugget.
  for (const expected of history.slice(2).reverse()) {
    expect(sim.undo()).toBeNull();
    expect(visible(sim.state)).toEqual(expected);
  }
  for (const expected of [...history.slice(3), end]) {
    expect(sim.redo()).toBeNull();
    expect(visible(sim.state)).toEqual(expected);
  }
  expect(sim.redo()).toBe('Nothing to redo.');
});

test('a group is one undo step, and if one part is refused nothing happens', () => {
  const sim = sandbox();
  play(sim, { type: 'group', commands: [place('belt', 0, 0), place('forge', 1, 0)] });
  const before = structuredClone(sim.state);
  expect(sim.execute({ type: 'group', commands: [place('belt', 2, 0), place('vault', 3, 0), place('belt', 1, 0)] })).toContain('already there');
  expect(sim.state).toEqual(before);
  sim.undo();
  expect(sim.state.floors.main!.pieces).toEqual({});
});

test('buying gets dearer, and undo gives back the money and the price', () => {
  const sim = sandbox();
  sim.state.bank = { nugget: 20, ingot: 40 };
  play(sim, place('apprentice', 0, 0), place('apprentice', 1, 0), place('apprentice', 2, 0));
  expect(sim.state.bank).toEqual({ nugget: 5, ingot: 2 });
  expect(sim.execute(place('apprentice', 3, 0))).toBe('Another Apprentice costs 34 copper ingots (you have 2).');
  sim.undo();
  expect(sim.state.bank).toEqual({ nugget: 5, ingot: 25 });
  expect(sim.state.bought).toEqual({ apprentice: 2 });
});

test('picking up is free: the piece goes to stock and its contents to the bank', () => {
  const sim = play(sandbox(), place('forge', 0, 0), place('belt', 1, 0, 1));
  sim.state.bank = {};
  Object.assign(at(sim, 0, 0).memory.crafter as CrafterMemory, { in: { nugget: 7 }, out: { ingot: 2 } });
  sim.run(5); // starts a craft, whose 5 nuggets must come back too
  play(sim, { type: 'pickUp', floor: 'main', pieces: ['p1', 'p2'] });
  expect(sim.state.bank).toEqual({ nugget: 7, ingot: 2 });
  expect(sim.state.delivered).toEqual({});
  expect(sim.state.stock).toEqual({ forge: 1 });
  play(sim, place('forge', 4, 4));
  expect(sim.state.stock).toEqual({});
  expect(sim.state.bank).toEqual({ nugget: 7, ingot: 2 });
});

test('undoing a pick-up never makes items from nothing', () => {
  const sim = play(sandbox(), place('belt', 0, 0));
  sim.state.bank = {};
  (at(sim, 0, 0).memory.belt as BeltMemory).slots[3] = { item: 'nugget', count: 1, from: 2, moved: false };
  play(sim, { type: 'pickUp', floor: 'main', pieces: ['p1'] });
  sim.state.bank = {}; // spent
  sim.undo();
  expect((at(sim, 0, 0).memory.belt as BeltMemory).slots).toEqual([null, null, null, null]);
  expect(sim.state.bank).toEqual({});
});

test('a new action clears redo, but clicking a gate doesn’t', () => {
  const sim = play(sandbox(), place('copperGate', 0, 0), place('belt', 1, 0));
  sim.undo();
  play(sim, { type: 'click', floor: 'main', piece: 'p1' });
  expect(sim.redo()).toBeNull();
  sim.undo();
  play(sim, place('belt', 2, 0));
  expect(sim.redo()).toBe('Nothing to redo.');
});

test('refused commands say why and change nothing', () => {
  const sim = play(sandbox(), place('belt', 0, 0), place('belt', 2, 0));
  sim.state.unlocked = ['belt'];
  const before = structuredClone(sim.state);
  expect(sim.execute(place('belt', 0, 0))).toContain('already there');
  expect(sim.execute(place('belt', -1, 0))).toContain('edge');
  expect(sim.execute(place('belt', 0, 0, 0, 'attic'))).toContain('floor does not exist');
  expect(sim.execute(place('castle', 1, 1))).toContain('no piece called');
  expect(sim.execute(place('forge', 1, 1))).toContain('unlocked');
  expect(sim.execute({ type: 'pickUp', floor: 'main', pieces: ['p1', 'p9'] })).toContain('not there');
  expect(sim.execute({ type: 'click', floor: 'main', piece: 'p1' })).toContain('does nothing');
  const halfBad = [{ piece: 'p1', x: 4, y: 4, rotation: 0 }, { piece: 'p2', x: 99, y: 0, rotation: 0 }] as const;
  expect(sim.execute({ type: 'move', floor: 'main', moves: [...halfBad] })).toContain('edge');
  expect(sim.state).toEqual(before);
});

test('every floor runs, with its own size and grid', () => {
  const sim = sandbox();
  play(sim, { type: 'addFloor', id: 'cellar1', name: 'Cellar', size: { w: 2, h: 3 } });
  for (const floor of ['main', 'cellar1']) play(sim, place('copperGate', 0, 0, 0, floor), place('apprentice', 0, 1, 0, floor), place('vault', 1, 0, 0, floor));
  expect(sim.execute(place('belt', 2, 0, 0, 'cellar1'))).toContain('edge');
  sim.run(seconds(3) + 3);
  expect(sim.state.delivered).toEqual({ nugget: 6 });
});
