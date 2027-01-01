import { expect, test } from 'vitest';
import type { Command } from './commands';
import { Simulation } from './Simulation';
import type { GameState } from './state';

const place = (x: number, y = 0, kind = 'testBlock', floor = 'main'): Command => ({ type: 'place', floor, kind, x, y, rotation: 0 });
/** What the player sees. Ids keep counting up after an undo on purpose, so the counter is left out. */
const visible = ({ floors }: GameState) => structuredClone(floors);

test('the same commands always give the same game', () => {
  const play = () => {
    const sim = new Simulation();
    sim.execute(place(0));
    sim.run(33);
    sim.execute(place(1, 1, 'testSlab'));
    sim.run(50);
    return JSON.stringify(sim.state);
  };
  expect(play()).toBe(play());
});

test('undo and redo restore the exact state, piece contents included', () => {
  const sim = new Simulation();
  const steps: Command[] = [
    place(0),
    place(1),
    { type: 'move', floor: 'main', moves: [{ piece: 'p1', x: 1, y: 0, rotation: 0 }, { piece: 'p2', x: 0, y: 0, rotation: 1 }] },
    { type: 'pickUp', floor: 'main', pieces: ['p1', 'p2'] },
  ];
  const history = [visible(sim.state)];
  for (const step of steps) {
    expect(sim.execute(step)).toBeNull();
    history.push(visible(sim.state));
  }
  for (const expected of history.slice(0, -1).reverse()) {
    expect(sim.undo()).toBeNull();
    expect(sim.state.floors).toEqual(expected);
  }
  expect(sim.undo()).toBe('Nothing to undo.');
  for (const expected of history.slice(1)) {
    expect(sim.redo()).toBeNull();
    expect(sim.state.floors).toEqual(expected);
  }
  expect(sim.redo()).toBe('Nothing to redo.');
});

test('undoing a pick-up brings back the contents it had', () => {
  const sim = new Simulation();
  sim.execute(place(0));
  sim.run(7);
  sim.execute({ type: 'pickUp', floor: 'main', pieces: ['p1'] });
  sim.run(5);
  sim.undo();
  expect(sim.state.floors.main?.pieces.p1?.memory).toEqual({ pulse: { ticksSincePulse: 7 } });
});

test('a new action clears redo', () => {
  const sim = new Simulation();
  sim.execute(place(0));
  sim.undo();
  sim.execute(place(1));
  expect(sim.redo()).toBe('Nothing to redo.');
});

test('refused commands say why and change nothing', () => {
  const sim = new Simulation();
  sim.execute(place(0));
  sim.execute(place(2));
  const before = JSON.stringify(sim.state);
  expect(sim.execute(place(0))).toContain('already there');
  expect(sim.execute(place(-1))).toContain('edge');
  expect(sim.execute(place(0, 0, 'testBlock', 'attic'))).toContain('floor does not exist');
  expect(sim.execute(place(1, 1, 'castle'))).toContain('no piece called');
  expect(sim.execute({ type: 'pickUp', floor: 'main', pieces: ['p1', 'p9'] })).toContain('not there');
  const halfBad = [{ piece: 'p1', x: 4, y: 4, rotation: 0 }, { piece: 'p2', x: 99, y: 0, rotation: 0 }] as const;
  expect(sim.execute({ type: 'move', floor: 'main', moves: [...halfBad] })).toContain('edge');
  expect(JSON.stringify(sim.state.floors.main?.grid)).toBe(JSON.stringify(JSON.parse(before).floors.main.grid));
  expect(sim.state).toEqual(JSON.parse(before));
});

test('every floor runs, with its own size and grid', () => {
  const sim = new Simulation();
  expect(sim.execute({ type: 'addFloor', id: 'cellar1', name: 'Cellar', size: { w: 2, h: 3 } })).toBeNull();
  sim.execute(place(0));
  sim.execute(place(0, 0, 'testBlock', 'cellar1'));
  expect(sim.execute(place(2, 0, 'testBlock', 'cellar1'))).toContain('edge');
  const pulsed: string[] = [];
  sim.events.on('pulse', ({ floor }) => pulsed.push(floor));
  sim.run(20);
  expect(pulsed).toEqual(['main', 'cellar1']);
});
