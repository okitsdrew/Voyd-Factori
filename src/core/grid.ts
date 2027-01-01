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
