import type { Layout } from '../data/layouts';
import { pieces } from '../data/pieces';
import { addPiece, emptyGame, MAIN_FLOOR, type GameState } from './state';

/** A fresh game with a ready-made factory on the main floor and everything unlocked. */
export function gameFromLayout({ size: [w, h], pieces: list }: Layout): GameState {
  const state = emptyGame({ w, h });
  state.unlocked = pieces.all().map(([id]) => id);
  for (const { kind, x, y, rotation } of list) addPiece(state, state.floors[MAIN_FLOOR]!, kind, x, y, rotation ?? 0);
  return state;
}
