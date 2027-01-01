import { expect, test } from 'vitest';
import { statusOf } from '../status';
import { at, place, play, sandbox, seconds } from '../testHelpers';
import type { CrafterMemory } from './crafter';
import type { GeneratorMemory } from './generator';
import { withPortMoved, withPortSwitched, type PortsMemory } from './ports';

const delivered = (sim: ReturnType<typeof sandbox>) => sim.state.delivered;
const click = (piece: string) => ({ type: 'click', floor: 'main', piece }) as const;

test('a click makes a nugget on the gate’s output, and a full gate refuses', () => {
  const sim = play(sandbox(), place('copperGate', 0, 0));
  for (let i = 0; i < 5; i++) {
    expect(sim.execute(click('p1'))).toBeNull();
    sim.run(4);
  }
  expect((at(sim, 0, 0).memory.generator as GeneratorMemory).out).toEqual({ nugget: 5 });
  expect(sim.execute(click('p1'))).toContain('full');
  expect(delivered(sim)).toEqual({});
  expect(statusOf(sim.state.floors.main!, at(sim, 0, 0)).kind).toBe('blocked');
});

test.each([6, 20])('clicking %i times a second counts as 5, never fewer', (perSecond) => {
  const sim = play(sandbox(), place('copperGate', 0, 0), place('vault', 1, 0));
  let owed = 0;
  for (let i = 0; i < seconds(10); i++) {
    owed += perSecond;
    if (owed >= seconds(1)) {
      sim.execute(click('p1'));
      owed -= seconds(1);
    }
    sim.run(1);
  }
  sim.run(seconds(1));
  expect(delivered(sim).nugget).toBeGreaterThanOrEqual(49);
  expect(delivered(sim).nugget).toBeLessThanOrEqual(51);
});

test('an Apprentice clicks every gate touching its sides once a second', () => {
  const sim = play(sandbox(), place('apprentice', 1, 1), place('copperGate', 2, 1), place('vault', 3, 1), place('copperGate', 1, 2), place('vault', 2, 2));
  play(sim, place('copperGate', 0, 0)); // only a corner touches, so it gets nothing
  sim.run(seconds(10) + 3);
  expect(delivered(sim)).toEqual({ nugget: 20 });
});

test('a forge makes one ingot from 5 nuggets every 2 seconds, without a gap between', () => {
  const sim = play(sandbox(), place('forge', 1, 0), place('vault', 2, 0));
  const forge = at(sim, 1, 0).memory.crafter as CrafterMemory;
  forge.in = { nugget: 50 };
  sim.run(seconds(20) + 5);
  expect(delivered(sim)).toEqual({ ingot: 10 });
});

test('a forge with a blocked output stops, says why and keeps what it has', () => {
  const sim = play(sandbox(), place('forge', 1, 0));
  const forge = at(sim, 1, 0).memory.crafter as CrafterMemory;
  forge.in = { nugget: 40 };
  sim.run(seconds(60));
  expect(forge).toEqual({ in: { nugget: 15 }, out: { ingot: 5 }, craft: null });
  expect(statusOf(sim.state.floors.main!, at(sim, 1, 0)).text).toContain('output full');
});

test('a forge says how many nuggets it is waiting for', () => {
  const sim = play(sandbox(), place('forge', 1, 0));
  (at(sim, 1, 0).memory.crafter as CrafterMemory).in = { nugget: 4 };
  sim.run(1);
  expect(statusOf(sim.state.floors.main!, at(sim, 1, 0)).text).toBe('Waiting: needs 1 copper nugget.');
});

test('ports can move, swap and switch off, and never share a side', () => {
  const sim = play(sandbox(), place('forge', 1, 1), place('vault', 1, 0));
  const ports = () => at(sim, 1, 1).memory.ports as PortsMemory;
  const set = (next: PortsMemory) => sim.execute({ type: 'setPorts', floor: 'main', piece: 'p1', ports: next });
  const out = { group: 'out', index: 0 } as const;
  expect(set(withPortMoved(ports(), out, 0))).toBeNull();
  (at(sim, 1, 1).memory.crafter as CrafterMemory).out = { ingot: 1 };
  sim.run(3);
  expect(delivered(sim)).toEqual({ ingot: 1 });

  set(withPortMoved(ports(), out, 3));
  expect(ports()).toEqual({ in: [{ edge: 0, on: true }], out: [{ edge: 3, on: true }] });
  set(withPortSwitched(ports(), out));
  expect(ports().out[0]!.on).toBe(false);
  sim.undo();
  expect(ports().out[0]!.on).toBe(true);

  const shared = { in: [{ edge: 3, on: true }], out: [{ edge: 3, on: true }] };
  expect(set(shared)).toContain('Only one port');
  expect(set({ in: [], out: [{ edge: 3, on: true }] })).toContain('gain or lose');
  expect(set({ ...shared, in: [{ edge: 4, on: true }] })).toContain('exist');
});
