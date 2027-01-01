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
      // Three gates and three Apprentices packed so they touch on seven sides.
      { kind: 'copperGate', x: 1, y: 1, rotation: 3 },
      { kind: 'apprentice', x: 2, y: 1 },
      { kind: 'copperGate', x: 3, y: 1, rotation: 3 },
      { kind: 'apprentice', x: 1, y: 2 },
      { kind: 'copperGate', x: 2, y: 2, rotation: 1 },
      { kind: 'apprentice', x: 3, y: 2 },
      // The middle gate feeds its own Forge directly.
      { kind: 'forge', x: 2, y: 3, rotation: 1 },
      { kind: 'vault', x: 2, y: 4 },
      // The other two share a belt around the edge to the second Forge.
      { kind: 'belt', x: 1, y: 0, rotation: 1 },
      { kind: 'belt', x: 2, y: 0, rotation: 1 },
      { kind: 'belt', x: 3, y: 0, rotation: 1 },
      { kind: 'belt', x: 4, y: 0, rotation: 2 },
      { kind: 'belt', x: 4, y: 1, rotation: 2 },
      { kind: 'belt', x: 4, y: 2, rotation: 2 },
      { kind: 'belt', x: 4, y: 3, rotation: 2 },
      { kind: 'belt', x: 4, y: 4, rotation: 3 },
      { kind: 'forge', x: 3, y: 4, rotation: 2 },
    ],
  },
};
