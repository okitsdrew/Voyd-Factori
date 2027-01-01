import type { Migration } from '../core/save';
import type { Rotation } from '../core/grid';
import { pieces } from '../data/pieces';
import { behavioursOf } from './behaviours';
import { putDown, whyItDoesNotFit } from './behaviours/footprint';
import { createFloor, MAIN_FLOOR, type Floor, type GameState, type Piece } from './state';

export const SAVE_KEY = 'voyd-factori.save';

/** Raise this whenever the shape of GameState changes. */
export const SAVE_VERSION = 1;

/** `migrations[n]` upgrades a version-n save to n+1. Without one, players are offered a fresh start. */
export const migrations: Record<number, Migration> = {};

/** Rebuilds a game from loaded data, checking every part. Throws in plain words if it's damaged. */
export function parseGameState(raw: unknown): GameState {
  const state = record(raw, 'the game');
  const floors: Record<string, Floor> = {};
  for (const [id, floor] of Object.entries(record(state.floors, 'the floors'))) floors[id] = parseFloor(floor);
  if (!floors[MAIN_FLOOR]) throw damaged('the main floor');

  const ids = Object.values(floors).flatMap((floor) => Object.keys(floor.pieces));
  if (new Set(ids).size !== ids.length) throw damaged('the piece ids');
  const nextPieceNumber = whole(state.nextPieceNumber, 'the piece counter');
  if (ids.some((id) => Number(id.slice(1)) >= nextPieceNumber)) throw damaged('the piece counter');
  return { tick: whole(state.tick, 'the clock'), nextPieceNumber, floors };
}

function parseFloor(raw: unknown): Floor {
  const data = record(raw, 'a floor');
  const size = record(data.size, 'a floor size');
  const w = whole(size.w, 'a floor size');
  const h = whole(size.h, 'a floor size');
  if (w < 1 || h < 1 || w * h > MAX_TILES) throw damaged('a floor size');
  if (typeof data.name !== 'string') throw damaged('a floor name');
  const floor = createFloor(data.name, { w, h });
  for (const [id, rawPiece] of Object.entries(record(data.pieces, 'the pieces'))) {
    const piece = parsePiece(id, rawPiece);
    if (whyItDoesNotFit(floor, piece)) throw damaged('where a piece stands');
    putDown(floor, piece);
  }
  return floor;
}

/** Only a guard against a damaged file asking for an absurd amount of memory. */
const MAX_TILES = 1_000_000;

function parsePiece(id: string, raw: unknown): Piece {
  const data = record(raw, 'a piece');
  const { kind, rotation } = data;
  if (!/^p\d+$/.test(id)) throw damaged('a piece id');
  if (typeof kind !== 'string' || !pieces.has(kind)) throw new Error(`The save has a piece this version doesn't know ("${String(kind)}").`);
  if (rotation !== 0 && rotation !== 1 && rotation !== 2 && rotation !== 3) throw damaged('a piece');
  const savedMemory = record(data.memory, 'a piece');
  const memory: Record<string, unknown> = {};
  for (const { name, behaviour } of behavioursOf(kind)) {
    if (!behaviour.isValid(savedMemory[name])) throw damaged(`a ${pieces.get(kind).name}`);
    memory[name] = savedMemory[name];
  }
  return { id, kind, x: whole(data.x, 'a piece'), y: whole(data.y, 'a piece'), rotation: rotation satisfies Rotation, memory };
}

function record(value: unknown, what: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw damaged(what);
  return value as Record<string, unknown>;
}

function whole(value: unknown, what: string): number {
  if (!Number.isSafeInteger(value) || (value as number) < 0) throw damaged(what);
  return value as number;
}

function damaged(what: string): Error {
  return new Error(`The save is damaged: ${what} could not be read.`);
}
