import { cellIndex, DIRECTIONS, inBounds, rotatedSize, stepFrom, type Point, type Rotation, type Size } from '../../core/grid';
import { pieces } from '../../data/pieces';
import type { Floor, Piece } from '../state';

export interface Spot extends Point {
  kind: string;
  rotation: Rotation;
}

export function footprintSize(kind: string, rotation: Rotation): Size {
  const [w, h] = pieces.get(kind).footprint;
  return rotatedSize({ w, h }, rotation);
}

export function coveredTiles({ kind, x, y, rotation }: Spot): Point[] {
  const { w, h } = footprintSize(kind, rotation);
  return Array.from({ length: w * h }, (_, i) => ({ x: x + (i % w), y: y + Math.floor(i / w) }));
}

/** Why a piece can't go here, in plain words, or null if it fits. */
export function whyItDoesNotFit(floor: Floor, spot: Spot): string | null {
  for (const { x, y } of coveredTiles(spot)) {
    if (!Number.isInteger(x) || !Number.isInteger(y) || !inBounds(floor.size, x, y)) return 'That is off the edge of the floor.';
    if (floor.grid[cellIndex(floor.size, x, y)] != null) return 'Something is already there.';
  }
  return null;
}

export function pieceAt(floor: Floor, x: number, y: number): Piece | null {
  if (!inBounds(floor.size, x, y)) return null;
  const id = floor.grid[cellIndex(floor.size, x, y)];
  return id ? (floor.pieces[id] ?? null) : null;
}

/** Adds a piece that is already known to fit. */
export function putDown(floor: Floor, piece: Piece): void {
  floor.pieces[piece.id] = piece;
  for (const { x, y } of coveredTiles(piece)) floor.grid[cellIndex(floor.size, x, y)] = piece.id;
}

export function lift(floor: Floor, piece: Piece): void {
  delete floor.pieces[piece.id];
  for (const { x, y } of coveredTiles(piece)) floor.grid[cellIndex(floor.size, x, y)] = null;
}

/** The pieces sharing a side with this one, each listed once. */
export function neighboursOf(floor: Floor, piece: Piece): Piece[] {
  const found = new Set<Piece>();
  for (const tile of coveredTiles(piece)) {
    for (const direction of DIRECTIONS) {
      const { x, y } = stepFrom(tile, direction);
      const other = pieceAt(floor, x, y);
      if (other && other.id !== piece.id) found.add(other);
    }
  }
  return [...found];
}
