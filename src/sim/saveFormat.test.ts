import { expect, test } from 'vitest';
import { migrations, parseGameState } from './saveFormat';
import { Simulation } from './Simulation';
import { place, play, sandbox } from './testHelpers';

function playedGame() {
  const sim = play(
    sandbox(),
    { type: 'addFloor', id: 'cellar1', name: 'Cellar', size: { w: 4, h: 4 } },
    place('forge', 2, 3),
    place('belt', 1, 3, 1),
    place('copperGate', 0, 3),
    place('apprentice', 0, 2),
    place('vault', 0, 0, 1, 'cellar1'),
  );
  sim.run(247);
  return sim.state;
}

test('a saved game loads back identical and carries on the same', () => {
  const state = playedGame();
  const loaded = parseGameState(JSON.parse(JSON.stringify(state)));
  expect(loaded).toEqual(state);
  const [a, b] = [new Simulation(state), new Simulation(loaded)];
  a.run(100);
  b.run(100);
  expect(b.state).toEqual(a.state);
});

test.each<[string, (state: any) => void]>([
  ['no main floor', (s) => delete s.floors.main],
  ['an unknown piece', (s) => (s.floors.main.pieces.p1.kind = 'castle')],
  ['a piece off the edge', (s) => (s.floors.main.pieces.p1.x = 50)],
  ['a fractional clock', (s) => (s.tick = 1.5)],
  ['missing piece contents', (s) => (s.floors.main.pieces.p1.memory = {})],
  ['an unknown item in the bank', (s) => (s.bank.cheese = 3)],
  ['less than nothing in the bank', (s) => (s.bank.nugget = -3)],
  ['a quest that does not exist', (s) => (s.quest.done = 99)],
  ['a counter that would reuse ids', (s) => (s.nextPieceNumber = 1)],
])('refuses a save with %s', (_name, breakIt) => {
  const raw = JSON.parse(JSON.stringify(playedGame()));
  breakIt(raw);
  expect(() => parseGameState(raw)).toThrow(/save/);
});

test.each([[0, 1], [1, 1], [2, 2], [5, 5]])('a version 3 save on quest %i moves to quest %i', (before, after) => {
  const old = playedGame();
  old.quest.done = before;
  expect(parseGameState(migrations[4]!(migrations[3]!(old))).quest.done).toBe(after);
});

test('a version 2 save still opens', () => {
  const { hand: _, ...old } = playedGame();
  expect(parseGameState(migrations[4]!(migrations[3]!(migrations[2]!(old)))).hand).toEqual({ readyAt: 0, waiting: null, clicks: 0 });
});
