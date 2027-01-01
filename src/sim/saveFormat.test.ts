import { expect, test } from 'vitest';
import { parseGameState } from './saveFormat';
import { Simulation } from './Simulation';

function playedGame() {
  const sim = new Simulation();
  sim.execute({ type: 'addFloor', id: 'cellar1', name: 'Cellar', size: { w: 4, h: 4 } });
  sim.execute({ type: 'place', floor: 'main', kind: 'testBlock', x: 2, y: 3, rotation: 0 });
  sim.execute({ type: 'place', floor: 'cellar1', kind: 'testSlab', x: 0, y: 0, rotation: 1 });
  sim.run(47);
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
  ['a counter that would reuse ids', (s) => (s.nextPieceNumber = 1)],
])('refuses a save with %s', (_name, breakIt) => {
  const raw = JSON.parse(JSON.stringify(playedGame()));
  breakIt(raw);
  expect(() => parseGameState(raw)).toThrow(/save/);
});
