import { expect, test } from 'vitest';
import { LAYOUTS } from '../data/layouts';
import { QUEST_DEFS } from '../data/quests';
import { beltCapacity, planFor } from './calc';
import { gameFromLayout } from './layouts';
import { Simulation } from './Simulation';
import { at, place, play, sandbox, seconds } from './testHelpers';

test('1 ingot per second needs 2 Forges and 5 touching sides, as BALANCE.md says', () => {
  const plan = planFor('ingot', 1);
  expect(plan).toMatchObject({ maker: 'forge', machines: 2, belts: 1 / 8 });
  expect(plan.inputs).toMatchObject([{ maker: 'copperGate', rate: 5, clicks: { perSecond: 5, touches: 5 }, belts: 5 / 8 }]);
  expect(beltCapacity()).toBe(8);
});

test('a real factory runs at the rate the calculator gives', () => {
  // One Apprentice touching two gates: 2 touches, which is 2 nuggets per second.
  const sim = play(
    sandbox(),
    place('copperGate', 0, 0, 1),
    place('apprentice', 1, 0),
    place('copperGate', 2, 0, 1),
    ...[0, 1, 2, 3].map((x) => place('belt', x, 1, 1)),
    place('belt', 4, 1, 2),
    place('forge', 4, 2, 1),
    place('vault', 4, 3),
  );
  expect(at(sim, 4, 2).kind).toBe('forge');
  sim.run(seconds(30));
  const before = sim.state.delivered.ingot ?? 0;
  sim.run(seconds(100));
  const measured = (sim.state.delivered.ingot! - before) / 100;
  expect(planFor('ingot', measured).inputs[0]!.clicks!.touches).toBeCloseTo(2, 1);
});

test('the copper goal factory fits on the starting floor and finishes the last quest', () => {
  const state = gameFromLayout(LAYOUTS.copperGoal!);
  state.quest.done = QUEST_DEFS.length - 1;
  const sim = new Simulation(state);
  sim.run(seconds(20));
  const before = sim.state.delivered.ingot!;
  sim.run(seconds(70));
  expect(sim.state.delivered.ingot! - before).toBe(70);
  expect(sim.state.quest.done).toBe(QUEST_DEFS.length);
});
