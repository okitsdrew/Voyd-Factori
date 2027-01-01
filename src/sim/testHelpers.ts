import { simConfig } from '../config/sim';
import type { Rotation } from '../core/grid';
import { pieces } from '../data/pieces';
import type { Command } from './commands';
import { Simulation } from './Simulation';
import { emptyGame, MAIN_FLOOR, type Piece } from './state';

/** A 5×5 game with nothing on it, everything unlocked and plenty to spend. For tests. */
export function sandbox(): Simulation {
  const state = emptyGame({ w: 5, h: 5 });
  state.unlocked = pieces.all().map(([id]) => id);
  state.bank = { nugget: 10_000, ingot: 10_000 };
  return new Simulation(state);
}

export function place(kind: string, x: number, y: number, rotation: Rotation = 0, floor = MAIN_FLOOR): Command {
  return { type: 'place', floor, kind, x, y, rotation };
}

/** Runs commands that must all work. */
export function play(sim: Simulation, ...commands: Command[]): Simulation {
  for (const command of commands) {
    const problem = sim.execute(command);
    if (problem) throw new Error(problem);
  }
  return sim;
}

export function at(sim: Simulation, x: number, y: number): Piece {
  const { grid, size, pieces: all } = sim.state.floors[MAIN_FLOOR]!;
  return all[grid[y * size.w + x]!]!;
}

export const seconds = (count: number) => count * simConfig.ticksPerSecond;
