import type { Rotation } from '../core/grid';

export interface LayoutPiece {
  kind: string;
  x: number;
  y: number;
  rotation?: Rotation;
}
export interface Layout {
  name: string;
  size: readonly [w: number, h: number];
  pieces: readonly LayoutPiece[];
}

/** Ready-made factories for tests and the dev menu. Gates and Forges send things right, then turn with `rotation`. */
export const LAYOUTS: Record<string, Layout> = {
  copperGoal: {
    name: 'Copper: 1 ingot/s',
    size: [5, 5],
    pieces: [
      // Two gates and two Apprentices in a checkerboard: each gate is touched twice, which feeds one Forge.
      { kind: 'copperGate', x: 1, y: 1, rotation: 2 },
      { kind: 'apprentice', x: 2, y: 1 },
      { kind: 'apprentice', x: 1, y: 2 },
      { kind: 'copperGate', x: 2, y: 2, rotation: 1 },
      // The right gate feeds its Forge directly.
      { kind: 'forge', x: 2, y: 3, rotation: 1 },
      { kind: 'vault', x: 2, y: 4 },
      // The left gate's line runs down the edge.
      { kind: 'belt', x: 0, y: 1, rotation: 2 },
      { kind: 'belt', x: 0, y: 2, rotation: 2 },
      { kind: 'forge', x: 0, y: 3, rotation: 1 },
      { kind: 'belt', x: 0, y: 4, rotation: 1 },
      { kind: 'belt', x: 1, y: 4, rotation: 1 },
    ],
  },
};
