import { floorConfig } from '../config/floors';
import type { Rotation, Size } from '../core/grid';

/** The whole game, as plain data. Saving the game means writing this out. */
export interface GameState {
  tick: number;
  /** Number for the next new piece, so ids are never reused. */
  nextPieceNumber: number;
  floors: Record<string, Floor>;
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

export function newGame(): GameState {
  const size = { w: floorConfig.mainWidth, h: floorConfig.mainHeight };
  return { tick: 0, nextPieceNumber: 1, floors: { [MAIN_FLOOR]: createFloor('Main floor', size) } };
}
