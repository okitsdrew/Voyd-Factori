import { floorConfig } from '../config/floors';
import type { Counts } from '../core/counts';
import type { Rotation, Size } from '../core/grid';
import { STARTING_PIECES } from '../data/quests';
import { createMemory } from './behaviours';
import { putDown } from './behaviours/footprint';
import { newHandMemory, type HandMemory } from './hand';
import { newQuestMemory, type QuestMemory } from './quests';

/** The whole game, as plain data. Saving the game means writing this out. */
export interface GameState {
  tick: number;
  /** Number for the next new piece, so ids are never reused. */
  nextPieceNumber: number;
  floors: Record<string, Floor>;
  /** Items you can spend. */
  bank: Counts;
  /** Everything sinks have ever taken in, by item. Spending doesn't lower it. */
  delivered: Counts;
  /** Pieces you own that aren't on a floor, by kind. */
  stock: Counts;
  /** How many of each kind you've paid for. Sets the next price. */
  bought: Counts;
  /** Kinds of piece the Workshop offers. */
  unlocked: string[];
  quest: QuestMemory;
  hand: HandMemory;
}

export interface Floor {
  name: string;
  size: Size;
  pieces: Record<string, Piece>;
  /** Which piece covers each tile (row by row), or null. Always rebuilt from `pieces` on load. */
  grid: (string | null)[];
}

export interface Piece {
  id: string;
  kind: string;
  /** Top-left tile. */
  x: number;
  y: number;
  rotation: Rotation;
  /** Each behaviour's own saved data, by behaviour name. */
  memory: Record<string, unknown>;
}

export const MAIN_FLOOR = 'main';

export function createFloor(name: string, size: Size): Floor {
  return { name, size: { ...size }, pieces: {}, grid: Array<string | null>(size.w * size.h).fill(null) };
}

/** A game with one empty floor. */
export function emptyGame(size: Size = { w: floorConfig.mainWidth, h: floorConfig.mainHeight }): GameState {
  return {
    tick: 0,
    nextPieceNumber: 1,
    floors: { [MAIN_FLOOR]: createFloor('Main floor', size) },
    bank: {},
    delivered: {},
    stock: {},
    bought: {},
    unlocked: [...STARTING_PIECES],
    quest: newQuestMemory(),
    hand: newHandMemory(),
  };
}

/** Puts a new piece on a floor for free. The spot must already be known to fit. */
export function addPiece(state: GameState, floor: Floor, kind: string, x: number, y: number, rotation: Rotation): Piece {
  const piece = { id: `p${state.nextPieceNumber++}`, kind, x, y, rotation, memory: createMemory(kind) };
  putDown(floor, piece);
  return piece;
}

/**
 * What a new player sees: a gate on the left, a Vault on the right, and a belt that stops one tile
 * short. Clicking shows copper coming out, and the gap is the first thing to fix.
 */
export function newGame(): GameState {
  const state = emptyGame();
  const floor = state.floors[MAIN_FLOOR]!;
  // One row above the middle, which leaves more room to build below.
  const row = Math.max(0, Math.floor((floor.size.h - 1) / 2) - 1);
  addPiece(state, floor, 'copperGate', 0, row, 0);
  for (let x = 1; x < floor.size.w - 2; x++) addPiece(state, floor, 'belt', x, row, 1);
  // A tweaked one-tile floor only has room for the gate.
  if (floor.size.w > 1) addPiece(state, floor, 'vault', floor.size.w - 1, row, 0);
  return state;
}
