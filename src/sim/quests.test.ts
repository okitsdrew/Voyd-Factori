import { expect, test } from 'vitest';
import { QUEST_DEFS } from '../data/quests';
import { Simulation } from './Simulation';
import { emptyGame, newGame } from './state';
import { place, play, seconds } from './testHelpers';

/** A game on the last quest, fed by hand. */
function overtime() {
  const state = emptyGame();
  state.quest.done = QUEST_DEFS.findIndex(({ id }) => id === 'overtime');
  return new Simulation(state);
}
const isDone = (sim: Simulation) => sim.state.quest.done === QUEST_DEFS.length;
const feed = (sim: Simulation, perSecond: number, forSeconds: number) => {
  let owed = 0;
  for (let i = 0; i < seconds(forSeconds); i++) {
    owed += perSecond / seconds(1);
    const whole = Math.floor(owed + 1e-9);
    owed -= whole;
    sim.state.delivered.ingot = (sim.state.delivered.ingot ?? 0) + whole;
    sim.run(1);
  }
};

test('a new player can follow the tutorial to the first Apprentice', () => {
  const sim = new Simulation(newGame());
  const gate = Object.values(sim.state.floors.main!.pieces).find(({ kind }) => kind === 'copperGate')!;
  const clickFor = (count: number) => {
    for (let i = 0; i < count; i++) {
      play(sim, { type: 'click', floor: 'main', piece: gate.id });
      sim.run(5);
    }
    sim.run(seconds(3));
  };
  clickFor(2);
  expect(sim.state.quest.done).toBe(0);
  clickFor(1);
  expect(sim.state.quest.done).toBe(1);
  expect(sim.state.delivered).toEqual({}); // the starting belt stops short of the Vault
  play(sim, place('belt', 3, 1, 1));
  expect(sim.execute(place('apprentice', 0, 2))).toContain('unlocked');
  clickFor(11);
  expect(sim.state.quest.done).toBe(1);
  clickFor(1);
  expect(sim.state.quest.done).toBe(2);
  expect(sim.state.unlocked).toContain('apprentice');
  play(sim, place('apprentice', 0, 2));
  sim.run(1);
  expect(sim.state.unlocked).toContain('forge');
});

test('keeping the pace for the whole time finishes the quest', () => {
  const sim = overtime();
  feed(sim, 1, 59);
  expect(isDone(sim)).toBe(false);
  feed(sim, 1, 5);
  expect(isDone(sim)).toBe(true);
});

test('a burst that was stored up doesn’t count as a steady pace', () => {
  const sim = overtime();
  sim.state.delivered.ingot = 500;
  sim.run(seconds(70));
  expect(isDone(sim)).toBe(false);
});

test('a factory that is a little too slow never finishes', () => {
  const sim = overtime();
  feed(sim, 0.9, 300);
  expect(isDone(sim)).toBe(false);
});
