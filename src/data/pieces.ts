import type { BehaviourSettings } from './behaviours';
import { Registry } from './registry';

export interface PieceDef {
  name: string;
  /** Width and height in tiles, before rotation. */
  footprint: readonly [w: number, h: number];
  /** Flat colour drawn until the piece has real art. */
  placeholderColor: string;
  behaviours: Partial<BehaviourSettings>;
}

/** Test pieces only, so there's something to place in M0. The copper tier (M1) replaces them. */
export const PIECE_DEFS: Record<string, PieceDef> = {
  testBlock: {
    name: 'Test Block',
    footprint: [1, 1],
    placeholderColor: '#b392e0',
    behaviours: { pulse: { everySeconds: 1 } },
  },
  testSlab: {
    name: 'Test Slab (2×1)',
    footprint: [2, 1],
    placeholderColor: '#5f9ea0',
    behaviours: {},
  },
};

export const pieces = new Registry('piece', PIECE_DEFS);
