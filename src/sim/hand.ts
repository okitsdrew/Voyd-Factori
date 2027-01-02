import { handConfig } from '../config/hand';
import type { EventBus } from '../core/events';
import { work } from './behaviours/generator';
import type { SimEvents } from './events';
import type { GameState, Piece } from './state';
import { secondsToTicks } from './time';

/** The player's own clicking, which has a top speed. */
export interface HandMemory {
  /** The first tick the next click may land on. */
  readyAt: number;
  /** A click that came too early. It lands as soon as the hand is ready, so clicking faster is never slower. */
  waiting: { floor: string; piece: string } | null;
  /** Clicks that made something, ever. */
  clicks: number;
}

export function newHandMemory(): HandMemory {
  return { readyAt: 0, waiting: null, clicks: 0 };
}

/** Works a gate now, or as soon as the hand is ready. Returns false if the gate is full. */
export function clickByHand(state: GameState, floor: string, piece: Piece, events: EventBus<SimEvents>): boolean {
  const { hand } = state;
  if (state.tick < hand.readyAt) {
    hand.waiting = { floor, piece: piece.id };
    return true;
  }
  if (!work(piece, events)) return false;
  hand.clicks += 1;
  hand.readyAt = state.tick + secondsToTicks(1 / handConfig.maxClicksPerSecond);
  return true;
}

/** Call once per tick: lands a click that was waiting. */
export function runHand(state: GameState, events: EventBus<SimEvents>): void {
  const { waiting, readyAt } = state.hand;
  if (!waiting || state.tick < readyAt) return;
  state.hand.waiting = null;
  const piece = state.floors[waiting.floor]?.pieces[waiting.piece];
  if (piece) clickByHand(state, waiting.floor, piece, events);
}
