import { turned, type Point } from '../core/grid';
import type { PieceMove } from './commands';
import { coveredTiles, pieceAt, type Spot } from './behaviours/footprint';
import type { Floor, Piece } from './state';

/**
 * Works out a drag: where the pieces go, and where the ones they land on slide to. Those move the
 * opposite way, all together, into the space left behind. Returns null if it can't be done.
 */
export function planMove(floor: Floor, ids: readonly string[], by: Point, turns = 0): PieceMove[] | null {
  const dragged = ids.flatMap((id) => floor.pieces[id] ?? []);
  if (dragged.length !== ids.length) return null;
  const landing = dragged.map((piece) => ({ piece, spot: { ...shift(piece, by, 1), rotation: turned(piece.rotation, turns) } }));
  const inTheWay = new Set<Piece>();
  for (const { spot } of landing) {
    for (const { x, y } of coveredTiles(spot)) {
      const other = pieceAt(floor, x, y);
      if (other && !dragged.includes(other)) inTheWay.add(other);
    }
  }
  const moving = new Set([...dragged, ...inTheWay]);
  // One step back is usually enough. A long row nudged by one tile needs its displaced piece to jump the whole row.
  for (let steps = 1; steps <= Math.max(floor.size.w, floor.size.h); steps++) {
    const all = [...landing, ...[...inTheWay].map((piece) => ({ piece, spot: shift(piece, by, -steps) }))];
    if (fits(floor, moving, all.map(({ spot }) => spot))) {
      return all.map(({ piece, spot: { x, y, rotation } }) => ({ piece: piece.id, x, y, rotation }));
    }
    if (inTheWay.size === 0) break;
  }
  return null;
}

function shift({ kind, x, y, rotation }: Piece, by: Point, times: number): Spot {
  return { kind, x: x + by.x * times, y: y + by.y * times, rotation };
}

function fits(floor: Floor, moving: ReadonlySet<Piece>, spots: Spot[]): boolean {
  const taken = new Set<string>();
  for (const tile of spots.flatMap(coveredTiles)) {
    const key = `${tile.x},${tile.y}`;
    const there = pieceAt(floor, tile.x, tile.y);
    const onFloor = tile.x >= 0 && tile.y >= 0 && tile.x < floor.size.w && tile.y < floor.size.h;
    if (!onFloor || taken.has(key) || (there && !moving.has(there))) return false;
    taken.add(key);
  }
  return true;
}
