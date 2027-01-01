import { expect, test } from 'vitest';
import type { BeltMemory, Stack } from './behaviours/belt';
import { cargoPositions, slideProgress } from './flow';
import { statusOf } from './status';
import type { Piece } from './state';
import { at, place, play, sandbox, seconds } from './testHelpers';

const belt = (piece: Piece) => piece.memory.belt as BeltMemory;
const stack = (item = 'nugget'): Stack => ({ item, count: 1, from: 2, moved: false });
const fill = (piece: Piece, item = 'nugget') => (belt(piece).slots = belt(piece).slots.map(() => stack(item)));
const itemsOn = (piece: Piece) => belt(piece).slots.map((slot) => slot?.item ?? null);

test('a full belt delivers 8 items per second', () => {
  const sim = play(sandbox(), ...[0, 1, 2, 3].map((x) => place('belt', x, 0, 1)), place('vault', 4, 0));
  const first = at(sim, 0, 0);
  for (const x of [0, 1, 2, 3]) fill(at(sim, x, 0));
  for (let i = 0; i < seconds(5); i++) {
    sim.run(1);
    belt(first).slots[0] ??= stack();
  }
  expect(sim.state.delivered.nugget).toBe(40);
});

test('an item takes half a second per tile', () => {
  const sim = play(sandbox(), ...[0, 1, 2, 3].map((x) => place('belt', x, 0, 1)), place('vault', 4, 0));
  belt(at(sim, 0, 0)).slots[0] = stack();
  sim.run(seconds(2) - 3);
  expect(sim.state.delivered).toEqual({});
  sim.run(3);
  expect(sim.state.delivered).toEqual({ nugget: 1 });
});

test('items stay in order and wait at a dead end, and the belt says so', () => {
  const sim = play(sandbox(), place('belt', 0, 0, 1), place('belt', 1, 0, 1));
  belt(at(sim, 0, 0)).slots = [stack('ingot'), stack('nugget'), null, null];
  sim.run(seconds(5));
  expect(itemsOn(at(sim, 1, 0))).toEqual([null, null, 'ingot', 'nugget']);
  expect(statusOf(sim.state.floors.main!, at(sim, 1, 0)).text).toContain('points at nothing');
});

test('belts pointing at each other don’t connect', () => {
  const sim = play(sandbox(), place('belt', 0, 0, 1), place('belt', 1, 0, 3));
  fill(at(sim, 0, 0));
  sim.run(seconds(2));
  expect(itemsOn(at(sim, 1, 0))).toEqual([null, null, null, null]);
  expect(statusOf(sim.state.floors.main!, at(sim, 0, 0)).text).toContain('the other way');
});

test('two busy belts joining one take turns', () => {
  const sim = play(sandbox(), place('belt', 1, 1, 1), place('vault', 2, 1), place('belt', 0, 1, 1), place('belt', 1, 0, 2));
  const [behind, side] = [at(sim, 0, 1), at(sim, 1, 0)];
  for (let i = 0; i < seconds(10); i++) {
    fill(behind, 'nugget');
    fill(side, 'ingot');
    sim.run(1);
  }
  const { nugget = 0, ingot = 0 } = sim.state.delivered;
  expect(nugget + ingot).toBeGreaterThanOrEqual(76);
  expect(Math.abs(nugget - ingot)).toBeLessThanOrEqual(1);
});

test('the wrong item at the front jams the belt with the reason, and nothing is lost', () => {
  const sim = play(sandbox(), place('belt', 0, 0, 1), place('forge', 1, 0));
  belt(at(sim, 0, 0)).slots = [null, null, stack('nugget'), stack('ingot')];
  sim.run(seconds(3));
  expect(itemsOn(at(sim, 0, 0))).toEqual([null, null, 'nugget', 'ingot']);
  expect(statusOf(sim.state.floors.main!, at(sim, 0, 0)).text).toBe('Jammed: the Forge can’t use copper ingots.');
});

test('a belt into a side without an input port waits there', () => {
  const sim = play(sandbox(), place('belt', 1, 0, 2), place('forge', 1, 1));
  fill(at(sim, 1, 0));
  sim.run(seconds(1));
  expect(statusOf(sim.state.floors.main!, at(sim, 1, 0)).text).toBe('Jammed: the Forge has no input on this side.');
});

test('a belt backed up by a busy Forge is only waiting, not jammed', () => {
  const sim = play(sandbox(), place('copperGate', 0, 0), place('belt', 1, 0, 1), place('forge', 2, 0), place('vault', 3, 0));
  for (let i = 0; i < seconds(15); i++) {
    sim.execute({ type: 'click', floor: 'main', piece: 'p1' });
    sim.run(1);
  }
  const status = (x: number) => statusOf(sim.state.floors.main!, at(sim, x, 0));
  expect(status(1)).toEqual({ kind: 'waiting', text: 'Waiting: the Forge is full of copper nuggets.' });
  expect(status(0).kind).toBe('waiting');
  expect(status(2).kind).toBe('working');
});

test('a ring of belts keeps turning and keeps every item', () => {
  const sim = play(sandbox(), place('belt', 0, 0, 1), place('belt', 1, 0, 2), place('belt', 1, 1, 3), place('belt', 0, 1, 0));
  fill(at(sim, 0, 0));
  sim.run(seconds(30));
  const all = [at(sim, 0, 0), at(sim, 1, 0), at(sim, 1, 1), at(sim, 0, 1)].flatMap(itemsOn);
  expect(all.filter(Boolean)).toHaveLength(4);
  const before = JSON.stringify(all);
  sim.run(3);
  expect(JSON.stringify([at(sim, 0, 0), at(sim, 1, 0), at(sim, 1, 1), at(sim, 0, 1)].flatMap(itemsOn))).not.toBe(before);
});

test('an item is drawn gliding forward at a steady speed, across belts too', () => {
  const sim = play(sandbox(), ...[0, 1, 2, 3].map((x) => place('belt', x, 0, 1)), place('vault', 4, 0));
  belt(at(sim, 0, 0)).slots[0] = stack();
  const seen: number[] = [];
  for (let tick = 0; tick < 36; tick++) {
    sim.run(1);
    for (const between of [0, 0.25, 0.5, 0.75]) {
      const slide = slideProgress(sim.state.tick, between);
      for (const x of [0, 1, 2, 3]) for (const along of cargoPositions(belt(at(sim, x, 0)), slide)) if (along !== null) seen.push(x + along);
    }
  }
  const moving = seen.filter((where) => where > seen[0]!);
  // 2 tiles per second, drawn 80 times a second.
  for (let i = 1; i < moving.length; i++) expect(moving[i]! - moving[i - 1]!).toBeCloseTo(2 / 80, 6);
  expect(moving.length).toBeGreaterThan(100);
});
