import type { BehaviourSettings } from '../../data/behaviours';
import { pieces } from '../../data/pieces';
import type { Floor, Piece } from '../state';
import { secondsToTicks } from '../time';
import { neighboursOf } from './footprint';
import { work } from './generator';
import { isRecord, isWhole, type Behaviour } from './types';

export interface HelperMemory {
  /** Ticks since the last time it worked something. */
  ticks: number;
}

export const helper: Behaviour<BehaviourSettings['helper'], HelperMemory> = {
  create: () => ({ ticks: 0 }),
  isValid: (memory): memory is HelperMemory => isRecord(memory) && isWhole(memory.ticks),
  tick({ floor, piece, settings, memory, events }) {
    memory.ticks += 1;
    if (memory.ticks < secondsToTicks(1 / settings.clicksPerSecond)) return;
    memory.ticks = 0;
    for (const target of helpedBy(floor, piece)) work(target, events);
  },
};

/** The gates a helper works. */
export function helpedBy(floor: Floor, piece: Piece): Piece[] {
  return neighboursOf(floor, piece).filter(({ kind }) => pieces.get(kind).behaviours.generator);
}

/** The helpers working a gate. */
export function helpersOf(floor: Floor, piece: Piece): Piece[] {
  return neighboursOf(floor, piece).filter(({ kind }) => pieces.get(kind).behaviours.helper);
}
