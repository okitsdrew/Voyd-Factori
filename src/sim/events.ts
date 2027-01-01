/** Everything the sim announces. UI, audio and quests listen to these. */
export interface SimEvents {
  piecesChanged: { floor: string };
  floorAdded: { floor: string };
  pulse: { floor: string; piece: string };
  /** A different game was loaded, so anything cached about the old one is stale. */
  stateReplaced: Record<string, never>;
}
