import type { Counts } from '../core/counts';

/** Everything the sim announces. UI, audio and quests listen to these. */
export interface SimEvents {
  piecesChanged: { floor: string };
  floorAdded: { floor: string };
  /** A piece made something: a gate was worked, or a craft finished. */
  produced: { piece: string; items: Counts };
  /** A belt passed a stack on. */
  beltMoved: { piece: string; item: string; count: number };
  /** A sink banked something. */
  banked: { piece: string; item: string; count: number };
  questDone: { quest: string; unlocks: readonly string[] };
  /** What can be built or what's owned changed outside normal play, such as a dev menu cheat. */
  cheated: Record<string, never>;
  /** A different game was loaded, so anything cached about the old one is stale. */
  stateReplaced: Record<string, never>;
}
