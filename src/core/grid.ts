export interface Point {
  x: number;
  y: number;
}
export interface Size {
  w: number;
  h: number;
}
/** Quarter turns clockwise. */
export type Rotation = 0 | 1 | 2 | 3;
/** 0 up, 1 right, 2 down, 3 left: the same numbering as Rotation, so turning is just adding. */
export type Direction = Rotation;

export const DIRECTIONS: readonly Direction[] = [0, 1, 2, 3];
const STEPS: Record<Direction, Point> = { 0: { x: 0, y: -1 }, 1: { x: 1, y: 0 }, 2: { x: 0, y: 1 }, 3: { x: -1, y: 0 } };

export function turned(direction: Direction, quarterTurns: number): Direction {
  return (((direction + quarterTurns) % 4) + 4) % 4 as Direction;
}

export function stepFrom({ x, y }: Point, direction: Direction): Point {
  return { x: x + STEPS[direction].x, y: y + STEPS[direction].y };
}

/** Which way a neighbouring tile lies, or null if the tiles don't share a side. */
export function directionTo(from: Point, to: Point): Direction | null {
  return DIRECTIONS.find((d) => from.x + STEPS[d].x === to.x && from.y + STEPS[d].y === to.y) ?? null;
}

export function inBounds(size: Size, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < size.w && y < size.h;
}

/** Where a tile lives in a floor's flat grid list, counting row by row. */
export function cellIndex(size: Size, x: number, y: number): number {
  return y * size.w + x;
}

/** A sideways turn swaps width and height. */
export function rotatedSize(size: Size, rotation: Rotation): Size {
  return rotation % 2 === 0 ? size : { w: size.h, h: size.w };
}

/** How many tile sides a shape has around its outside. */
export function edgeCount({ w, h }: Size): number {
  return 2 * (w + h);
}

/**
 * One tile side on the outside of a shape. Edges are numbered clockwise from the top-left before
 * turning, and turn with the shape. On a 1×1 shape the edge number is simply the direction.
 */
export function edgeAt(size: Size, edge: number, rotation: Rotation): { tile: Point; direction: Direction } {
  const { w, h } = size;
  let tile: Point;
  let side: Direction;
  if (edge < w) [tile, side] = [{ x: edge, y: 0 }, 0];
  else if (edge < w + h) [tile, side] = [{ x: w - 1, y: edge - w }, 1];
  else if (edge < w * 2 + h) [tile, side] = [{ x: w * 2 + h - 1 - edge, y: h - 1 }, 2];
  else [tile, side] = [{ x: 0, y: 2 * (w + h) - 1 - edge }, 3];
  let { x, y } = tile;
  let height = h;
  let width = w;
  for (let i = 0; i < rotation; i++) {
    [x, y] = [height - 1 - y, x];
    [width, height] = [height, width];
  }
  return { tile: { x, y }, direction: turned(side, rotation) };
}
